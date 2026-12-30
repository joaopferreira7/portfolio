// Testes do portfólio. Rodar com: cd tests && node --test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, existsSync, statSync } from "node:fs";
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

const ITENS_MENU = ["Experiência", "Projetos", "Habilidades", "Formação", "Vamos conversar"];

test("desktop: botão Menu oculto e os 5 links visíveis", async () => {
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

test("todo projeto tem capa e galeria que existem", () => {
  const problemas = [];
  for (const p of dadosDoSite()) {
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
    for (const m of html.matchAll(/(?:href|src)="[^"]*?(?:style\.css|dados\.js|script\.js|menu\.js|galeria\.js|projeto\.js)\?v=([^"]+)"/g)) versoes.add(m[1]);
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

// ---------- Visual (redesign "manual da Braun", 12/2026) ----------

test("topo: só tipografia (sem escultura) e ficha técnica com cargo, empresa e formação", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.evaluate(() => ({
    imagens: document.querySelectorAll(".hero img").length,
    preload: document.querySelectorAll('link[rel="preload"][as="image"]').length,
    nome: document.querySelector(".hero h1").textContent.replace(/\s+/g, " ").trim(),
    ficha: document.querySelector(".hero .ficha")?.textContent || "",
  }));
  await contexto.close();
  assert.equal(r.imagens, 0);
  assert.equal(r.preload, 0);
  assert.match(r.nome, /João Pedro Ferreira/);
  assert.match(r.ficha, /Yank Solutions/);
  assert.match(r.ficha, /UNISAGRADO/);
  assert.match(r.ficha, /Java/);
});

test("visual: papel claro, acento laranja, Inter Tight no texto e JetBrains Mono nos rótulos", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.evaluate(() => ({
    fundo: getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
    acento: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
    texto: getComputedStyle(document.body).fontFamily,
    rotulo: getComputedStyle(document.querySelector(".rotulo")).fontFamily,
    kickers: document.querySelectorAll(".kicker").length,
  }));
  await contexto.close();
  assert.equal(r.fundo, "#f1f0ec");
  assert.equal(r.acento, "#c2410c");
  assert.match(r.texto, /^"Inter Tight"/);
  assert.match(r.rotulo, /^"JetBrains Mono"/);
  assert.equal(r.kickers, 0, "sem rótulos numerados 01 / …");
});

test("sem animação contínua: nada roda em loop na página inicial", async () => {
  const { page, contexto } = await abrir("/");
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({
    infinitas: document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations === Infinity).length,
    faixa: document.querySelectorAll(".marquee, .faixa").length,
  }));
  await contexto.close();
  assert.deepEqual(r, { infinitas: 0, faixa: 0 });
});

test("movimento reduzido: nada viaja, as cenas ficam uma embaixo da outra e tudo fica visível", async () => {
  const contexto = await navegador.newContext({ ...DESKTOP, reducedMotion: "reduce" });
  const page = await contexto.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(servidor.url + "/");
  const r = await page.evaluate(() => ({
    viaja: document.documentElement.classList.contains("viaja"),
    ponto: document.querySelectorAll("#ponto, .raio, .lente").length,
    ocultos: [...document.querySelectorAll(".reveal")].filter((e) => getComputedStyle(e).opacity !== "1").length,
    cortadas: [...document.querySelectorAll(".cena")].filter((c) => getComputedStyle(c).clipPath !== "none").length,
    empilhadas: [...document.querySelectorAll(".cena")].every((c, i, l) => !i || c.getBoundingClientRect().top >= l[i - 1].getBoundingClientRect().bottom - 1),
    marcas: [...document.querySelectorAll(".marca, .moeda, .saldo")].filter((m) => getComputedStyle(m).visibility !== "visible").length,
  }));
  await contexto.close();
  assert.deepEqual(r, { viaja: false, ponto: 0, ocultos: 0, cortadas: 0, empilhadas: true, marcas: 0 });
});

test("FinTrack sem a cena presa: etapas em sanfona, uma aberta por vez (começa na 1)", async () => {
  const contexto = await navegador.newContext({ ...DESKTOP, reducedMotion: "reduce" });
  const page = await contexto.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(servidor.url + "/projetos/fintrack.html");
  const abertas = () =>
    page.$$eval("#fintrack .etapa", (l) =>
      l.map((e, i) => (e.querySelector("pre").checkVisibility() ? i + 1 : 0)).filter(Boolean)
    );
  const inicio = await abertas();
  await page.click("#fintrack .etapa:nth-child(4) summary");
  const depois = await abertas();
  const titulos = await page.$$eval("#fintrack .etapa summary", (l) => l.filter((s) => s.getClientRects().length).length);
  await contexto.close();
  assert.deepEqual(inicio, [1]);
  assert.deepEqual(depois, [4], "abrir a 4 fecha a 1");
  assert.equal(titulos, 7, "os 7 títulos ficam sempre à vista");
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

// ---------- FinTrack por dentro (na página do projeto) ----------

test("FinTrack por dentro: sem JavaScript, as 7 etapas e o código real aparecem; rótulo honesto (Python/Flask, sem Java)", async () => {
  const { page, contexto } = await abrir("/projetos/fintrack.html", { javaScript: false });
  const linkCodigo = await page.$$eval(".feat-links a", (l) => l.map((a) => a.getAttribute("href")));
  const r = await page.$eval("#fintrack", (s) => ({
    etapas: [...s.querySelectorAll("ol .etapa")].map((e) => ({
      titulo: e.querySelector("h3")?.textContent.trim(),
      codigo: e.querySelector("pre code")?.textContent.trim().length || 0,
      visivel: e.getClientRects().length > 0,
    })),
    texto: s.textContent,
  }));
  await contexto.close();
  assert.equal(r.etapas.length, 7);
  for (const e of r.etapas) {
    assert.ok(e.titulo && e.codigo > 0 && e.visivel, JSON.stringify(e));
  }
  assert.match(r.texto, /Python/);
  assert.match(r.texto, /Flask/);
  assert.doesNotMatch(r.texto, /Java\b/);
  assert.match(r.texto, /POST \/api\/v1\/gastos/);
  assert.ok(linkCodigo.some((h) => /github\.com\/joaopferreira7\/FinTrack$/.test(h)));
});

for (const [nome, opcoes] of [["desktop", {}], ["celular", { celular: true }]]) {
  test(`FinTrack por dentro (${nome}): a rolagem empurra a requisição da etapa 1 à 7`, async () => {
    const { page, contexto } = await abrir("/projetos/fintrack.html", opcoes);
    await page.evaluate(() => (document.documentElement.style.scrollBehavior = "auto"));
    const ativa = async (fracao) => {
      await page.evaluate((f) => {
        const s = document.getElementById("fintrack");
        const topo = s.getBoundingClientRect().top + scrollY;
        scrollTo(0, topo + f * (s.offsetHeight - innerHeight));
      }, fracao);
      await page.waitForTimeout(250);
      return page.evaluate(() => {
        const atual = [...document.querySelectorAll("#fintrack .etapa")].findIndex((e) => e.getAttribute("aria-current") === "step");
        const pre = document.querySelector('#fintrack .etapa[aria-current="step"] pre');
        const r = pre.getBoundingClientRect();
        return { atual: atual + 1, dentro: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, rola: pre.scrollWidth > pre.clientWidth };
      });
    };
    const presa = await page.$eval("#fintrack", (s) => s.classList.contains("engrenagem") && s.offsetHeight > innerHeight * 3);
    // Leitor de tela: as etapas apagadas continuam na árvore de acessibilidade (nada de visibility:hidden ou display:none)
    const escondidas = await page.$$eval("#fintrack .etapa h3, #fintrack .etapa-det", (l) =>
      l.filter((e) => ["hidden", "collapse"].includes(getComputedStyle(e).visibility) || getComputedStyle(e).display === "none").length
    );
    assert.equal(escondidas, 0, "etapas escondidas do leitor de tela");
    const inicio = await ativa(0.01);
    const meio = await ativa(0.5);
    const fim = await ativa(0.99);
    await contexto.close();
    assert.ok(presa, "a cena fica presa na tela por várias telas de rolagem");
    assert.equal(inicio.atual, 1);
    assert.ok(meio.atual >= 3 && meio.atual <= 5, `meio: etapa ${meio.atual}`);
    assert.equal(fim.atual, 7);
    for (const e of [meio, fim]) assert.ok(e.dentro, "com a cena presa, o código da etapa ativa cabe na tela");
    for (const e of [inicio, meio, fim]) assert.equal(e.rola, false, "o código não vira área de rolagem horizontal");
  });
}

// ---------- O mecanismo em 3D da cena ----------

const irNaCena = (page, etapa) =>
  page.evaluate((e) => {
    document.documentElement.style.scrollBehavior = "auto";
    const t = document.querySelector(".ft-trilho");
    const p = document.querySelector(".ft-palco");
    const topo = t.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(p).top);
    scrollTo(0, topo + ((t.offsetHeight - p.offsetHeight) * (e - 1)) / 6);
  }, etapa);

for (const [nome, opcoes, pasta] of [["desktop", {}, "desktop"], ["celular", { celular: true }, "celular"]]) {
  test(`mecanismo (${nome}): só baixa perto da cena; a rolagem escolhe o quadro, na ida e na volta`, async () => {
    const { page, contexto, erros, respostasRuins } = await abrir("/projetos/fintrack.html", opcoes);
    const pedidos = [];
    page.on("request", (r) => r.url().includes("/img/mecanismo/") && pedidos.push(r.url()));
    await page.waitForTimeout(500);
    assert.equal(pedidos.length, 0, "no topo da página, nenhum quadro é baixado");
    for (const etapa of [1, 5, 7, 3]) {
      await irNaCena(page, etapa);
      await page.waitForFunction((q) => document.querySelector(".ft-mecanismo").dataset.quadro === String(q), (etapa - 1) * 16, { timeout: 8000 });
    }
    const r = await page.$eval(".ft-mecanismo", (c) => ({
      oculto: c.getAttribute("aria-hidden"),
      pintado: c.getContext("2d").getImageData(c.width / 2, c.height / 4, 1, 1).data[3] > 0,
    }));
    await contexto.close();
    assert.deepEqual(r, { oculto: "true", pintado: true });
    assert.ok(pedidos.length >= 7 && pedidos.every((u) => u.includes(`/mecanismo/${pasta}/`)), "cada tela baixa só a versão dela");
    assert.deepEqual([erros, respostasRuins], [[], []]);
  });
}

for (const [largura, altura] of [[1440, 900], [1366, 768], [1200, 800], [1024, 768], [800, 1100], [390, 844], [375, 667], [360, 740], [844, 390]]) {
  test(`mecanismo (${largura}×${altura}): não cobre o código nem as etapas e cabe na tela`, async () => {
    const contexto = await navegador.newContext({ viewport: { width: largura, height: altura } });
    const page = await contexto.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await page.goto(servidor.url + "/projetos/fintrack.html");
    const problemas = [];
    for (let etapa = 1; etapa <= 7; etapa++) {
      await irNaCena(page, etapa);
      await page.waitForTimeout(120);
      problemas.push(...(await page.evaluate((n) => {
        const c = document.querySelector(".ft-mecanismo").getBoundingClientRect();
        const bate = (r) => r.left < c.right - 1 && r.right > c.left + 1 && r.top < c.bottom - 1 && r.bottom > c.top + 1;
        const ruins = [];
        const ativa = document.querySelector('.etapa[aria-current="step"]');
        for (const e of [ativa.querySelector("pre"), ativa.querySelector("p"), ...document.querySelectorAll(".etapa-num")]) {
          if (c.height && bate(e.getBoundingClientRect())) ruins.push(`etapa ${n}: cobre ${e.tagName}`);
        }
        if (c.height && (c.top < 0 || c.bottom > innerHeight || c.right > innerWidth)) ruins.push(`etapa ${n}: fora da tela`);
        const pre = ativa.querySelector("pre").getBoundingClientRect();
        if (ativa.querySelector("p").getBoundingClientRect().top < document.querySelector(".nav").getBoundingClientRect().bottom) ruins.push(`etapa ${n}: texto embaixo do menu`);
        if (pre.bottom > innerHeight || pre.top < 0) ruins.push(`etapa ${n}: código cortado`);
        return ruins;
      }, etapa)));
    }
    await contexto.close();
    assert.deepEqual(problemas, []);
  });
}

test("mecanismo: com movimento reduzido, nem existe nem baixa quadros", async () => {
  const contexto = await navegador.newContext({ ...DESKTOP, reducedMotion: "reduce" });
  const page = await contexto.newPage();
  const pedidos = [];
  page.on("request", (r) => r.url().includes("/img/mecanismo/") && pedidos.push(r.url()));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(servidor.url + "/projetos/fintrack.html");
  await page.locator("#fintrack").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const existe = await page.locator(".ft-mecanismo").count();
  await contexto.close();
  assert.deepEqual([existe, pedidos.length], [0, 0]);
});

test("mecanismo: todos os quadros existem e o peso fica no teto (4 MB no desktop, 1,5 MB no celular)", () => {
  for (const [pasta, salto, teto] of [["desktop", 1, 4e6], ["celular", 2, 1.5e6]]) {
    let total = 0;
    for (let i = 0; i < 97; i += salto) total += statSync(join(RAIZ, "img/mecanismo", pasta, `${String(i).padStart(3, "0")}.webp`)).size;
    assert.ok(total <= teto, `${pasta}: ${(total / 1e6).toFixed(2)} MB`);
  }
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
  const esperado = readFileSync(join(RAIZ, "dados.js"), "utf8").match(/const EMAIL = "([^"]+)"/)[1];
  assert.equal(copiado, esperado);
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

test("topo: dois botões, para os projetos e para o CV", async () => {
  const { page, contexto } = await abrir("index.html");
  const hrefs = await page.$$eval(".hero .cta a", (l) => l.map((a) => a.getAttribute("href")));
  await contexto.close();
  assert.deepEqual(hrefs, ["#projetos", "cv-joao-pedro-ferreira.pdf"]);
});

test("passar o mouse num projeto com vídeo toca uma prévia muda; sair remove", async () => {
  const { page, contexto } = await abrir("index.html");
  await revelarTudo(page);
  const cartao = page.locator(".card:not([hidden]) [data-video]").first();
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
  const nomeNoInicio = await page.$eval("#cena-meu-bolso .cena-quadro", (q) => (scrollTo({ top: document.getElementById("palco-trilho").offsetTop + 3.6 * innerHeight, behavior: "instant" }), new Promise((ok) => setTimeout(() => ok(q.style.viewTransitionName), 300))));
  await page.goto(page.url().replace(/index\.html$/, "projetos/meu-bolso.html"));
  const nomeNaPagina = await page.$eval(".page-cover", (i) => i.style.viewTransitionName);
  await contexto.close();
  assert.equal(nomeNoInicio, "capa-meu-bolso");
  assert.equal(nomeNaPagina, "capa-meu-bolso");
});

// ---------- Página inicial: o que o recrutador vê primeiro ----------

test("início: as cenas na ordem do brief, sem o FinTrack", async () => {
  const { page, contexto } = await abrir("/");
  const secoes = await page.$$eval("main > section", (l) => l.map((s) => s.id));
  await contexto.close();
  assert.deepEqual(secoes, ["inicio", "experiencia", "projetos", "habilidades", "formacao", "contato"]);
});

test("experiência: abre com o estágio Java na Yank; as outras vêm em lista curta", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.$eval("#experiencia", (s) => ({
    destaque: s.querySelector(".yank")?.textContent || "",
    outras: s.querySelectorAll(".outras-exp li").length,
  }));
  await contexto.close();
  assert.match(r.destaque, /Yank Solutions/);
  assert.match(r.destaque, /Java/);
  assert.match(r.destaque, /11\/2025/);
  assert.equal(r.outras, 4);
});

test("habilidades: Java e Spring Boot primeiro, sem filtro, nota nem porcentagem", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.evaluate(() => ({
    nomes: [...document.querySelectorAll("#stack .tool-chip")].map((c) => c.textContent.trim()),
    filtro: document.querySelectorAll("#stack-filters").length,
    descricoes: document.querySelectorAll("#stack p").length,
  }));
  await contexto.close();
  assert.ok(r.nomes.length >= 10);
  assert.deepEqual(r.nomes.slice(0, 2), ["Java", "Spring Boot"]);
  assert.equal(r.filtro, 0);
  assert.equal(r.descricoes, 0);
});

test("habilidades: toda ferramenta mostra pelo menos um uso real, e tocar troca a prova", async () => {
  const { page, contexto, respostasRuins } = await abrir("/");
  const botoes = page.locator("#stack .tool-chip");
  const semProva = [];
  for (let i = 0; i < (await botoes.count()); i++) {
    await botoes.nth(i).click();
    const r = await page.evaluate(() => ({
      titulo: document.querySelector("#stack-usos h3").textContent,
      usos: [...document.querySelectorAll("#stack-usos a")].map((a) => a.textContent),
      marcado: [...document.querySelectorAll('#stack [aria-pressed="true"]')].map((b) => b.textContent.trim()),
    }));
    assert.deepEqual(r.marcado, [r.titulo]);
    if (!r.usos.length || r.usos.some((u) => /undefined/.test(u))) semProva.push(r.titulo);
    if (r.titulo === "Java") assert.ok(r.usos.some((u) => /Yank/.test(u)) && r.usos.some((u) => /DocumentFlow/.test(u)));
  }
  await contexto.close();
  assert.deepEqual([semProva, respostasRuins], [[], []]);
});

test("projetos: grade compacta, cada cartão com capa primeiro e resumo de até duas linhas", async () => {
  const { page, contexto } = await abrir("/");
  const cartoes = await page.$$eval("#project-grid .card", (l) =>
    l.map((c) => ({
      primeiro: c.firstElementChild.className,
      resumo: c.querySelector(".card-resumo")?.textContent.trim().length || 0,
      titulo: c.querySelector("h4").textContent,
      topo: Math.round(c.getBoundingClientRect().top),
      visivel: !c.hidden,
    }))
  );
  await contexto.close();
  assert.equal(cartoes.length, 15);
  for (const c of cartoes) {
    assert.match(c.primeiro, /card-capa/, c.titulo);
    assert.ok(c.resumo > 0 && c.resumo <= 320, `${c.titulo}: ${c.resumo} caracteres`);
  }
  const vistos = cartoes.filter((c) => c.visivel);
  assert.ok(vistos.filter((c) => c.topo === vistos[0].topo).length >= 3, "no desktop, três ou mais por linha");
});

test("celular: projetos em linhas curtas (miniatura ao lado do texto)", async () => {
  const { page, contexto } = await abrir("/", { celular: true });
  const r = await page.$eval("#project-grid .card:not([hidden])", (c) => ({
    capa: c.querySelector(".card-capa").getBoundingClientRect().width,
    altura: c.getBoundingClientRect().height,
  }));
  await contexto.close();
  assert.ok(r.capa <= 120, `miniatura com ${r.capa}px`);
  assert.ok(r.altura <= 300, `cartão com ${r.altura}px`); // o cartão mostra o resumo inteiro (revisão de 12/2026)
});

test("projeto de app vertical mostra a tela inteira na capa, sem cortar", async () => {
  const { page, contexto } = await abrir("/");
  const ajuste = await page.locator(".card", { hasText: "Círculos" }).locator(".card-capa img").first().evaluate((i) => getComputedStyle(i).objectFit);
  await contexto.close();
  assert.equal(ajuste, "contain");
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

test("entrada ao rolar só no texto da Yank e nos contadores; o HTML não esconde nada sem JavaScript", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.evaluate(() => ({
    outros: [...document.querySelectorAll(".reveal")].filter((e) => !e.matches(".yank .linha, .stat")).length,
    total: document.querySelectorAll(".reveal").length,
    barra: document.querySelectorAll(".progress").length,
  }));
  await contexto.close();
  const html = readFileSync(join(RAIZ, "index.html"), "utf8");
  assert.equal(r.outros, 0);
  assert.ok(r.total > 0);
  assert.equal(r.barra, 0);
  assert.doesNotMatch(html, /class="[^"]*\breveal\b/, "a classe reveal só entra pelo JavaScript");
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

test("projetos: o DocumentFlow, projeto em Java, abre as cenas e a página dele leva à demonstração e ao código", async () => {
  const { page, contexto } = await abrir("/");
  const primeiro = await page.$eval(".cena", (c) => [c.querySelector("h3").textContent.trim(), c.querySelector(".btn-cena").getAttribute("href")]);
  await page.goto(servidor.url + "/projetos/documentflow.html", { waitUntil: "load" });
  const links = await page.$$eval("a", (l) => l.map((a) => a.href));
  const poster = await page.$eval("video", (v) => v.getAttribute("poster"));
  await contexto.close();
  assert.deepEqual(primeiro, ["DocumentFlow.", "projetos/documentflow.html"]);
  assert.ok(links.includes("https://document-flow-three.vercel.app/"));
  assert.ok(links.includes("https://github.com/joaopferreira7/document-flow"));
  assert.match(poster, /capa-video\.webp$/);
});

test("projetos: filtro por área mostra tudo da área; a abertura mostra o que não tem cena", async () => {
  const { page, contexto } = await abrir("/");
  const visiveis = () =>
    page.$$eval("#project-grid .card", (l) => l.filter((e) => !e.hidden && e.getClientRects().length).map((e) => e.dataset.area));
  const todos = await visiveis();
  const titulosAbertura = await page.$$eval("#project-grid .card:not([hidden]) h4", (l) => l.map((h) => h.textContent.trim()));
  const comCena = await page.$$eval(".cena-nome", (l) => l.map((h) => h.textContent.trim().replace(/\.$/, "")));
  await page.click('[data-area="ia"]');
  const ia = await visiveis();
  await page.click('[data-area="jogos"]');
  const jogos = await visiveis();
  const pressionados = await page.$$eval('#project-filters [aria-pressed="true"]', (l) => l.map((b) => b.dataset.area));
  await page.click('[data-area="mobile"]');
  const mobile = await visiveis();
  await page.click('[data-area="outros"]');
  const deVolta = await visiveis();
  await contexto.close();
  assert.equal(todos.length, 7);
  assert.equal(ia.length, 2, "a área mostra também os que têm cena");
  assert.ok(!titulosAbertura.some((t) => comCena.includes(t)), "quem tem cena não se repete na abertura da grade");
  assert.ok(todos.every(Boolean), "todo projeto tem área");
  assert.ok(!todos.includes("jogos"), "jogos só aparecem na aba Jogos");
  assert.equal(jogos.length, 4);
  assert.ok(jogos.every((a) => a === "jogos"));
  assert.deepEqual(pressionados, ["jogos"]);
  assert.ok(mobile.length >= 2 && mobile.every((a) => a === "mobile"));
  assert.deepEqual(deVolta, todos);
});

test("menu: marca a cena em que o visitante está", async () => {
  const { page, contexto } = await abrir("/");
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = "auto"));
  const marcados = async (id) => {
    await page.evaluate((i) => {
      const s = document.getElementById(i);
      scrollTo(0, s.getBoundingClientRect().top + scrollY + s.offsetHeight / 2 - innerHeight / 2);
    }, id);
    await page.waitForTimeout(500);
    return page.$$eval(".nav-links a.active", (l) => l.map((a) => a.textContent));
  };
  const habilidades = await marcados("habilidades");
  const formacao = await marcados("formacao");
  await contexto.close();
  assert.deepEqual(habilidades, ["Habilidades"]);
  assert.deepEqual(formacao, ["Formação"]);
});

// ---------- Endurecimento, desempenho e SEO (12/2026) ----------

const lerJson = (arq) => JSON.parse(readFileSync(join(RAIZ, arq), "utf8"));
const todasAsPaginas = () => ["index.html", "projeto.html", "404.html", ...comPagina().map((p) => `projetos/${p.id}.html`)];
const regrasDeSeguranca = () =>
  lerJson("vercel.json").headers.filter((h) => h.headers.some((x) => ["X-Content-Type-Options", "Content-Security-Policy"].includes(x.key)));
const cabecalhos = () => Object.fromEntries(regrasDeSeguranca().flatMap((h) => h.headers.map((x) => [x.key, x.value])));
/** Casa um caminho com o "source" do vercel.json (só "(.*)" e lookahead negativo, o que usamos aqui). */
const casaSource = (source, caminho) => new RegExp("^" + source.replaceAll("\\\\", "\\") + "$").test(caminho);

test(".vercelignore deixa fora do site os arquivos internos (CLAUDE.md, README.md, BRIEF.md, tools, tests, docs)", () => {
  const linhas = readFileSync(join(RAIZ, ".vercelignore"), "utf8").split(/\r?\n/).map((l) => l.trim().replace(/\/$/, ""));
  for (const f of ["CLAUDE.md", "README.md", "BRIEF.md", "tools", "tests", "docs"]) assert.ok(linhas.includes(f), "falta " + f);
  for (const f of ["index.html", "style.css", "script.js", "dados.js", "projetos", "img"]) assert.ok(!linhas.includes(f), f + " é do site");
});

test("vercel.json: cabeçalhos de segurança em todas as páginas e CSP restrita (fora do PDF do currículo)", () => {
  const h = cabecalhos();
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.equal(h["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(h["Permissions-Policy"], /camera=\(\)/);
  assert.equal(h["X-Frame-Options"], "DENY");
  const csp = h["Content-Security-Policy"];
  assert.ok(csp, "sem CSP");
  for (const d of ["default-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"]) {
    assert.ok(csp.includes(d), "CSP sem " + d);
  }
  assert.ok(!/unsafe-inline/.test(csp.replace("style-src-attr 'unsafe-inline'", "")), "unsafe-inline só em style-src-attr");
  assert.ok(!/unsafe-eval/.test(csp));
  assert.ok(csp.includes("https://formsubmit.co"), "CSP sem https://formsubmit.co");
  assert.ok(/font-src 'self'(;|$)/.test(csp), "fontes só do próprio site");
  assert.ok(/style-src 'self'(;|$)/.test(csp), "estilo só do próprio site");
  assert.ok(!/jsdelivr|github\.com|googleapis|gstatic/.test(csp), "ícones, favicon e fontes são locais: a CSP não precisa liberar CDN, GitHub nem Google");
  const regraCsp = regrasDeSeguranca().find((x) => x.headers.some((y) => y.key === "Content-Security-Policy"));
  assert.equal(casaSource(regraCsp.source, "/"), true);
  assert.equal(casaSource(regraCsp.source, "/projetos/fintrack"), true);
  assert.equal(casaSource(regraCsp.source, "/cv-joao-pedro-ferreira.pdf"), false, "o leitor de PDF do Chrome não se dá bem com CSP");
});

test("vercel.json: imagens e vídeos ficam em cache por um dia (com revalidação em segundo plano)", () => {
  const regra = lerJson("vercel.json").headers.find((x) => x.source === "/img/(.*)");
  assert.ok(regra, "sem regra para /img/");
  const cc = regra.headers.find((x) => x.key === "Cache-Control").value;
  assert.match(cc, /max-age=86400/);
  assert.match(cc, /stale-while-revalidate/);
});

test("nenhuma página tem script inline (a CSP bloquearia); só o JSON-LD, que não executa", () => {
  const ruins = [];
  for (const pagina of todasAsPaginas()) {
    const html = readFileSync(join(RAIZ, pagina), "utf8");
    for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
      if (!/\bsrc=/.test(m[1]) && !/application\/ld\+json/.test(m[1])) ruins.push(pagina);
    }
    if (/\son\w+=/.test(html)) ruins.push(pagina + " (manipulador on…=)");
  }
  assert.deepEqual(ruins, []);
});

/** Abre a página servindo, de verdade, a CSP do vercel.json; devolve as violações que o navegador registrar. */
async function abrirComCsp(caminho, { celular = false } = {}) {
  const csp = cabecalhos()["Content-Security-Policy"];
  const contexto = await navegador.newContext(celular ? CELULAR : DESKTOP);
  const page = await contexto.newPage();
  const violacoes = [];
  await page.exposeFunction("__violacao", (v) => violacoes.push(v));
  await page.addInitScript(() =>
    document.addEventListener("securitypolicyviolation", (e) => window.__violacao(e.violatedDirective + " ← " + e.blockedURI))
  );
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.route(/^https?:\/\/127\.0\.0\.1/, async (r) => {
    try {
      const resp = await r.fetch();
      await r.fulfill({ response: resp, headers: { ...resp.headers(), "content-security-policy": csp } });
    } catch {
      // a página fechou com a requisição em andamento: nada a servir
    }
  });
  await page.goto(servidor.url + "/" + caminho.replace(/^\//, ""), { waitUntil: "load" });
  return { page, contexto, violacoes };
}

test("CSP real: a página inicial funciona inteira (ícones, cartões, certificado, prévia de vídeo) sem violações", async () => {
  const { page, contexto, violacoes } = await abrirComCsp("index.html");
  await revelarTudo(page);
  await page.locator(".cert").first().click();
  await page.waitForSelector("#cert-box[open]");
  await page.click("#cert-box-close");
  await page.locator(".card:not([hidden]) [data-video]").first().hover();
  await page.waitForTimeout(300);
  await contexto.close();
  assert.deepEqual(violacoes, []);
});

test("CSP real: página de projeto (galeria), 404 e o endereço antigo projeto.html?id= sem violações", async () => {
  const todas = [];
  for (const [caminho, depois] of [
    ["projetos/chronomundi.html", async (page) => { await page.locator(".gallery button").first().click(); await page.waitForSelector("#lightbox[open]"); }],
    ["404.html", async () => {}],
    ["projeto.html?id=chronomundi", async (page) => { await page.waitForURL(/projetos\/chronomundi/); }],
  ]) {
    const { page, contexto, violacoes } = await abrirComCsp(caminho);
    await depois(page);
    await contexto.close();
    todas.push(...violacoes.map((v) => caminho + ": " + v));
  }
  assert.deepEqual(todas, []);
});

test('skip link: o primeiro Tab leva a "Pular para o conteúdo", visível, e o alvo existe (início, projeto, 404)', async () => {
  for (const caminho of ["index.html", "projetos/chronomundi.html", "404.html"]) {
    const { page, contexto } = await abrir(caminho);
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const a = document.activeElement;
      const box = a.getBoundingClientRect();
      const alvo = a.getAttribute("href")?.startsWith("#") ? document.querySelector(a.getAttribute("href")) : null;
      return { texto: a.textContent.trim(), visivel: box.width > 20 && box.height > 10 && box.top >= 0 && box.left >= 0, alvo: alvo?.tagName ?? null };
    });
    await contexto.close();
    assert.equal(r.texto, "Pular para o conteúdo", caminho);
    assert.equal(r.visivel, true, caminho + ": o link tem de aparecer ao receber o foco");
    assert.equal(r.alvo, "MAIN", caminho);
  }
});

test("formulário: autocomplete em nome e e-mail; campo-isca _honey fora do alcance de pessoas e enviado junto", async () => {
  const { page, contexto } = await abrir("index.html");
  const campos = await page.evaluate(() => ({
    nome: document.querySelector('input[name="nome"]').autocomplete,
    email: document.querySelector('input[name="email"]').autocomplete,
    isca: (() => {
      const i = document.querySelector('input[name="_honey"]');
      if (!i) return null;
      const b = i.getBoundingClientRect();
      return { tab: i.tabIndex, auto: i.autocomplete, escondido: !!i.closest('[aria-hidden="true"]'), foraDaTela: b.right <= 0 || b.left >= innerWidth || b.width <= 1 };
    })(),
  }));
  assert.equal(campos.nome, "name");
  assert.equal(campos.email, "email");
  assert.ok(campos.isca, "sem campo _honey");
  assert.equal(campos.isca.tab, -1);
  assert.equal(campos.isca.auto, "off");
  assert.equal(campos.isca.escondido, true);
  assert.equal(campos.isca.foraDaTela, true);
  let corpo = null;
  await page.route("https://formsubmit.co/**", (r) => {
    corpo = JSON.parse(r.request().postData());
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: "true" }) });
  });
  await page.fill('input[name="nome"]', "Recrutadora Teste");
  await page.fill('input[name="email"]', "teste@example.com");
  await page.fill('textarea[name="mensagem"]', "Olá");
  await page.click("#contact-form button[type=submit]");
  await page.waitForFunction(() => !document.querySelector("#contact-form button").disabled);
  await contexto.close();
  assert.ok(corpo && "_honey" in corpo, "o envio leva o _honey");
  assert.equal(corpo._honey, "");
});

test("formulário: se um robô preenche o campo-isca, nada é enviado", async () => {
  const { page, contexto } = await abrir("index.html");
  let chamadas = 0;
  await page.route("https://formsubmit.co/**", (r) => { chamadas++; r.fulfill({ status: 200, contentType: "application/json", body: '{"success":"true"}' }); });
  await page.fill('input[name="nome"]', "Robô");
  await page.fill('input[name="email"]', "robo@example.com");
  await page.fill('textarea[name="mensagem"]', "spam");
  await page.evaluate(() => (document.querySelector('input[name="_honey"]').value = "http://spam.example"));
  await page.click("#contact-form button[type=submit]");
  await page.waitForTimeout(400);
  await contexto.close();
  assert.equal(chamadas, 0);
});

test("favicon e apple-touch-icon são arquivos do próprio site (nada do GitHub), em todas as páginas", () => {
  const problemas = [];
  for (const pagina of todasAsPaginas()) {
    const html = readFileSync(join(RAIZ, pagina), "utf8");
    const icones = [...html.matchAll(/<link rel="(icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)];
    if (!icones.some((m) => m[1] === "icon")) problemas.push(pagina + ": sem rel=icon");
    if (!icones.some((m) => m[1] === "apple-touch-icon")) problemas.push(pagina + ": sem apple-touch-icon");
    for (const [, , href] of icones) {
      if (/^https?:/.test(href)) { problemas.push(pagina + ": ícone externo " + href); continue; }
      const arquivo = href.startsWith("/") ? join(RAIZ, href) : resolve(RAIZ, dirname(pagina), href);
      if (!existsSync(arquivo)) problemas.push(pagina + ": falta " + href);
    }
  }
  assert.deepEqual(problemas, []);
  const png = readFileSync(join(RAIZ, "apple-touch-icon.png"));
  assert.equal(png.readUInt32BE(16), 180);
  assert.equal(png.readUInt32BE(20), 180);
});

test("ferramentas: todos os ícones são arquivos do site e carregam (sem CDN)", async () => {
  assert.ok(!/cdn\.jsdelivr\.net/.test(readFileSync(join(RAIZ, "script.js"), "utf8")), "script.js ainda usa o jsDelivr");
  const { page, contexto } = await abrir("index.html");
  await page.evaluate(() => document.querySelectorAll("#stack img").forEach((i) => (i.loading = "eager")));
  await page.waitForTimeout(500);
  const r = await page.$$eval("#stack img", (l) => l.map((i) => ({ src: i.src, ok: i.complete && i.naturalWidth > 0 })));
  await contexto.close();
  assert.ok(r.length >= 10);
  assert.deepEqual(r.filter((i) => !i.ok || !i.src.startsWith(servidor.url)), []);
});

test("a prévia que toca ao passar o mouse pesa até 1,5 MB (o vídeo completo fica para a página do projeto)", () => {
  const grandes = [];
  for (const p of dadosDoSite().filter((x) => x.video)) {
    const arq = p.video.preview || p.video.src;
    const kb = statSync(join(RAIZ, arq)).size / 1024;
    if (kb > 1536) grandes.push(`${p.id}: ${arq} tem ${Math.round(kb)} KB`);
  }
  assert.deepEqual(grandes, []);
});

test("SEO: a descrição da página inicial cabe nos resultados de busca (70 a 160 caracteres)", async () => {
  const { page, contexto } = await abrir("index.html", { javaScript: false });
  const d = await page.$eval('meta[name="description"]', (m) => m.content);
  await contexto.close();
  assert.ok(d.length >= 70 && d.length <= 160, d.length + " caracteres: " + d);
});

test("SEO: cada página de projeto tem JSON-LD com trilha (Início › Projetos › nome) e a página, sem afirmar autoria", async () => {
  const problemas = [];
  for (const p of comPagina()) {
    const { page, contexto } = await abrir("projetos/" + p.id + ".html", { javaScript: false });
    const blocos = await page.$$eval('script[type="application/ld+json"]', (l) => l.map((s) => s.textContent));
    await contexto.close();
    if (blocos.length !== 1) { problemas.push(p.id + ": " + blocos.length + " blocos"); continue; }
    const g = JSON.parse(blocos[0])["@graph"] || [];
    const trilha = g.find((x) => x["@type"] === "BreadcrumbList");
    const obra = g.find((x) => x["@type"] === "WebPage");
    if (trilha?.itemListElement?.length !== 3) problemas.push(p.id + ": trilha");
    else if (trilha.itemListElement[2].name !== p.name || trilha.itemListElement[2].item !== URL_SITE + "/projetos/" + p.id) problemas.push(p.id + ": último item da trilha");
    if (!obra || obra.name !== p.name || obra.url !== URL_SITE + "/projetos/" + p.id || obra.isPartOf?.name !== "João Pedro Ferreira" || obra.about?.name !== p.name) problemas.push(p.id + ": página");
    if (blocos[0].includes('"author"') || blocos[0].includes('"creator"')) problemas.push(p.id + ": não afirme autoria (projetos em equipe)");
  }
  assert.deepEqual(problemas, []);
});

// ---------- Fontes hospedadas no próprio site (12/2026) ----------

test("fontes: nenhuma página nem o CSS usa o Google Fonts; @font-face local com font-display: swap", () => {
  const ruins = [];
  for (const pagina of todasAsPaginas()) {
    const html = readFileSync(join(RAIZ, pagina), "utf8");
    if (/fonts\.(googleapis|gstatic)\.com/.test(html)) ruins.push(pagina + ": ainda fala com o Google Fonts");
  }
  const css = readFileSync(join(RAIZ, "style.css"), "utf8");
  if (/fonts\.(googleapis|gstatic)\.com|@import/.test(css)) ruins.push("style.css: fonte ou @import externo");
  for (const [familia, arquivo] of [["Inter Tight", "fonts/inter-tight-latin.woff2"], ["JetBrains Mono", "fonts/jetbrains-mono-latin.woff2"]]) {
    const bloco = [...css.matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0]).find((b) => b.includes(`"${familia}"`));
    if (!bloco) { ruins.push(familia + ": sem @font-face"); continue; }
    if (!/font-display:\s*swap/.test(bloco)) ruins.push(familia + ": sem font-display: swap");
    if (!bloco.includes(arquivo)) ruins.push(familia + ": não aponta para " + arquivo);
    if (!existsSync(join(RAIZ, arquivo))) ruins.push("falta " + arquivo);
    else assert.equal(readFileSync(join(RAIZ, arquivo)).toString("ascii", 0, 4), "wOF2", arquivo + " não é woff2");
  }
  for (const lic of ["fonts/OFL-inter-tight.txt", "fonts/OFL-jetbrains-mono.txt"]) if (!existsSync(join(RAIZ, lic))) ruins.push("falta a licença " + lic);
  assert.deepEqual(ruins, []);
});

test("fontes: as duas famílias carregam de verdade do próprio site", async () => {
  const { page, contexto } = await abrir("index.html");
  await revelarTudo(page);
  const r = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      carregadas: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")).filter((v, i, a) => a.indexOf(v) === i).sort(),
      texto: getComputedStyle(document.querySelector(".lead")).fontFamily,
      rotulo: getComputedStyle(document.querySelector(".rotulo")).fontFamily,
    };
  });
  await contexto.close();
  assert.deepEqual(r.carregadas, ["Inter Tight", "JetBrains Mono"]);
  assert.match(r.texto, /Inter Tight/);
  assert.match(r.rotulo, /JetBrains Mono/);
});

test("fontes: a fonte do texto é pré-carregada (preload) em todas as páginas", () => {
  const sem = [];
  for (const pagina of todasAsPaginas()) {
    const html = readFileSync(join(RAIZ, pagina), "utf8");
    if (!/<link rel="preload" href="[^"]*fonts\/inter-tight-latin\.woff2" as="font" type="font\/woff2" crossorigin \/>/.test(html)) sem.push(pagina);
  }
  assert.deepEqual(sem, []);
});

test("vercel.json: as fontes ficam em cache por um ano (imutáveis)", () => {
  const regra = lerJson("vercel.json").headers.find((x) => x.source === "/fonts/(.*)");
  assert.ok(regra, "sem regra para /fonts/");
  assert.match(regra.headers.find((x) => x.key === "Cache-Control").value, /max-age=31536000.*immutable/);
});

// ---------- Campos opcionais do dados.js ----------

test("cartões de projeto sem campo opcional não mostram \"undefined\" nem rótulo vazio", async () => {
  const { page, contexto } = await abrir("index.html");
  const r = await page.evaluate(() => ({
    cartoes: [...document.querySelectorAll("#project-grid .card-corpo")].map((c) => c.textContent).filter((t) => /undefined|null/.test(t)).length,
    rotulosVazios: [...document.querySelectorAll("#project-grid .rotulo")].filter((e) => !e.textContent.trim()).length,
  }));
  await contexto.close();
  assert.equal(r.cartoes, 0);
  assert.equal(r.rotulosVazios, 0);
});

test("FinTrack por dentro: o código usa a JetBrains Mono, não a fonte do sistema", async () => {
  const { page, contexto } = await abrir("/projetos/fintrack.html");
  const familias = await page.$$eval("#fintrack pre code", (els) => els.map((e) => getComputedStyle(e).fontFamily));
  await contexto.close();
  assert.ok(familias.length > 0, "sem blocos de código");
  for (const f of familias) assert.match(f, /^"JetBrains Mono"/);
});

test("celular: projeto em equipe diz isso no que fica visível do cartão", async () => {
  const { page, contexto } = await abrir("index.html", { celular: true });
  const omitem = await page.$$eval("#project-grid .card", (cartoes) =>
    cartoes
      .filter((c) => /equipe/i.test(c.querySelector(".rotulo")?.textContent || ""))
      .filter((c) => !/equipe/i.test(c.querySelector(".card-corpo").innerText))
      .map((c) => c.querySelector("h4").textContent.trim())
  );
  await contexto.close();
  assert.deepEqual(omitem, []);
});

test("capa sem imagem (iniciais) não aparece sublinhada", async () => {
  const { page, contexto } = await abrir("index.html");
  const linhas = await page.$$eval("#project-grid .card-capa:has(.thumb-empty)", (els) => els.map((e) => getComputedStyle(e).textDecorationLine));
  await contexto.close();
  for (const l of linhas) assert.equal(l, "none");
});

// ---------- Escala tipográfica, datas e ordem das ferramentas ----------

/** Tamanhos de letra de todo elemento com texto próprio (inclui o que está recolhido; fora o que o próprio elemento esconde, como o botão Menu no desktop). */
const tamanhosDeLetra = (page) =>
  page.evaluate(() => {
    const comTexto = [...document.querySelectorAll("body *:not(script):not(style):not(option)")].filter((e) =>
      e.matches("input, select, textarea") || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    );
    return [...new Set(comTexto.filter((e) => getComputedStyle(e).display !== "none").map((e) => parseFloat(getComputedStyle(e).fontSize)))].sort((a, b) => a - b);
  });

test("escala tipográfica: no máximo 8 tamanhos na página inicial (desktop)", async () => {
  const { page, contexto } = await abrir("index.html");
  const tamanhos = await tamanhosDeLetra(page);
  await contexto.close();
  assert.ok(tamanhos.length <= 8, `${tamanhos.length} tamanhos: ${tamanhos.join(", ")}`);
});

for (const [nome, caminho, opcoes] of [
  ["início, desktop", "index.html", {}],
  ["início, celular", "index.html", { celular: true }],
  ["projeto, desktop", "projetos/jornada-do-bem.html", {}],
  ["projeto, celular", "projetos/jornada-do-bem.html", { celular: true }],
]) {
  test(`${nome}: nenhum texto menor que 12 px`, async () => {
    const { page, contexto } = await abrir(caminho, opcoes);
    const tamanhos = await tamanhosDeLetra(page);
    await contexto.close();
    assert.ok(tamanhos[0] >= 12, `menor tamanho: ${tamanhos[0]} px`);
  });
}

test("certificados: datas no formato MM/AAAA, como o resto do site", async () => {
  const { page, contexto } = await abrir("index.html");
  const datas = await page.evaluate(() => certificates.map((c) => c.date));
  await contexto.close();
  for (const d of datas) assert.match(d, /^(0[1-9]|1[0-2])\/\d{4}( — (0[1-9]|1[0-2])\/\d{4})?$/);
});

test("ferramentas: Redis fica junto do back-end, antes das de front, mobile e jogos; MongoDB saiu", async () => {
  const { page, contexto } = await abrir("index.html");
  const nomes = await page.$$eval("#stack .tool-chip", (els) => els.map((e) => e.textContent.trim()));
  await contexto.close();
  assert.ok(!nomes.includes("MongoDB"));
  for (const back of ["Redis"]) {
    assert.ok(nomes.includes(back), "sem " + back);
    for (const outro of ["C#", "JavaScript", "Flutter", "Unity"]) assert.ok(nomes.indexOf(back) < nomes.indexOf(outro), `${back} depois de ${outro}`);
  }
});

// ---------- Revisão de 12/2026 ----------

test("projetos: DocumentFlow, AutoLeitura, Feedback Radar e Meu Bolso têm cena; sem Lumi e Concilig", async () => {
  const { page, contexto } = await abrir("/");
  const titulos = await page.$$eval("#project-grid .card h4", (l) => l.map((h) => h.textContent.replace("↗", "").trim()));
  const seloDf = await page.locator(".card", { hasText: "DocumentFlow" }).locator(".selo").textContent();
  const cenas = await page.$$eval(".cena-nome", (l) => l.map((h) => h.textContent.trim().replace(/\.$/, "")));
  await contexto.close();
  assert.deepEqual(cenas, ["DocumentFlow", "AutoLeitura", "Feedback Radar", "Meu Bolso"]);
  assert.ok(!titulos.some((t) => /Lumi|Concilig/.test(t)));
  assert.match(seloDf, /demo no ar/);
});

test("projetos sem código público dizem isso no cartão, também no celular", async () => {
  const selos = Object.fromEntries(dadosDoSite().map((p) => [p.id, p.selo || ""]));
  for (const id of ["meu-bolso", "circulos", "conta-ate-cem", "protocolo-omega"])
    assert.match(selos[id], /código privado|demo|sem código público/, id);
  const { page, contexto } = await abrir("/", { celular: true });
  const visivel = await page.locator(".card", { hasText: "Círculos" }).locator(".selo").isVisible();
  const naCena = page.locator("#cena-meu-bolso .selo");
  const seloCena = [await naCena.isVisible(), await naCena.textContent()];
  await contexto.close();
  assert.ok(visivel);
  assert.deepEqual(seloCena, [true, "código privado · demo no ar"]);
});

test("início: foco em back-end e IA, sem Instagram; inglês intermediário", async () => {
  const { page, contexto } = await abrir("/");
  const r = await page.evaluate(() => ({
    papel: document.querySelector(".hero-role").textContent,
    instagram: document.querySelectorAll('#inicio a[href*="instagram"]').length,
    ingles: [...document.querySelectorAll("#lang-list .lang")].find((l) => /Inglês/.test(l.textContent))?.textContent,
  }));
  await contexto.close();
  assert.match(r.papel, /back-end/i);
  assert.match(r.papel, /IA/);
  assert.equal(r.instagram, 0);
  assert.match(r.ingles, /Intermediário/);
});

// ---------- O ponto que atravessa o site (redesign de 29/12/2026) ----------

const rolar = async (page, y) => {
  await page.evaluate((v) => {
    document.documentElement.style.scrollBehavior = "auto";
    scrollTo(0, v);
  }, y);
  await page.waitForTimeout(200);
};
const cenaEm = (page, s) =>
  page.evaluate((v) => document.getElementById("palco-trilho").getBoundingClientRect().top + scrollY + v * innerHeight, s);

for (const [largura, altura] of [[1366, 641], [1536, 730], [1366, 768], [1440, 900], [1920, 1080], [390, 844]]) {
  test(`topo (${largura}×${altura}): o nome ocupa a tela, sem corte, com cargo e os dois botões à vista`, async () => {
    const contexto = await navegador.newContext({ viewport: { width: largura, height: altura } });
    const page = await contexto.newPage();
    await page.goto(servidor.url + "/");
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const caixas = [...document.querySelectorAll(".hero-name .letra, .hero-name .ponto-final")].map((l) => l.getBoundingClientRect());
      const baixo = (q) => document.querySelector(q).getBoundingClientRect().bottom;
      return {
        esquerda: Math.min(...caixas.map((c) => c.left)),
        direita: Math.max(...caixas.map((c) => c.right)),
        cargo: baixo(".hero-role"),
        botoes: baixo(".hero-acoes .cta"),
        rotulo: document.querySelector("h1").getAttribute("aria-label"),
      };
    });
    await contexto.close();
    assert.ok(r.esquerda >= 0 && r.direita <= largura, JSON.stringify(r));
    assert.ok(r.direita - r.esquerda >= largura * (altura < 760 ? 0.65 : 0.8), "o nome ocupa a largura da tela");
    assert.ok(r.cargo <= altura && r.botoes <= altura, JSON.stringify(r));
    assert.equal(r.rotulo, "João Pedro Ferreira.");
  });
}

test("nome: o ponteiro abre a lente com o código por dentro; ao sair, ela volta a ser o ponto final", async () => {
  const { page, contexto, erros } = await abrir("/");
  await page.waitForFunction(() => !document.documentElement.classList.contains("na-lente"), null, { timeout: 8000 }); // fim da abertura
  await page.mouse.move(500, 260);
  await page.waitForTimeout(700);
  const dentro = await page.evaluate(() => ({ aberta: document.documentElement.classList.contains("na-lente"), corte: document.querySelector(".raio").style.clipPath, oculto: document.querySelector(".raio").getAttribute("aria-hidden"), codigo: document.querySelector(".raio pre").textContent }));
  await page.mouse.move(500, 890);
  await page.waitForFunction(() => !document.documentElement.classList.contains("na-lente"), null, { timeout: 5000 });
  await contexto.close();
  assert.ok(dentro.aberta && parseFloat(dentro.corte.match(/circle\(([\d.]+)/)[1]) > 80);
  assert.equal(dentro.oculto, "true");
  assert.match(dentro.codigo, /amountMismatch/);
  assert.deepEqual(erros, []);
});

for (const [largura, altura] of [[1366, 641], [1536, 730], [1280, 640], [961, 600], [1366, 768], [1920, 1080], [1024, 768]]) {
  test(`cenas (${largura}×${altura}): cada projeto aparece inteiro, na ordem, na ida e na volta`, async () => {
    const contexto = await navegador.newContext({ viewport: { width: largura, height: altura } });
    const page = await contexto.newPage();
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.goto(servidor.url + "/");
    const ver = async (i) => {
      await rolar(page, await cenaEm(page, i + 0.65));
      return page.evaluate((n) => {
        const c = document.querySelectorAll(".cena")[n];
        const fora = [...c.querySelectorAll(".cena-nome, .cena-nome .ponto-final, .cena-texto > *, .cena-links a")]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([, r]) => r.left < 0 || r.right > innerWidth || r.top < document.querySelector(".nav").offsetHeight || r.bottom > innerHeight)
          .map(([e]) => e.className || e.tagName);
        const q = c.querySelector(".cena-quadro").getBoundingClientRect();
        const cobre = [...c.querySelectorAll(".cena-nome, .cena-texto > *")].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < q.right - 1 && r.right > q.left + 1 && r.top < q.bottom - 1 && r.bottom > q.top + 1;
        }).length;
        const l = c.querySelector(".btn-cena").getBoundingClientRect();
        return {
          cena: document.getElementById("ponto").dataset.cena === c.id,
          feito: c.classList.contains("achou"),
          clicavel: c.contains(document.elementFromPoint(l.left + 10, l.top + 10)),
          fora,
          cobre,
        };
      }, i);
    };
    for (const i of [0, 1, 2, 3, 1, 0]) assert.deepEqual(await ver(i), { cena: true, feito: true, clicavel: true, fora: [], cobre: 0 }, `cena ${i + 1}`);
    await contexto.close();
    assert.deepEqual(erros, []);
  });
}

test("cenas: o índice e o teclado levam ao projeto; o menu veste a cor da cena", async () => {
  const { page, contexto } = await abrir("/");
  await rolar(page, await cenaEm(page, 0.65));
  await page.click('.palco-indice a[data-i="2"]');
  await page.waitForTimeout(300);
  const noIndice = await page.evaluate(() => [document.getElementById("ponto").dataset.cena, document.querySelector(".nav").classList.contains("na-cena")]);
  await rolar(page, await cenaEm(page, 0.65));
  await page.focus("#cena-documentflow .btn-cena.vazado");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(400);
  const noTab = await page.evaluate(() => [document.getElementById("ponto").dataset.cena, document.activeElement.closest(".cena")?.id]);
  await rolar(page, 0);
  const noTopo = await page.evaluate(() => document.querySelector(".nav").classList.contains("na-cena"));
  await contexto.close();
  assert.deepEqual(noIndice, ["cena-feedback-radar", true]);
  assert.deepEqual(noTab, ["cena-autoleitura", "cena-autoleitura"]);
  assert.equal(noTopo, false);
});

test("celular: sem viagem; as cenas ficam empilhadas e a marca se desenha ao entrar", async () => {
  const { page, contexto } = await abrir("/", { celular: true });
  const antes = await page.evaluate(() => [document.documentElement.classList.contains("viaja"), document.querySelectorAll("#ponto").length, document.querySelectorAll(".cena.espera").length]);
  await rolar(page, await page.evaluate(() => document.querySelector(".cena").getBoundingClientRect().top + scrollY - 60));
  await page.waitForTimeout(300);
  const espera = await page.$eval(".cena", (c) => c.classList.contains("espera"));
  await contexto.close();
  assert.deepEqual(antes, [false, 0, 4]);
  assert.equal(espera, false);
});

test("cenas: uma capa por nome de transição (nome repetido quebraria a passagem para a página do projeto)", async () => {
  const { page, contexto } = await abrir("/");
  const nomes = () => page.$$eval("img, .cena-quadro", (l) => l.map((i) => i.style.viewTransitionName).filter((n) => n && n !== "none"));
  const capasDeCena = (l) => l.filter((n) => /documentflow|autoleitura|feedback-radar|meu-bolso/.test(n));
  const noTopo = await nomes();
  await rolar(page, await cenaEm(page, 1.65));
  const naCena = await nomes();
  await contexto.close();
  assert.equal(new Set(noTopo).size, noTopo.length);
  assert.deepEqual(capasDeCena(noTopo), []);
  assert.deepEqual(capasDeCena(naCena), ["capa-autoleitura"], "só a cena na tela entra na transição");
});

for (const [nome, opcoes] of [["desktop, movimento reduzido", DESKTOP], ["celular, movimento reduzido", CELULAR]]) {
  test(`cenas empilhadas (${nome}): sem violações axe e sem texto por cima da captura`, async () => {
    const contexto = await navegador.newContext({ ...opcoes, reducedMotion: "reduce" });
    const page = await contexto.newPage();
    await page.goto(servidor.url + "/");
    const violacoes = await semViolacoesAxe(page);
    const cobre = await page.$$eval(".cena", (l) =>
      l.flatMap((c) => {
        const q = c.querySelector(".cena-quadro").getBoundingClientRect();
        return [...c.querySelectorAll(".cena-nome, .cena-texto > *")]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.left < q.right - 1 && r.right > q.left + 1 && r.top < q.bottom - 1 && r.bottom > q.top + 1;
          })
          .map((e) => `${c.id}: ${e.className}`);
      })
    );
    await contexto.close();
    assert.deepEqual([violacoes, cobre], [[], []]);
  });
}

test("cenas: ao voltar da página do projeto, só a cena de onde a pessoa saiu entra na transição", async () => {
  const { page, contexto } = await abrir("/");
  await page.addInitScript(() =>
    addEventListener("pagereveal", (e) =>
      (e.viewTransition?.ready ?? Promise.reject()).then(() => {
        window.naVolta = {
          capas: [...document.querySelectorAll(".cena-quadro")].map((q) => q.style.viewTransitionName).filter((n) => n !== "none"),
          abertas: [...document.querySelectorAll(".cena")].filter((c) => !c.style.clipPath.startsWith("circle(0")).length,
          y: scrollY,
        };
      }, () => (window.naVolta = "pulada"))
    )
  );
  await rolar(page, await cenaEm(page, 3.62));
  const antes = await page.evaluate(() => scrollY);
  // Com o computador ocupado o navegador pode pular a transição; aí não há o que medir, e tentamos de novo
  for (let vez = 0; vez < 4; vez++) {
    await page.click("#cena-meu-bolso .btn-cena");
    await page.waitForURL(/projetos\/meu-bolso/);
    await page.waitForTimeout(700);
    await page.goBack();
    await page.waitForFunction(() => window.naVolta);
    await page.waitForTimeout(700);
    if ((await page.evaluate(() => window.naVolta)) !== "pulada") break;
  }
  const r = await page.evaluate(() => ({ ...window.naVolta, cena: document.getElementById("ponto").dataset.cena }));
  await contexto.close();
  assert.deepEqual(r.capas, ["capa-meu-bolso"]);
  assert.ok(Math.abs(r.y - antes) < 4, `voltou para ${r.y}, estava em ${antes}`);
  assert.equal(r.cena, "cena-meu-bolso");
});

test("voltar para a página inicial cai no mesmo ponto, sem deslizar (da formação e do contato)", async () => {
  const { page, contexto } = await abrir("/");
  await page.addInitScript(() => {
    window.passou = [];
    addEventListener("scroll", () => passou.push(Math.round(scrollY)));
  });
  for (const alvo of ["#formacao", "#contato"]) {
    await rolar(page, await page.evaluate((a) => document.querySelector(a).getBoundingClientRect().top + scrollY, alvo));
    const antes = await page.evaluate(() => Math.round(scrollY));
    await page.goto(new URL("/projetos/nexo.html", page.url()).href);
    await page.goBack();
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({ y: Math.round(scrollY), passos: new Set(passou).size }));
    assert.ok(Math.abs(r.y - antes) < 4, `${alvo}: voltou para ${r.y}, estava em ${antes}`);
    assert.ok(r.passos <= 4, `${alvo}: deslizou em ${r.passos} passos`);
  }
  await contexto.close();
});

test("projetos: o Feedback Radar diz que foi em equipe e leva ao site dele; as tampas batem com as 43 avaliações", async () => {
  const { page, contexto } = await abrir("/");
  const cena = page.locator("#cena-feedback-radar");
  const texto = await cena.locator(".cena-texto").textContent();
  const site = await cena.locator(".btn-cena.vazado").getAttribute("href");
  const n = await cena.locator(".tampa").evaluateAll((l) => l.map((t) => Number(t.dataset.n)));
  await contexto.close();
  assert.match(texto, /equipe de 5/i);
  assert.equal(site, "https://feedback-radar-amber.vercel.app");
  assert.equal(n.reduce((a, b) => a + b), 43);
});
