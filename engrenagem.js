// Engrenagem da requisição (FinTrack por dentro). Só a página projetos/fintrack.html carrega este arquivo.
// A cena fica presa e a rolagem empurra a requisição pelas 7 etapas.
// Sem JavaScript ou com movimento reduzido, fica o diagrama estático do HTML.
const PASTA_QUADROS = new URL("img/mecanismo/", document.currentScript.src).href;
const cena = document.getElementById("fintrack");
if (cena && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  cena.classList.add("engrenagem");
  // A sanfona fica toda aberta (sem "name", senão abrir uma fecha as outras); a rolagem escolhe a etapa.
  cena.querySelectorAll(".etapa details").forEach((d) => {
    d.removeAttribute("name");
    d.open = true;
    d.querySelector("summary").tabIndex = -1; // não abre nem fecha nada aqui: fora da ordem do Tab
  });
  cena.addEventListener("click", (e) => {
    if (e.target.closest(".etapa summary")) e.preventDefault();
  });
  const trilho = cena.querySelector(".ft-trilho");
  const palco = cena.querySelector(".ft-palco");
  const pacote = cena.querySelector(".ft-pacote");
  const etapas = [...cena.querySelectorAll(".etapa")];
  let centros = [];
  let atual = -1;

  const medir = () => {
    const base = palco.getBoundingClientRect();
    centros = etapas.map((e) => {
      const r = e.querySelector(".etapa-num").getBoundingClientRect();
      return [r.left + r.width / 2 - base.left, r.top + r.height / 2 - base.top];
    });
  };
  const ativar = (i) => {
    if (i === atual) return;
    atual = i;
    etapas.forEach((e, j) => (j === i ? e.setAttribute("aria-current", "step") : e.removeAttribute("aria-current")));
  };

  // O mecanismo (Blender, tools/mecanismo.py): a rolagem escolhe o quadro. É decorativo;
  // o texto e o código das etapas continuam no HTML.
  const QUADROS = 97;
  const POR_ETAPA = 16; // os múltiplos de 16 são as paradas
  const leve = matchMedia("(max-width: 760px)").matches;
  const salto = leve ? 2 : 1; // no celular, metade dos quadros
  const tela = document.createElement("canvas");
  tela.className = "ft-mecanismo";
  tela.setAttribute("aria-hidden", "true");
  [tela.width, tela.height] = leve ? [340, 704] : [580, 1200];
  palco.append(tela);
  const pincel = tela.getContext("2d");
  const quadros = [];
  let desenhado = -1;
  const desenhar = (pos) => {
    // para um pouco em cada etapa e acelera entre elas
    const a = Math.floor(pos);
    const f = Math.min(1, Math.max(0, (pos - a - 0.2) / 0.6));
    const alvo = (a + f * f * (3 - 2 * f)) * POR_ETAPA;
    let melhor = -1;
    quadros.forEach((_, i) => {
      if (melhor < 0 || Math.abs(i - alvo) < Math.abs(melhor - alvo)) melhor = i;
    });
    if (melhor === desenhado) return;
    desenhado = melhor;
    pincel.clearRect(0, 0, tela.width, tela.height);
    pincel.drawImage(quadros[melhor], 0, 0, tela.width, tela.height);
    tela.dataset.quadro = melhor;
  };
  const baixar = async (i) => {
    const img = new Image();
    img.src = `${PASTA_QUADROS}${leve ? "celular" : "desktop"}/${String(i).padStart(3, "0")}.webp`;
    try {
      await img.decode();
      quadros[i] = img;
      pedir();
    } catch {
      // quadro que não veio: fica o mais próximo já carregado
    }
  };
  const carregar = async () => {
    const todos = Array.from({ length: QUADROS }, (_, i) => i);
    // primeiro as 7 paradas; o resto preenche o caminho entre elas
    await Promise.all(todos.filter((i) => i % POR_ETAPA === 0).map(baixar));
    if (navigator.connection?.saveData) return;
    const fila = todos.filter((i) => i % POR_ETAPA && i % salto === 0);
    const puxar = async () => {
      while (fila.length) await baixar(fila.shift());
    };
    await Promise.all(Array.from({ length: 6 }, puxar));
  };
  new IntersectionObserver(
    (entradas, io) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      io.disconnect();
      carregar();
    },
    { rootMargin: "60% 0px" }
  ).observe(cena);

  let pedido = 0;
  const atualizar = () => {
    pedido = 0;
    // progresso 0 → 1: quanto o trilho já passou por baixo do palco preso
    const presoEm = parseFloat(getComputedStyle(palco).top) || 0;
    const curso = trilho.offsetHeight - palco.offsetHeight;
    const p = Math.min(1, Math.max(0, (presoEm - trilho.getBoundingClientRect().top) / curso));
    const pos = p * (etapas.length - 1);
    ativar(Math.round(pos));
    desenhar(pos);
    const a = Math.floor(pos);
    const b = Math.min(a + 1, etapas.length - 1);
    const f = pos - a;
    if (!centros.length) medir();
    const x = centros[a][0] + (centros[b][0] - centros[a][0]) * f;
    const y = centros[a][1] + (centros[b][1] - centros[a][1]) * f;
    pacote.style.setProperty("--px", `${(x - 4.5).toFixed(1)}px`);
    pacote.style.setProperty("--py", `${(y - 4.5).toFixed(1)}px`);
  };
  const pedir = () => (pedido ||= requestAnimationFrame(atualizar));
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", () => {
    medir();
    pedir();
  });
  medir();
  atualizar();
}
