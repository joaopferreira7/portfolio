// Testes do importador de projetos (tools/importar-projetos.mjs), sem rede: o GitHub é simulado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { importar } from "../tools/importar-projetos.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PYTHON = process.platform === "win32" ? "python" : "python3";
const DESCRICAO = "Aplicativo de lista de tarefas com lembretes, feito para estudar organização pessoal.";

/** Cópia descartável do que o importador lê e escreve. */
function copiaDoSite() {
  const dir = mkdtempSync(join(tmpdir(), "portfolio-"));
  for (const item of ["dados.js", "index.html", "projeto.html", "404.html", "vercel.json", "sitemap.xml", "tools", "img", "projetos"])
    cpSync(join(RAIZ, item), join(dir, item), { recursive: true });
  return dir;
}

function png(destino) {
  mkdirSync(dirname(destino), { recursive: true });
  execFileSync(PYTHON, ["-c", "import sys;from PIL import Image;Image.new('RGB',(1600,900),'#336699').save(sys.argv[1])", destino]);
}

const repo = (name, extra = {}) => ({ name, description: DESCRICAO, homepageUrl: "", isPrivate: false, languages: ["Python"], ...extra });

/** GitHub de mentira: cada repositório tem os arquivos da sua pasta .portfolio. */
function githubFalso(repos, pastas = {}) {
  return {
    listarRepos: async () => repos,
    baixarPasta: async (nome, destino) => {
      const arquivos = pastas[nome] || {};
      for (const [arquivo, conteudo] of Object.entries(arquivos)) {
        if (conteudo === "png") png(join(destino, arquivo));
        else {
          mkdirSync(destino, { recursive: true });
          writeFileSync(join(destino, arquivo), conteudo);
        }
      }
      return Object.keys(arquivos);
    },
  };
}

const projetos = (dir) =>
  JSON.parse(JSON.stringify(vm.runInNewContext(readFileSync(join(dir, "dados.js"), "utf8") + ";projectsData", {})));
const versao = (dir) => readFileSync(join(dir, "tools", "gerar-paginas.mjs"), "utf8").match(/VERSAO = "([^"]+)"/)[1];

test("importa projeto novo com as imagens de .portfolio/, gera a página e troca a versão de cache", async () => {
  const dir = copiaDoSite();
  try {
    const antes = versao(dir);
    const r = await importar({
      raiz: dir,
      github: githubFalso([repo("Lista-de-Tarefas")], {
        "Lista-de-Tarefas": {
          "02-detalhe.png": "png",
          "01-inicio.png": "png",
          "projeto.json": JSON.stringify({ name: "Lista de Tarefas", kind: "Web · projeto pessoal", tags: ["Python", "Flask"] }),
        },
      }),
    });
    assert.deepEqual(r.importados, ["lista-de-tarefas"]);
    const p = projetos(dir).find((x) => x.id === "lista-de-tarefas");
    assert.equal(p.name, "Lista de Tarefas");
    assert.equal(p.desc, DESCRICAO);
    assert.equal(p.repo, "Lista-de-Tarefas");
    assert.deepEqual(p.tags, ["Python", "Flask"]);
    assert.equal(p.image, "img/projetos/lista-de-tarefas/01-inicio.webp");
    assert.deepEqual(p.gallery, ["img/projetos/lista-de-tarefas/01-inicio.webp", "img/projetos/lista-de-tarefas/02-detalhe.webp"]);
    for (const src of p.gallery) assert.ok(existsSync(join(dir, src.replace(".webp", "-thumb.webp"))), src);
    assert.ok(existsSync(join(dir, "projetos", "lista-de-tarefas.html")));
    assert.ok(existsSync(join(dir, "img", "og", "lista-de-tarefas.jpg")));
    assert.notEqual(versao(dir), antes);
    for (const pagina of ["index.html", "projeto.html", "404.html"]) {
      const html = readFileSync(join(dir, pagina), "utf8");
      assert.ok(html.includes(`?v=${versao(dir)}`) && !html.includes(`?v=${antes}"`), pagina);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rodar de novo não duplica nem altera nada", async () => {
  const dir = copiaDoSite();
  try {
    const github = githubFalso([repo("app-novo")], { "app-novo": { "tela.png": "png" } });
    await importar({ raiz: dir, github });
    const depois = readFileSync(join(dir, "dados.js"), "utf8");
    const r = await importar({ raiz: dir, github });
    assert.deepEqual(r.importados, []);
    assert.equal(readFileSync(join(dir, "dados.js"), "utf8"), depois);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("repositório privado entra sem link de código, só com o site", async () => {
  const dir = copiaDoSite();
  try {
    await importar({
      raiz: dir,
      github: githubFalso([repo("segredo", { isPrivate: true, homepageUrl: "https://segredo.example.com" })], { segredo: { "a.png": "png" } }),
    });
    const p = projetos(dir).find((x) => x.id === "segredo");
    assert.equal(p.repo, undefined);
    assert.deepEqual(p.links, [{ label: "Abrir o site", url: "https://segredo.example.com" }]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("sem pasta .portfolio, fotografa o site do repositório", async () => {
  const dir = copiaDoSite();
  const pedidos = [];
  try {
    await importar({
      raiz: dir,
      github: githubFalso([repo("so-site", { homepageUrl: "https://so-site.example.com" })]),
      capturar: async (url, destino) => {
        pedidos.push(url);
        png(join(destino, "01-site.png"));
      },
    });
    assert.deepEqual(pedidos, ["https://so-site.example.com"]);
    assert.equal(projetos(dir).find((x) => x.id === "so-site").image, "img/projetos/so-site/01-site.webp");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("pula, explicando o motivo: já no portfólio, sem descrição e sem imagem", async () => {
  const dir = copiaDoSite();
  try {
    const antes = readFileSync(join(dir, "dados.js"), "utf8");
    const r = await importar({
      raiz: dir,
      github: githubFalso(
        [
          repo("FinTrack"),
          repo("controle-financeiro-pessoal", { isPrivate: true, homepageUrl: "https://controle-financeiro-pessoal-eosin.vercel.app" }),
          repo("curto", { description: "Teste" }),
          repo("sem-imagem"),
        ],
        { curto: { "a.png": "png" } }
      ),
    });
    assert.deepEqual(r.importados, []);
    const motivos = Object.fromEntries(r.pulados.map((x) => [x.repo, x.motivo]));
    assert.match(motivos.FinTrack, /já está/);
    assert.match(motivos["controle-financeiro-pessoal"], /já está/);
    assert.match(motivos.curto, /descrição/);
    assert.match(motivos["sem-imagem"], /imagem/);
    assert.equal(readFileSync(join(dir, "dados.js"), "utf8"), antes);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
