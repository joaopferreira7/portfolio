#!/usr/bin/env node
// Traz projetos novos do GitHub para o portfólio.
//
// Uso, na raiz do repositório:  node tools/importar-projetos.mjs
//
// Entra todo repositório com o tópico "portfolio" que ainda não está no dados.js. As imagens saem da
// pasta .portfolio/ do repositório (png, jpg, webp e, se houver, um mp4). Sem a pasta, o site informado
// no repositório é fotografado. O texto vem da descrição do repositório ou de .portfolio/projeto.json.
// O script não faz commit: confira o resultado antes de publicar.
//
// Requer: gh (logado), Python 3 + Pillow, Node. Para fotografar sites, o Playwright de tests/;
// para vídeos, ffmpeg.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados } from "./gerar-paginas.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DONO = "joaopferreira7";
const TOPICO = "portfolio";
const PYTHON = process.platform === "win32" ? "python" : "python3";
const ABRE = "  // <importados> escrito por tools/importar-projetos.mjs; os textos podem ser editados à mão\n";
const FECHA = "  // </importados>\n";
const CAMPOS = ["name", "kind", "area", "desc", "tags", "featured", "problem", "did", "result", "highlights"];
const CORES = [
  "linear-gradient(135deg,#2ab3a3,#0d5c54)",
  "linear-gradient(135deg,#3d7bd9,#16386b)",
  "linear-gradient(135deg,#f2a93b,#8a3d12)",
  "linear-gradient(135deg,#b4473a,#5a1a14)",
];

const slug = (s) =>
  String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const semBarra = (url) => url.replace(/\/+$/, "").toLowerCase();
const gh = (args, opcoes = {}) => execFileSync("gh", args, { maxBuffer: 64 * 1024 * 1024, stdio: "pipe", ...opcoes });

export function githubReal(dono = DONO) {
  return {
    listarRepos: async () =>
      JSON.parse(
        gh(["repo", "list", dono, "--topic", TOPICO, "--limit", "100", "--json", "name,description,homepageUrl,isPrivate,languages"])
      ).map((r) => ({ ...r, languages: (r.languages || []).map((l) => l.node.name) })),
    baixarPasta: async (nome, destino) => {
      let itens;
      try {
        itens = JSON.parse(gh(["api", `repos/${dono}/${nome}/contents/.portfolio`]));
      } catch (e) {
        if (String(e.stderr).includes("HTTP 404")) return []; // repositório sem a pasta
        throw e;
      }
      mkdirSync(destino, { recursive: true });
      const arquivos = itens.filter((i) => i.type === "file").map((i) => basename(i.name));
      for (const arquivo of arquivos) {
        const caminho = `repos/${dono}/${nome}/contents/.portfolio/${encodeURIComponent(arquivo)}`;
        writeFileSync(join(destino, arquivo), gh(["api", "-H", "Accept: application/vnd.github.raw", caminho]));
      }
      return arquivos;
    },
  };
}

/** Três telas do site: o topo e as duas rolagens seguintes, se a página for longa o bastante. */
export async function capturarSite(url, destino) {
  const require = createRequire(join(RAIZ, "tests", "package.json"));
  const { chromium } = require("playwright");
  const navegador = await chromium.launch({ args: ["--lang=pt-BR"] });
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1280, height: 720 }, locale: "pt-BR", colorScheme: "dark" });
    await pagina.goto(url, { waitUntil: "load", timeout: 45000 });
    await pagina.waitForTimeout(3000);
    mkdirSync(destino, { recursive: true });
    const altura = await pagina.evaluate(() => document.documentElement.scrollHeight);
    for (let i = 0; i < 3 && (i === 0 || altura >= 720 * (i + 1)); i++) {
      await pagina.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), 720 * i);
      await pagina.waitForTimeout(800);
      await pagina.screenshot({ path: join(destino, `0${i + 1}-site.png`) });
    }
  } finally {
    await navegador.close();
  }
}

function converterImagem(origem, destino) {
  const codigo =
    "import sys;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB');" +
    "im.thumbnail((1280,1280));im.save(sys.argv[2],'WEBP',quality=78,method=6)";
  execFileSync(PYTHON, ["-c", codigo, origem, destino], { stdio: "pipe" });
}

function converterVideo(origem, destino) {
  execFileSync(
    "ffmpeg",
    ["-y", "-i", origem, "-vf", "scale=960:-2,fps=24", "-c:v", "libx264", "-preset", "slow", "-crf", "31", "-an", "-movflags", "+faststart", destino],
    { stdio: "pipe" }
  );
}

function jaEsta(repo, projetos) {
  return projetos.some(
    (p) =>
      p.id === slug(repo.name) ||
      p.repo?.toLowerCase() === repo.name.toLowerCase() ||
      (repo.homepageUrl && (p.links || []).some((l) => semBarra(l.url) === semBarra(repo.homepageUrl)))
  );
}

/** Monta a entrada de um repositório; devolve { motivo } quando ele não pode entrar. */
async function montar(repo, { raiz, github, capturar, temporaria }) {
  const pasta = join(temporaria, slug(repo.name));
  let arquivos = await github.baixarPasta(repo.name, pasta);
  const meta = arquivos.includes("projeto.json") ? JSON.parse(readFileSync(join(pasta, "projeto.json"), "utf8")) : {};
  const extra = Object.fromEntries(CAMPOS.filter((c) => meta[c] !== undefined).map((c) => [c, meta[c]]));

  const desc = String(extra.desc || repo.description || "").trim();
  if (desc.length < 50) return { motivo: "descrição com menos de 50 caracteres (preencha no GitHub ou em .portfolio/projeto.json)" };

  const ehImagem = (a) => /\.(png|jpe?g|webp)$/i.test(a);
  if (!arquivos.some(ehImagem) && /^https?:\/\//.test(repo.homepageUrl || "")) {
    await capturar(repo.homepageUrl, pasta);
    arquivos = readdirSync(pasta);
  }
  const imagens = arquivos.filter(ehImagem).sort();
  if (!imagens.length) return { motivo: "sem imagem: crie a pasta .portfolio/ com capturas ou informe o site no repositório" };

  const id = slug(repo.name);
  const nome = extra.name || repo.name.replace(/[-_]+/g, " ");
  const relativa = `img/projetos/${id}`;
  mkdirSync(join(raiz, relativa), { recursive: true });
  const galeria = imagens.map((arquivo) => {
    const destino = `${relativa}/${slug(basename(arquivo, extname(arquivo)))}.webp`;
    converterImagem(join(pasta, arquivo), join(raiz, destino));
    return destino;
  });

  let video;
  const mp4 = arquivos.filter((a) => /\.mp4$/i.test(a)).sort()[0];
  if (mp4) {
    try {
      converterVideo(join(pasta, mp4), join(raiz, relativa, "demo.mp4"));
      video = { src: `${relativa}/demo.mp4` };
    } catch (e) {
      console.warn(`aviso: ${repo.name}: o vídeo não foi convertido (ffmpeg instalado?)`);
    }
  }

  const destaque = Boolean(extra.featured && extra.problem && extra.did);
  const links = repo.homepageUrl ? [{ label: "Abrir o site", url: repo.homepageUrl }] : undefined;
  const entrada = {
    id,
    ...extra,
    featured: destaque || undefined,
    name: nome,
    kind: extra.kind || (destaque ? "Projeto pessoal" : undefined),
    desc,
    tags: extra.tags || (repo.languages || []).slice(0, 4),
    repo: repo.isPrivate ? undefined : repo.name, // repositório privado nunca é linkado
    links,
    color: CORES[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length],
    initials: nome.split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join(""),
    image: galeria[0],
    gallery: galeria,
    video,
  };
  return { entrada: JSON.parse(JSON.stringify(entrada)) }; // descarta os campos vazios
}

function escreverEmDados(raiz, entradas) {
  const caminho = join(raiz, "dados.js");
  const original = readFileSync(caminho, "utf8");
  const crlf = original.includes("\r\n");
  let texto = original.replace(/\r\n/g, "\n");
  if (!texto.includes(ABRE)) {
    const inicio = "const projectsData = [\n";
    if (!texto.includes(inicio)) throw new Error("não achei a lista projectsData no dados.js");
    texto = texto.replace(inicio, () => inicio + ABRE + FECHA);
  }
  const novas = entradas.map((e) => JSON.stringify(e, null, 2).replace(/^/gm, "  ") + ",\n").join("");
  texto = texto.replace(ABRE, () => ABRE + novas);
  writeFileSync(caminho, crlf ? texto.replace(/\n/g, "\r\n") : texto);
}

/** Troca a versão de cache (?v=) em todas as páginas, como manda o CLAUDE.md. */
function trocarVersao(raiz) {
  const gerador = join(raiz, "tools", "gerar-paginas.mjs");
  const atual = readFileSync(gerador, "utf8").match(/VERSAO = "([^"]+)"/)[1];
  const hoje = new Date().toISOString().slice(0, 10);
  const [data, letras] = [atual.slice(0, 10), atual.slice(10)];
  const proxima = !letras ? "a" : letras.endsWith("z") ? letras + "a" : letras.slice(0, -1) + String.fromCharCode(letras.charCodeAt(letras.length - 1) + 1);
  const nova = hoje > data ? `${hoje}a` : data + proxima;
  writeFileSync(gerador, readFileSync(gerador, "utf8").replace(`VERSAO = "${atual}"`, `VERSAO = "${nova}"`));
  for (const pagina of ["index.html", "projeto.html", "404.html"]) {
    const caminho = join(raiz, pagina);
    writeFileSync(caminho, readFileSync(caminho, "utf8").replaceAll(`?v=${atual}`, `?v=${nova}`));
  }
}

export async function importar({ raiz = RAIZ, github = githubReal(), capturar = capturarSite } = {}) {
  const importados = [];
  const pulados = [];
  const entradas = [];
  const temporaria = mkdtempSync(join(tmpdir(), "importar-"));
  try {
    const projetos = carregarDados(join(raiz, "dados.js")).projectsData;
    for (const repo of await github.listarRepos()) {
      if (jaEsta(repo, projetos)) {
        pulados.push({ repo: repo.name, motivo: "já está no portfólio" });
        continue;
      }
      try {
        const { entrada, motivo } = await montar(repo, { raiz, github, capturar, temporaria });
        if (motivo) pulados.push({ repo: repo.name, motivo });
        else {
          entradas.push(entrada);
          importados.push(entrada.id);
        }
      } catch (e) {
        rmSync(join(raiz, "img", "projetos", slug(repo.name)), { recursive: true, force: true });
        pulados.push({ repo: repo.name, motivo: `erro: ${e.message.split("\n")[0]}` });
      }
    }
    if (entradas.length) {
      escreverEmDados(raiz, entradas);
      trocarVersao(raiz);
      execFileSync(PYTHON, [join(raiz, "tools", "gerar-imagens.py")], { cwd: raiz, stdio: "pipe" });
      execFileSync(process.execPath, [join(raiz, "tools", "gerar-paginas.mjs")], { cwd: raiz, stdio: "pipe" });
    }
  } finally {
    rmSync(temporaria, { recursive: true, force: true });
  }
  return { importados, pulados };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!existsSync(join(RAIZ, "dados.js"))) throw new Error("rode a partir do repositório do portfólio");
  const { importados, pulados } = await importar();
  for (const p of pulados) console.log(`pulado: ${p.repo} (${p.motivo})`);
  for (const id of importados) console.log(`importado: ${id}`);
  if (importados.length) {
    console.log("\nAntes de publicar: abra cada imagem nova (nada de dado pessoal), revise os textos em dados.js");
    console.log("e rode os testes (cd tests && node --test). O script não faz commit.");
  } else console.log(`Nada novo. Marque o repositório com o tópico "${TOPICO}" no GitHub.`);
}
