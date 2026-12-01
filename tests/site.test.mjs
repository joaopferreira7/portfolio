// Testes do portfólio. Rodar com: cd tests && node --test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { iniciarServidor } from "./servidor.mjs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");

let servidor;
let navegador;

before(async () => {
  servidor = await iniciarServidor(RAIZ);
  navegador = await chromium.launch();
});

after(async () => {
  await navegador?.close();
  await servidor?.fechar();
});

const DESKTOP = { viewport: { width: 1366, height: 900 } };
const CELULAR = devices["iPhone 13"];

/**
 * Abre uma página do site. Pedidos para fora do servidor local são bloqueados
 * (fontes, avatar do GitHub, ícones): o teste cobre só o que está no repositório.
 */
export async function abrir(caminho, { celular = false, javaScript = true } = {}) {
  const contexto = await navegador.newContext({ ...(celular ? CELULAR : DESKTOP), javaScriptEnabled: javaScript });
  const page = await contexto.newPage();
  const erros = [];
  const respostasRuins = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) erros.push(m.text());
  });
  page.on("response", (r) => {
    if (r.url().startsWith(servidor.url) && r.status() >= 400) respostasRuins.push(`${r.status()} ${r.url()}`);
  });
  const resposta = await page.goto(servidor.url + "/" + caminho.replace(/^\//, ""), { waitUntil: "load" });
  return { page, contexto, erros, respostasRuins, resposta };
}

async function revelarTudo(page) {
  await page.evaluate(() => {
    document.querySelectorAll(".reveal").forEach((e) => e.classList.add("visible"));
    document.querySelectorAll("img").forEach((i) => (i.loading = "eager"));
    document.documentElement.style.scrollBehavior = "auto";
  });
  await page.waitForTimeout(1700); // animação de .reveal (0,9 s) + atraso em sequência
}

/** Violações axe serious/critical, no formato "id (impact)". */
export async function semViolacoesAxe(page) {
  await revelarTudo(page);
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "best-practice"] });
    return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.impact})`);
  });
}

async function imagensLocaisQuebradas(page) {
  await revelarTudo(page);
  return page.evaluate((origem) =>
    Promise.all(
      [...document.images]
        .filter((i) => i.src.startsWith(origem))
        .map((i) => i.decode().then(() => null, () => i.src))
    ).then((l) => l.filter(Boolean)),
    servidor.url
  );
}

// ---------- Linha de base ----------

for (const [nome, opcoes] of [["desktop", {}], ["celular", { celular: true }]]) {
  test(`index (${nome}): sem erros de JS, sem 4xx locais, sem imagem local quebrada, sem rolagem horizontal`, async () => {
    const { page, contexto, erros, respostasRuins } = await abrir("index.html", opcoes);
    const quebradas = await imagensLocaisQuebradas(page);
    const rolagem = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await contexto.close();
    assert.deepEqual(erros, []);
    assert.deepEqual(respostasRuins, []);
    assert.deepEqual(quebradas, []);
    assert.equal(rolagem, false);
  });
}

test('filtro "extensao" mostra exatamente os 2 certificados de extensão', async () => {
  const { page, contexto } = await abrir("index.html");
  await page.click('[data-filter="extensao"]');
  const visiveis = await page.$$eval(".cert:not([hidden]) .cert-title", (l) => l.map((e) => e.textContent));
  await contexto.close();
  assert.deepEqual(visiveis, ["Fábrica de Software: Websites, Aplicativos e Jogos", "Automação de Processos com RPA"]);
});

test("lightbox do certificado da FAT abre sem link de credencial; o de Python abre com link do Drive", async () => {
  const { page, contexto } = await abrir("index.html");
  await revelarTudo(page);
  const estado = () =>
    page.evaluate(() => ({
      aberto: document.getElementById("cert-box").open,
      semLink: document.getElementById("cert-box-link").hidden,
      href: document.getElementById("cert-box-link").getAttribute("href"),
    }));
  await page.locator(".cert", { hasText: "Aplicação de Banco de Dados Online" }).click();
  const fat = await estado();
  await page.click("#cert-box-close");
  await page.locator(".cert", { hasText: "Linguagem de Programação Python" }).click();
  const python = await estado();
  await contexto.close();
  assert.equal(fat.aberto, true);
  assert.equal(fat.semLink, true);
  assert.equal(python.aberto, true);
  assert.equal(python.semLink, false);
  assert.match(python.href, /^https:\/\/drive\.google\.com\/file\/d\//);
});

async function enviarFormulario(page, corpo) {
  await page.route("https://formsubmit.co/**", (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(corpo) })
  );
  await page.fill('input[name="nome"]', "Recrutadora Teste");
  await page.fill('input[name="email"]', "teste@example.com");
  await page.fill('textarea[name="mensagem"]', "Olá");
  await page.click("#contact-form button[type=submit]");
  await page.waitForFunction(() => !document.querySelector("#contact-form button").disabled);
  return page.textContent("#form-note");
}

test('formulário: sucesso mostra "Mensagem enviada!"', async () => {
  const { page, contexto } = await abrir("index.html");
  const nota = await enviarFormulario(page, { success: "true" });
  await contexto.close();
  assert.match(nota, /Mensagem enviada!/);
});

test("formulário: falha oferece o link de e-mail", async () => {
  const { page, contexto } = await abrir("index.html");
  const nota = await enviarFormulario(page, { success: "false", message: "erro" });
  const temMailto = await page.$eval("#form-note", (n) => !!n.querySelector('a[href^="mailto:"]')).catch(() => false);
  await contexto.close();
  assert.match(nota, /Não consegui enviar agora/);
  assert.equal(temMailto, true);
});

// ---------- Acessibilidade ----------

test("index: sem violações axe serious/critical", async () => {
  const { page, contexto } = await abrir("index.html");
  const violacoes = await semViolacoesAxe(page);
  await contexto.close();
  assert.deepEqual(violacoes, []);
});

// ---------- Menu ----------

const ITENS_MENU = ["Início", "Projetos", "Sobre", "Experiência", "Formação", "Certificados", "Vamos conversar"];

test("desktop: botão Menu oculto e os 7 links visíveis", async () => {
  const { page, contexto } = await abrir("index.html");
  const botaoVisivel = await page.locator(".nav-toggle").isVisible();
  const visiveis = await page.locator(".nav-links a").evaluateAll((l) =>
    l.filter((a) => a.getBoundingClientRect().width > 0).map((a) => a.textContent.trim())
  );
  await contexto.close();
  assert.equal(botaoVisivel, false);
  assert.deepEqual(visiveis, ITENS_MENU);
});

test("celular: ao abrir o menu, todos os links ficam dentro da tela", async () => {
  const { page, contexto } = await abrir("index.html", { celular: true });
  const fechado = await page.locator(".nav-links").isVisible();
  await page.click(".nav-toggle");
  const expandido = await page.getAttribute(".nav-toggle", "aria-expanded");
  const foraDaTela = await page.locator(".nav-links a").evaluateAll((l) =>
    l
      .filter((a) => {
        const r = a.getBoundingClientRect();
        return r.width === 0 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight;
      })
      .map((a) => a.textContent.trim())
  );
  await contexto.close();
  assert.equal(fechado, false);
  assert.equal(expandido, "true");
  assert.deepEqual(foraDaTela, []);
});

test('celular: clicar em "Contato" fecha o menu e rola até #contato', async () => {
  const { page, contexto } = await abrir("index.html", { celular: true });
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = "auto"));
  await page.click(".nav-toggle");
  await page.click('.nav-links a[href="#contato"]');
  await page.waitForTimeout(300);
  const expandido = await page.getAttribute(".nav-toggle", "aria-expanded");
  const topoContato = await page.$eval("#contato", (s) => s.getBoundingClientRect().top);
  await contexto.close();
  assert.equal(expandido, "false");
  assert.ok(Math.abs(topoContato) < 150, `#contato está a ${topoContato}px do topo`);
});

test("celular: Esc fecha o menu", async () => {
  const { page, contexto } = await abrir("index.html", { celular: true });
  await page.click(".nav-toggle");
  await page.keyboard.press("Escape");
  const expandido = await page.getAttribute(".nav-toggle", "aria-expanded");
  const visivel = await page.locator(".nav-links").isVisible();
  await contexto.close();
  assert.equal(expandido, "false");
  assert.equal(visivel, false);
});

// ---------- Imagens geradas (tools/gerar-imagens.py) ----------


/** Largura e altura lidas do cabeçalho do arquivo (WebP VP8/VP8L/VP8X ou JPEG). */
export function dimensoes(caminho) {
  const b = readFileSync(caminho);
  if (b.toString("ascii", 0, 4) === "RIFF") {
    const tipo = b.toString("ascii", 12, 16);
    if (tipo === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (tipo === "VP8L") {
      const v = b.readUInt32LE(21);
      return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 };
    }
    return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  }
  let i = 2;
  while (i < b.length) {
    const marca = b[i + 1];
    const tam = b.readUInt16BE(i + 2);
    if (marca >= 0xc0 && marca <= 0xc3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + tam;
  }
  throw new Error("formato desconhecido: " + caminho);
}

/** projectsData lido do dados.js (o mesmo arquivo que o site usa). */
export function dadosDoSite() {
  const saida = execFileSync("node", ["-e", `
    const vm = require("node:vm");
    const codigo = require("node:fs").readFileSync(${JSON.stringify(join(RAIZ, "dados.js"))}, "utf8");
    const d = vm.runInNewContext(codigo + ";({ projectsData })", {});
    process.stdout.write(JSON.stringify(d.projectsData));
  `]);
  return JSON.parse(saida);
}

test("toda imagem de galeria tem miniatura -thumb.webp com largura ≤ 640", () => {
  const faltando = [];
  for (const p of dadosDoSite()) {
    for (const src of p.gallery || []) {
      const mini = join(RAIZ, src.replace(/\.webp$/, "-thumb.webp"));
      if (!existsSync(mini)) faltando.push(`${src}: sem miniatura`);
      else if (dimensoes(mini).w > 640) faltando.push(`${src}: miniatura com ${dimensoes(mini).w}px`);
    }
  }
  assert.deepEqual(faltando, []);
});

test("todo projeto com capa tem img/og/<id>.jpg em 1200×630", () => {
  const problemas = [];
  for (const p of dadosDoSite().filter((p) => p.image)) {
    const og = join(RAIZ, "img", "og", `${p.id}.jpg`);
    if (!existsSync(og)) problemas.push(`${p.id}: sem imagem de prévia`);
    else {
      const { w, h } = dimensoes(og);
      if (w !== 1200 || h !== 630) problemas.push(`${p.id}: ${w}×${h}`);
    }
  }
  assert.deepEqual(problemas, []);
});

test("todo projeto (menos o Concilig App, sem capturas) tem capa e galeria que existem", () => {
  const problemas = [];
  for (const p of dadosDoSite().filter((p) => p.id !== "concilig-app")) {
    if (!p.image) problemas.push(`${p.id}: sem capa`);
    if (!p.gallery?.length) problemas.push(`${p.id}: sem galeria`);
    for (const src of [p.image, ...(p.gallery || [])].filter(Boolean))
      if (!existsSync(join(RAIZ, src))) problemas.push(`${p.id}: não existe ${src}`);
  }
  assert.deepEqual(problemas, []);
});

test("nenhum repositório privado é linkado", () => {
  const privados = ["conta-ate-cem", "controle-financeiro-pessoal", "circulos"];
  const problemas = [];
  for (const p of dadosDoSite()) {
    if (privados.includes(p.repo)) problemas.push(`${p.id}: repo ${p.repo}`);
    for (const l of p.links || [])
      if (privados.some((r) => l.url.includes(`github.com/joaopferreira7/${r}`))) problemas.push(`${p.id}: ${l.url}`);
  }
  assert.deepEqual(problemas, []);
});

// ---------- Páginas de projeto estáticas (tools/gerar-paginas.mjs) ----------

const URL_SITE = "https://joaopferreira.vercel.app";
const comPagina = () => dadosDoSite().filter((p) => (p.gallery && p.gallery.length) || p.video);

test("cada projetos/<id>.html tem título, descrição, canonical e Open Graph próprios (sem JavaScript)", async () => {
  const problemas = [];
  for (const p of comPagina()) {
    const { page, contexto, resposta } = await abrir(`projetos/${p.id}.html`, { javaScript: false });
    if (resposta.status() !== 200) {
      problemas.push(`${p.id}: HTTP ${resposta.status()}`);
      await contexto.close();
      continue;
    }
    const meta = await page.evaluate(() => {
      const m = (s) => document.querySelector(s)?.getAttribute("content") ?? null;
      return {
        title: document.title,
        description: m('meta[name="description"]'),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
        ogTitle: m('meta[property="og:title"]'),
        ogDescription: m('meta[property="og:description"]'),
        ogImage: m('meta[property="og:image"]'),
        ogUrl: m('meta[property="og:url"]'),
      };
    });
    await contexto.close();
    const esperado = {
      title: `${p.name} — João Pedro Ferreira`,
      canonical: `${URL_SITE}/projetos/${p.id}`,
      ogTitle: `${p.name} — João Pedro Ferreira`,
      ogImage: `${URL_SITE}/img/og/${p.id}.jpg`,
      ogUrl: `${URL_SITE}/projetos/${p.id}`,
    };
    for (const [k, v] of Object.entries(esperado)) if (meta[k] !== v) problemas.push(`${p.id}: ${k} = ${meta[k]}`);
    for (const k of ["description", "ogDescription"]) {
      if (!meta[k] || meta[k].length < 50 || meta[k].length > 160) problemas.push(`${p.id}: ${k} com ${meta[k]?.length} caracteres`);
    }
  }
  assert.deepEqual(problemas, []);
});

test("conteúdo da página de projeto aparece sem JavaScript, com galeria em miniaturas", async () => {
  const { page, contexto } = await abrir("projetos/chronomundi.html", { javaScript: false });
  const h1 = await page.textContent("h1");
  const secoes = await page.$$eval(".page-section h2", (l) => l.map((e) => e.textContent));
  const mini = await page.$$eval(".gallery img", (l) => l.map((i) => i.getAttribute("src")));
  await contexto.close();
  assert.equal(h1.trim(), "ChronoMundi");
  assert.ok(secoes.includes("Sobre o projeto"), secoes.join(", "));
  assert.equal(mini.length, 9);
  assert.ok(mini.every((s) => s.endsWith("-thumb.webp")), mini.join(", "));
});

test("clicar na miniatura abre a imagem grande", async () => {
  const { page, contexto, erros } = await abrir("projetos/protocolo-omega.html");
  await page.click(".gallery button");
  const estado = await page.evaluate(() => ({
    aberto: document.getElementById("lightbox").open,
    src: document.getElementById("lightbox-img").getAttribute("src"),
  }));
  await contexto.close();
  assert.deepEqual(erros, []);
  assert.equal(estado.aberto, true);
  assert.match(estado.src, /terceira-pessoa\.webp$/);
});

test("link antigo projeto.html?id=chronomundi leva para projetos/chronomundi.html", async () => {
  const { page, contexto } = await abrir("projeto.html?id=chronomundi");
  await page.waitForURL(/\/projetos\/chronomundi\.html$/, { timeout: 5000 });
  const h1 = await page.textContent("h1");
  await contexto.close();
  assert.equal(h1.trim(), "ChronoMundi");
});

for (const caminho of ["projeto.html?id=inexistente", "projeto.html"]) {
  test(`${caminho} mostra "Projeto não encontrado" com link para os projetos`, async () => {
    const { page, contexto } = await abrir(caminho);
    await page.waitForTimeout(300);
    const texto = await page.textContent("main");
    const link = await page.$eval('main a[href="./#projetos"]', (a) => a.textContent).catch(() => null);
    await contexto.close();
    assert.match(texto, /Projeto não\s*encontrado/);
    assert.ok(link, "sem link para ./#projetos");
  });
}

test("páginas geradas estão em dia com dados.js (gerar-paginas --check)", () => {
  const r = (() => {
    try {
      execFileSync("node", [join(RAIZ, "tools", "gerar-paginas.mjs"), "--check"], { cwd: RAIZ, stdio: "pipe" });
      return { codigo: 0, saida: "" };
    } catch (e) {
      return { codigo: e.status, saida: String(e.stdout) + String(e.stderr) };
    }
  })();
  assert.equal(r.codigo, 0, r.saida);
});

test("projetos/chronomundi.html: sem violações axe serious/critical", async () => {
  const { page, contexto } = await abrir("projetos/chronomundi.html");
  const violacoes = await semViolacoesAxe(page);
  await contexto.close();
  assert.deepEqual(violacoes, []);
});

test("nenhum link da página inicial aponta para o antigo projeto.html", async () => {
  const { page, contexto } = await abrir("index.html");
  const antigos = await page.$$eval("a[href]", (l) => l.map((a) => a.getAttribute("href")).filter((h) => h.startsWith("projeto.html")));
  const novos = await page.$$eval("a[href^='projetos/']", (l) => l.map((a) => a.getAttribute("href")));
  await contexto.close();
  assert.deepEqual(antigos, []);
  assert.ok(novos.includes("projetos/chronomundi.html") && novos.includes("projetos/jornada-do-bem.html"), novos.join(", "));
});

// ---------- 404, robots, sitemap e JSON-LD ----------

test("URL inexistente devolve 404 com a página 404.html (link para o início e menu)", async () => {
  const { page, contexto, resposta, erros } = await abrir("pagina-que-nao-existe");
  const titulo = await page.title();
  const inicio = await page.$('a[href="/"]');
  const menu = await page.$(".nav-toggle");
  await contexto.close();
  assert.equal(resposta.status(), 404);
  assert.equal(titulo, "Página não encontrada — João Pedro Ferreira");
  assert.ok(inicio, "sem link para /");
  assert.ok(menu, "sem menu");
  assert.deepEqual(erros, []);
});

test("404.html: sem violações axe serious/critical", async () => {
  const { page, contexto } = await abrir("404.html");
  const violacoes = await semViolacoesAxe(page);
  await contexto.close();
  assert.deepEqual(violacoes, []);
});

test("robots.txt libera o site e aponta o sitemap", () => {
  const robots = readFileSync(join(RAIZ, "robots.txt"), "utf8");
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, /^Sitemap: https:\/\/joaopferreira\.vercel\.app\/sitemap\.xml$/m);
});

test("sitemap.xml lista a página inicial e cada projeto com página", () => {
  const xml = readFileSync(join(RAIZ, "sitemap.xml"), "utf8");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const esperado = [URL_SITE + "/", ...comPagina().map((p) => `${URL_SITE}/projetos/${p.id}`)];
  assert.deepEqual(locs, esperado);
});

test("JSON-LD da página inicial descreve o João (Person)", async () => {
  const { page, contexto } = await abrir("index.html", { javaScript: false });
  const blocos = await page.$$eval('script[type="application/ld+json"]', (l) => l.map((s) => s.textContent));
  await contexto.close();
  assert.equal(blocos.length, 1);
  const d = JSON.parse(blocos[0]);
  assert.equal(d["@context"], "https://schema.org");
  assert.equal(d["@type"], "Person");
  assert.equal(d.name, "João Pedro Ferreira");
  assert.equal(d.url, URL_SITE + "/");
  assert.equal(d.jobTitle, "Estagiário em Desenvolvimento Java");
  assert.equal(d.worksFor?.name, "Yank Solutions");
  assert.equal(d.alumniOf?.name, "UNISAGRADO");
  assert.ok(d.sameAs.includes("https://github.com/joaopferreira7"));
  assert.ok(d.sameAs.includes("https://www.linkedin.com/in/joaopedroferreira19"));
});

// ---------- Versão de cache ----------

test("todas as páginas usam a mesma versão ?v= nos arquivos locais de CSS/JS", () => {
  const paginas = ["index.html", "projeto.html", "404.html", ...comPagina().map((p) => `projetos/${p.id}.html`)];
  const versoes = new Set();
  for (const pagina of paginas) {
    const html = readFileSync(join(RAIZ, pagina), "utf8");
    for (const m of html.matchAll(/(?:href|src)="[^"]*?(?:style\.css|dados\.js|script\.js|menu\.js|galeria\.js)\?v=([^"]+)"/g)) versoes.add(m[1]);
  }
  assert.equal(versoes.size, 1, [...versoes].join(", "));
});

// ---------- vercel.json ----------

test("vercel.json: /projeto?id= redireciona (308) só os ids que têm página; o resto fica em projeto.html", () => {
  const config = JSON.parse(readFileSync(join(RAIZ, "vercel.json"), "utf8"));
  const regra = (config.redirects || []).find((r) => r.source === "/projeto");
  assert.ok(regra, "sem regra para /projeto");
  assert.equal(regra.destination, "/projetos/:id");
  assert.equal(regra.permanent, true);
  const filtro = regra.has?.find((h) => h.type === "query" && h.key === "id");
  assert.ok(filtro, "sem filtro pela query id");
  const casa = (id) => new RegExp(`^(?:${filtro.value})$`).test(id);
  const comPag = comPagina().map((p) => p.id);
  const semPag = dadosDoSite().filter((p) => !comPag.includes(p.id)).map((p) => p.id);
  assert.deepEqual(comPag.filter((id) => !casa(id)), [], "ids com página sem redirect");
  assert.deepEqual([...semPag, "inexistente"].filter(casa), [], "ids sem página redirecionados para uma 404");
});

test("topo: a escultura carrega, é decorativa e tem versão menor para o celular", async () => {
  const { page, contexto } = await abrir("/");
  const arte = await page.$eval(".hero-art", (i) => i.decode().then(() => ({ alt: i.alt, largura: i.naturalWidth, srcset: i.srcset })));
  await contexto.close();
  assert.equal(arte.alt, "");
  assert.ok(arte.largura > 0);
  assert.match(arte.srcset, /escultura-800\.webp 800w/);
});

test("visual: acento verde-limão, Manrope no texto e IBM Plex Mono nos rótulos", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.evaluate(() => ({
    acento: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
    texto: getComputedStyle(document.body).fontFamily,
    rotulo: getComputedStyle(document.querySelector(".kicker")).fontFamily,
    rotulos: document.querySelectorAll("main > .section .kicker").length,
    secoes: document.querySelectorAll("main > .section").length,
  }));
  await contexto.close();
  assert.equal(r.acento, "#b9ed36");
  assert.match(r.texto, /^Manrope/);
  assert.match(r.rotulo, /^"IBM Plex Mono"/);
  assert.equal(r.rotulos, r.secoes, "cada seção tem o rótulo numerado");
});

test("movimento reduzido: nada anima e o conteúdo fica visível", async () => {
  const { page, contexto } = await abrir("/");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const r = await page.evaluate(() => ({
    animando: [".marquee-track", ".hero-art", ".hero-name .ln > span"].filter(
      (s) => getComputedStyle(document.querySelector(s)).animationName !== "none"
    ),
    ocultos: [...document.querySelectorAll(".reveal")].filter((e) => getComputedStyle(e).opacity !== "1").length,
  }));
  assert.deepEqual(r.animando, []);
  assert.equal(r.ocultos, 0);
  await contexto.close();
});

test("contador de certificados termina no valor certo", async () => {
  const { page, contexto } = await abrir("/");
  await page.locator("#cert-stats").scrollIntoViewIfNeeded();
  const total = String(await page.locator(".cert").count());
  await page.waitForFunction((n) => document.querySelector("#cert-stats strong").textContent === n, total, { timeout: 6000 });
  await page.waitForTimeout(1600); // a contagem não pode passar do total
  assert.equal(await page.locator("#cert-stats strong").first().textContent(), total);
  await contexto.close();
});

// ---------- Movimento e interação ----------

test("galeria: botões e setas do teclado passam de imagem; Esc fecha", async () => {
  const { page, contexto, erros } = await abrir("projetos/protocolo-omega.html");
  await page.click(".gallery button");
  const src = () => page.getAttribute("#lightbox-img", "src");
  const aberto = () => page.evaluate(() => document.getElementById("lightbox").open);
  const primeira = await src();
  await page.click("#lightbox-next");
  const segunda = await src();
  const aindaAberto = await aberto();
  await page.keyboard.press("ArrowRight");
  const terceira = await src();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  const volta = await src();
  await page.click("#lightbox-prev");
  const ultima = await src();
  const contador = await page.textContent("#lightbox-count");
  await page.keyboard.press("Escape");
  const fechado = !(await aberto());
  await contexto.close();
  assert.deepEqual(erros, []);
  assert.ok(aindaAberto, "o botão de avançar fechou a galeria");
  assert.equal(new Set([primeira, segunda, terceira]).size, 3);
  assert.equal(volta, primeira);
  assert.match(ultima, /blueprint-disparo\.webp$/);
  assert.equal(contador.trim(), "8 de 8");
  assert.ok(fechado);
});

test('cada página de projeto leva ao "Próximo projeto", fechando o ciclo', () => {
  const lista = comPagina();
  const problemas = [];
  lista.forEach((p, i) => {
    const proximo = lista[(i + 1) % lista.length];
    const html = readFileSync(join(RAIZ, "projetos", `${p.id}.html`), "utf8");
    const m = html.match(/<a class="next-project" href="([^"]+)"/);
    if (m?.[1] !== `${proximo.id}.html`) problemas.push(`${p.id}: ${m?.[1]}`);
  });
  assert.deepEqual(problemas, []);
});

test('botão "Copiar e-mail" copia o endereço e confirma', async () => {
  const { page, contexto } = await abrir("index.html");
  await contexto.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.click("#copy-email");
  await page.waitForFunction(() => /copiado/i.test(document.getElementById("copy-email").textContent), null, { timeout: 3000 });
  const copiado = await page.evaluate(() => navigator.clipboard.readText());
  await contexto.close();
  assert.equal(copiado, "jpf190617@gmail.com");
});

test("filtros de certificados são botões de alternância (aria-pressed), sem papéis de aba", async () => {
  const { page, contexto } = await abrir("index.html");
  await page.click('[data-filter="curso"]');
  const r = await page.evaluate(() => ({
    abas: document.querySelectorAll('#cert-filters [role="tab"], #cert-filters[role="tablist"]').length,
    grupo: document.getElementById("cert-filters").getAttribute("role"),
    pressionados: [...document.querySelectorAll('#cert-filters [aria-pressed="true"]')].map((b) => b.dataset.filter),
  }));
  await contexto.close();
  assert.deepEqual(r, { abas: 0, grupo: "group", pressionados: ["curso"] });
});

test("há um botão para pausar as animações contínuas", async () => {
  const { page, contexto } = await abrir("index.html");
  const estado = () =>
    page.evaluate(() => ({
      faixa: getComputedStyle(document.querySelector(".marquee-track")).animationPlayState,
      arte: getComputedStyle(document.querySelector(".hero-art")).animationPlayState,
      pressionado: document.getElementById("motion-toggle").getAttribute("aria-pressed"),
    }));
  await page.mouse.move(5, 5);
  const antes = await estado();
  await page.click("#motion-toggle");
  await page.mouse.move(5, 5);
  const depois = await estado();
  await contexto.close();
  assert.equal(antes.faixa, "running");
  assert.equal(antes.pressionado, "false");
  assert.equal(depois.faixa, "paused");
  assert.equal(depois.arte.split(", ").at(-1), "paused"); // a flutuação para; a entrada termina
  assert.equal(depois.pressionado, "true");
});

test("topo: botões para projetos, contato e CV", async () => {
  const { page, contexto } = await abrir("index.html");
  const hrefs = await page.$$eval(".hero .cta a", (l) => l.map((a) => a.getAttribute("href")));
  await contexto.close();
  assert.deepEqual(hrefs, ["#projetos", "#contato", "cv-joao-pedro-ferreira.pdf"]);
});

test("passar o mouse num projeto com vídeo toca uma prévia muda; sair remove", async () => {
  const { page, contexto } = await abrir("index.html");
  await revelarTudo(page);
  const cartao = page.locator('[data-video]').first();
  await cartao.scrollIntoViewIfNeeded();
  const antes = await page.locator("video").count();
  await cartao.hover();
  const durante = await page.$$eval("video", (l) => l.map((v) => ({ muted: v.muted, loop: v.loop, src: v.getAttribute("src") })));
  await page.mouse.move(2, 400);
  await page.waitForTimeout(100);
  const depois = await page.locator("video").count();
  await contexto.close();
  assert.equal(antes, 0);
  assert.equal(durante.length, 1);
  assert.ok(durante[0].muted && durante[0].loop && durante[0].src.endsWith(".mp4"));
  assert.equal(depois, 0);
});

test("a capa do cartão e a capa da página do projeto compartilham o nome de transição", async () => {
  const { page, contexto } = await abrir("index.html");
  const nomeNoInicio = await page.$eval('img[src="img/projetos/meu-bolso/inicio.webp"]', (i) => i.style.viewTransitionName);
  await page.goto(page.url().replace(/index\.html$/, "projetos/meu-bolso.html"));
  const nomeNaPagina = await page.$eval(".page-cover", (i) => i.style.viewTransitionName);
  await contexto.close();
  assert.equal(nomeNoInicio, "capa-meu-bolso");
  assert.equal(nomeNaPagina, "capa-meu-bolso");
});

// ---------- Página inicial: o que o recrutador vê primeiro ----------

test("início: projetos vêm antes da experiência", async () => {
  const { page, contexto } = await abrir("/");
  const secoes = await page.$$eval("main > section", (l) => l.map((s) => s.id));
  await contexto.close();
  assert.deepEqual(secoes, ["inicio", "projetos", "sobre", "experiencia", "formacao", "certificados", "ferramentas", "contato"]);
});

test("destaques: imagem primeiro, sem caixa, com texto de até duas linhas; o primeiro é maior", async () => {
  const { page, contexto } = await abrir("/");
  const cartoes = await page.$$eval(".feat", (l) =>
    l.map((f) => {
      const estilo = getComputedStyle(f);
      return {
        primeiro: f.firstElementChild.className,
        imagens: f.querySelectorAll(".feat-shot img").length,
        blocos: f.querySelectorAll("dl").length,
        resumo: f.querySelector(".feat-resumo")?.textContent.trim().length || 0,
        caixa: parseFloat(estilo.borderTopWidth) > 0 || estilo.backgroundColor !== "rgba(0, 0, 0, 0)",
        largura: f.getBoundingClientRect().width,
        titulo: f.querySelector("h3").textContent,
      };
    })
  );
  await contexto.close();
  for (const c of cartoes) {
    assert.equal(c.primeiro, "feat-shot", c.titulo);
    assert.ok(c.imagens >= 1, c.titulo);
    assert.equal(c.blocos, 0, c.titulo);
    assert.ok(c.resumo > 0 && c.resumo <= 130, `${c.titulo}: ${c.resumo} caracteres`);
    assert.equal(c.caixa, false, c.titulo);
  }
  assert.ok(cartoes[0].largura > cartoes[1].largura * 1.8);
});

test("destaques de app vertical mostram três telas", async () => {
  const { page, contexto } = await abrir("/");
  const telas = await page.locator(".feat", { hasText: "Círculos" }).locator(".telas img").count();
  await contexto.close();
  assert.equal(telas, 3);
});

test('certificados: mostra 4 e o botão "Ver todos" revela o resto', async () => {
  const { page, contexto } = await abrir("/");
  const visiveis = () => page.locator(".cert:not([hidden])").count();
  const botao = page.locator("#cert-more");
  const total = await page.locator(".cert").count();
  const antes = [await visiveis(), (await botao.textContent()).trim(), await botao.getAttribute("aria-expanded")];
  await botao.click();
  const depois = [await visiveis(), await botao.getAttribute("aria-expanded")];
  await botao.click();
  const recolhido = await visiveis();
  await page.click('[data-filter="evento"]');
  const noFiltro = [await visiveis(), await botao.isVisible()];
  await page.click('[data-filter="todos"]');
  const deVolta = [await visiveis(), await botao.isVisible()];
  await contexto.close();
  assert.deepEqual(antes, [4, `Ver todos os ${total} certificados`, "false"]);
  assert.deepEqual(depois, [total, "true"]);
  assert.equal(recolhido, 4);
  assert.deepEqual(noFiltro, [4, false]);
  assert.deepEqual(deVolta, [4, true]);
});

test("trajetória ano a ano fica recolhida; títulos de seção têm uma cor só", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.evaluate(() => {
    const d = document.getElementById("journey").closest("details");
    return { recolhida: Boolean(d) && !d.open, duasCores: document.querySelectorAll(".section > .title .muted").length };
  });
  await contexto.close();
  assert.deepEqual(r, { recolhida: true, duasCores: 0 });
});

test("entrada ao rolar só nos destaques e nos contadores; sem barra de progresso", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.evaluate(() => ({
    outros: [...document.querySelectorAll(".reveal")].filter((e) => !e.matches(".feat, .stat")).length,
    total: document.querySelectorAll(".reveal").length,
    barra: document.querySelectorAll(".progress").length,
  }));
  await contexto.close();
  assert.equal(r.outros, 0);
  assert.ok(r.total > 0);
  assert.equal(r.barra, 0);
});

for (const caminho of ["index.html", "projetos/chronomundi.html"]) {
  test(`celular: alvos de toque com pelo menos 40 px em ${caminho}`, async () => {
    const { page, contexto } = await abrir(caminho, { celular: true });
    await revelarTudo(page);
    await page.click(".nav-toggle");
    await page.waitForTimeout(400);
    const baixos = await page.$$eval(
      ".nav-brand, .nav-toggle, .nav-links a, .btn, .btn-outline, .filter, .back, .tl-links a, summary, .social a, .cert",
      (l) =>
        l
          .filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 39.5)
          .map((e) => `${e.className || e.tagName}: ${e.textContent.trim().slice(0, 30)}`)
    );
    await contexto.close();
    assert.deepEqual(baixos, []);
  });
}

test("stack: cada ferramenta tem categoria e descrição; o filtro mostra só a categoria", async () => {
  const { page, contexto } = await abrir("/");
  const visiveis = () => page.$$eval(".stack-card:not([hidden])", (l) => l.map((c) => c.dataset.cat));
  const todos = await visiveis();
  const semDescricao = await page.$$eval(".stack-card", (l) => l.filter((c) => !c.querySelector("p")?.textContent.trim()).length);
  await page.click('[data-stack="dados"]');
  const dados = await visiveis();
  const pressionados = await page.$$eval('#stack-filters [aria-pressed="true"]', (l) => l.map((b) => b.dataset.stack));
  await page.click('[data-stack="todas"]');
  const deVolta = (await visiveis()).length;
  await contexto.close();
  assert.ok(todos.length >= 10);
  assert.equal(semDescricao, 0);
  assert.ok(dados.length > 0 && dados.every((c) => c === "dados"));
  assert.deepEqual(pressionados, ["dados"]);
  assert.equal(deVolta, todos.length);
});

test("projetos: filtro por área mostra só a área nos destaques e na lista; Todos volta tudo", async () => {
  const { page, contexto } = await abrir("/");
  const visiveis = () =>
    page.$$eval(".feat:not([hidden]), .project:not([hidden])", (l) =>
      l.filter((e) => e.getClientRects().length).map((e) => e.dataset.area)
    );
  const todos = await visiveis();
  await page.click('[data-area="jogos"]');
  const jogos = await visiveis();
  const pressionados = await page.$$eval('#project-filters [aria-pressed="true"]', (l) => l.map((b) => b.dataset.area));
  const largo = await page.$eval(".project:not([hidden])", (e) => e.dataset.area); // a lista segue visível
  await page.click('[data-area="mobile"]');
  const mobile = await visiveis();
  const primeiroLargo = await page.$$eval(".feat:not([hidden])", (l) => l[0].getBoundingClientRect().width > l[1].getBoundingClientRect().width * 1.8);
  await page.click('[data-area="todos"]');
  const deVolta = await visiveis();
  await contexto.close();
  assert.equal(todos.length, 12);
  assert.ok(todos.every(Boolean), "todo projeto tem área");
  assert.equal(jogos.length, 5);
  assert.ok(jogos.every((a) => a === "jogos"));
  assert.equal(largo, "jogos");
  assert.deepEqual(pressionados, ["jogos"]);
  assert.ok(mobile.length >= 2 && mobile.every((a) => a === "mobile"));
  assert.ok(primeiroLargo, "o primeiro destaque visível ocupa a linha inteira");
  assert.deepEqual(deVolta, todos);
});

test("stack: Spring Boot aparece entre os frameworks", async () => {
  const { page, contexto } = await abrir("/");
  const cat = await page.$$eval(".stack-card", (l) => l.find((c) => c.querySelector("h3").textContent === "Spring Boot")?.dataset.cat);
  const faixa = await page.$eval(".marquee-track", (t) => t.textContent.includes("Spring Boot"));
  await contexto.close();
  assert.equal(cat, "frameworks");
  assert.ok(faixa);
});

test("sobre: texto do João e link para a experiência", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.$eval("#sobre", (s) => ({ texto: s.textContent, link: !!s.querySelector('a[href="#experiencia"]') }));
  await contexto.close();
  assert.match(r.texto, /Yank Solutions/);
  assert.match(r.texto, /UNISAGRADO/);
  assert.ok(r.link);
});

test("menu: numa seção sem link (Ferramentas) nenhuma outra fica marcada", async () => {
  const { page, contexto } = await abrir("/");
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = "auto"));
  const marcados = async (id) => {
    await page.evaluate((i) => document.getElementById(i).scrollIntoView(), id);
    await page.waitForTimeout(500);
    return page.$$eval(".nav-links a.active", (l) => l.map((a) => a.textContent));
  };
  const certificados = await marcados("certificados");
  const ferramentas = await marcados("ferramentas");
  await contexto.close();
  assert.deepEqual(certificados, ["Certificados"]);
  assert.deepEqual(ferramentas, []);
});
