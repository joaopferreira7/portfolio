// Dados dos projetos: dados.js (carregado antes deste arquivo).

// Formulário de contato via FormSubmit (https://formsubmit.co), sem cadastro.
// Na primeira mensagem enviada, o FormSubmit manda um e-mail de ativação para EMAIL:
// é só clicar no link uma vez. Para esconder o e-mail do código, troque pelo
// endereço aleatório que o FormSubmit envia depois da ativação.
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${EMAIL}`;

// Ícones do devicon (MIT), copiados para img/ferramentas/ (sem depender de CDN).
const icon = (name) => `img/ferramentas/${name}.svg`;

// Ferramentas: uma linha compacta de ícones. Java e Spring Boot primeiro (foco em back-end Java).
const stack = [
  { name: "Java", img: icon("java") },
  { name: "Spring Boot", img: icon("spring") },
  { name: "Python", img: icon("python") },
  { name: "Flask", img: icon("flask") },
  { name: "MySQL & SQL Server", img: icon("mysql") },
  { name: "PostgreSQL & SQLite", img: icon("postgresql") },
  { name: "Redis", img: icon("redis") },
  { name: "Docker", img: icon("docker") },
  { name: "Git & GitHub", img: icon("github") },
  { name: "pytest", img: icon("pytest") },
  { name: "C#", img: icon("csharp") },
  { name: "JavaScript", img: icon("javascript") },
  { name: "HTML & CSS", img: icon("html5") },
  { name: "Flutter", img: icon("flutter") },
  { name: "Unity", img: icon("unity") },
  { name: "YOLOv8 & PyTorch", img: icon("pytorch") },
  { name: "OpenCV", img: icon("opencv") },
  { name: "Unreal Engine", img: icon("unrealengine") },
];
document.getElementById("stack").innerHTML = stack
  .map((t) => `<span class="tool-chip"><img src="${t.img}" alt="" loading="lazy" />${t.name}</span>`)
  .join("");

// ===== Projetos: grade compacta (destaques primeiro) =====
// A capa leva o mesmo view-transition-name da capa na página do projeto.
const estiloCapa = (p) =>
  [hasPage(p) ? `view-transition-name:capa-${p.id}` : "", p.imagePosition ? `object-position:${p.imagePosition}` : ""]
    .filter(Boolean)
    .join(";");
const capa = (p) => {
  let img = `<span class="card-thumb thumb-empty" aria-hidden="true">${p.initials}</span>`;
  if (p.image)
    img = `<img class="card-thumb${p.galleryVertical ? " vertical" : ""}" src="${p.image}" alt="Captura de tela do ${p.name}" loading="lazy" style="${estiloCapa(p)}" />`;
  // Com vídeo, a capa ganha uma moldura onde a prévia toca ao passar o mouse.
  return p.video ? `<span class="midia${p.video.vertical ? " vertical" : ""}" data-video="${p.video.preview || p.video.src}">${img}</span>` : img;
};
const alvo = (p) => `href="${projectUrl(p)}"${hasPage(p) ? "" : ' target="_blank" rel="noopener"'}`;
const ordem = [...projectsData.filter((p) => p.featured), ...projectsData.filter((p) => !p.featured)];

document.getElementById("project-grid").innerHTML = ordem
  .map(
    (p) => `
    <article class="card" data-area="${p.area || ""}"${p.area === "jogos" ? " hidden" : ""}>
      <a class="card-capa" ${alvo(p)} tabindex="-1" aria-hidden="true">${capa(p)}</a>
      <div class="card-corpo">
        ${p.kind ? `<span class="rotulo">${p.kind}</span>` : ""}
        <h3><a ${alvo(p)}>${p.name}${hasPage(p) ? "" : ' <span aria-hidden="true">↗</span>'}</a></h3>
        ${p.selo ? `<span class="rotulo selo">${p.selo}</span>` : ""}
        <p class="card-resumo">${p.resumo || p.desc || p.problem}</p>
      </div>
    </article>`
  )
  .join("");

document.getElementById("project-filters").addEventListener("click", (e) => {
  const btn = e.target.closest(".filter");
  if (!btn) return;
  document.querySelectorAll("#project-filters .filter").forEach((b) => {
    b.classList.toggle("active", b === btn);
    b.setAttribute("aria-pressed", b === btn);
  });
  const area = btn.dataset.area;
  const cartoes = [...document.querySelectorAll("#project-grid .card")];
  // Jogos só aparecem na aba Jogos; "Todos" mostra o resto.
  cartoes.forEach((c) => (c.hidden = area === "todos" ? c.dataset.area === "jogos" : c.dataset.area !== area));
  animarTroca(cartoes.filter((c) => !c.hidden));
});

// ===== Formação =====
document.getElementById("edu-list").innerHTML = education
  .map(
    (e) => `
    <article class="edu-card">
      <div class="edu-head">
        <span class="edu-status${e.status === "Cursando" ? " live" : ""}">${e.status}</span>
        <span class="edu-date">${e.date}</span>
      </div>
      <h3>${e.title}</h3>
      <p class="tl-org">${e.org}</p>
      ${e.desc ? `<p class="edu-desc">${e.desc}</p>` : ""}
    </article>`
  )
  .join("");

document.getElementById("lang-list").innerHTML = languages
  .map((l) => `<div class="lang"><strong>${l.name}</strong><span>${l.level}</span></div>`)
  .join("");

document.getElementById("other-courses").innerHTML = otherCourses.map((c) => `<span class="tag">${c}</span>`).join("");

document.getElementById("journey").innerHTML = journey
  .map(
    (y) => `
    <li class="journey-year${y.future ? " future" : ""}">
      <span class="journey-label">${y.year}</span>
      <ul>${y.items.map((i) => `<li>${i}</li>`).join("")}</ul>
    </li>`
  )
  .join("");

// ===== Certificados =====
const totalHours = certificates.reduce((sum, c) => sum + c.hours, 0);
const institutions = new Set(certificates.map((c) => c.org.split(" · ")[0])).size;
document.getElementById("cert-stats").innerHTML = [
  [certificates.length, "certificados"],
  [totalHours, "horas de formação complementar"],
  [institutions, "instituições"],
]
  .map(([n, label]) => `<div class="stat"><strong>${n}</strong><span>${label}</span></div>`)
  .join("");

const certList = document.getElementById("cert-list");
certList.innerHTML = certificates
  .map(
    (c, i) => `
    <button type="button" class="cert" data-category="${c.category}" data-index="${i}" aria-label="Ampliar certificado: ${c.title}">
      <span class="cert-thumb"><img src="${c.image}-thumb.webp" alt="" loading="lazy" /></span>
      <span class="cert-body">
        <span class="cert-meta">${c.org}</span>
        <span class="cert-title">${c.title}</span>
        <span class="cert-info"><span>${c.date}</span><span class="cert-hours">${c.hours} h</span></span>
      </span>
    </button>`
  )
  .join("");

// Em "Todos" aparecem os primeiros; o botão revela o resto. Um filtro mostra a categoria inteira.
const CERTS_INICIAIS = 4;
const verMais = document.getElementById("cert-more");
let filtroCert = "todos";
let certsAbertos = false;
function mostrarCertificados() {
  certList.querySelectorAll(".cert").forEach((card, i) => {
    card.hidden =
      filtroCert === "todos" ? !certsAbertos && i >= CERTS_INICIAIS : card.dataset.category !== filtroCert;
  });
  verMais.parentElement.hidden = filtroCert !== "todos" || certificates.length <= CERTS_INICIAIS;
  verMais.textContent = certsAbertos ? "Mostrar menos" : `Ver todos os ${certificates.length} certificados`;
  verMais.setAttribute("aria-expanded", certsAbertos);
}
function animarTroca(cards) {
  cards.forEach((card) => {
    card.classList.remove("troca");
    void card.offsetWidth; // reinicia a animação
    card.classList.add("troca");
  });
}
mostrarCertificados();
verMais.addEventListener("click", () => {
  certsAbertos = !certsAbertos;
  mostrarCertificados();
  if (certsAbertos) animarTroca([...certList.children].slice(CERTS_INICIAIS));
});

document.getElementById("cert-filters").addEventListener("click", (e) => {
  const btn = e.target.closest(".filter");
  if (!btn) return;
  document.querySelectorAll("#cert-filters .filter").forEach((b) => {
    const on = b === btn;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on);
  });
  filtroCert = btn.dataset.filter;
  mostrarCertificados();
  animarTroca([...certList.children]);
});

const certBox = document.getElementById("cert-box");
const certBoxImg = document.getElementById("cert-box-img");
const certBoxLink = document.getElementById("cert-box-link");
certList.addEventListener("click", (e) => {
  const card = e.target.closest(".cert");
  if (!card) return;
  const c = certificates[card.dataset.index];
  certBoxImg.src = `${c.image}.webp`;
  certBoxImg.alt = `Certificado: ${c.title}`;
  document.getElementById("cert-box-title").textContent = `${c.title} · ${c.hours} h`;
  certBoxLink.hidden = !c.credential;
  if (c.credential) certBoxLink.href = c.credential;
  certBox.showModal();
});
document.getElementById("cert-box-close").addEventListener("click", () => certBox.close());
certBox.addEventListener("click", (e) => {
  if (e.target === certBox || e.target === certBoxImg) certBox.close();
});

document.getElementById("year").textContent = new Date().getFullYear();

// ===== Formulário de contato (FormSubmit, com fallback para mailto) =====
const form = document.getElementById("contact-form");
const note = document.getElementById("form-note");
const noteDefault = note.innerHTML;
const mailtoLink = (f, subject) =>
  `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    `${f.get("mensagem")}\n\n— ${f.get("nome")} (${f.get("email")})`
  )}`;

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(form);
  // Campo-isca (_honey): pessoas não veem nem preenchem; robôs preenchem. Não envia nada.
  if (f.get("_honey")) {
    form.reset();
    note.textContent = "Mensagem enviada! Respondo em breve.";
    return;
  }
  const subject = `[Portfólio] ${f.get("assunto")} — ${f.get("nome")}`;
  const button = form.querySelector("button");
  button.disabled = true;
  button.textContent = "Enviando…";
  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        nome: f.get("nome"),
        email: f.get("email"),
        assunto: f.get("assunto"),
        mensagem: f.get("mensagem"),
        _honey: f.get("_honey") || "",
        _subject: subject,
        _replyto: f.get("email"),
        _template: "table",
        _captcha: "false",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || String(data.success) !== "true") throw new Error(data.message || res.status);
    form.reset();
    note.textContent = "Mensagem enviada! Respondo em breve.";
  } catch {
    note.innerHTML = `Não consegui enviar agora. <a href="${mailtoLink(f, subject)}">Abrir no seu e-mail</a> ou escreva para <a href="mailto:${EMAIL}">${EMAIL}</a>.`;
  } finally {
    button.disabled = false;
    button.textContent = "Enviar mensagem";
    setTimeout(() => (note.innerHTML = noteDefault), 12000);
  }
});

// ===== Copiar e-mail =====
const copiar = document.getElementById("copy-email");
copiar.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(EMAIL);
    copiar.textContent = "E-mail copiado";
  } catch {
    copiar.textContent = EMAIL; // sem permissão de área de transferência: mostra para copiar à mão
    return;
  }
  setTimeout(() => (copiar.textContent = "Copiar e-mail"), 2500);
});

// ===== Animação de entrada =====
const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Contador dos números de certificados (10, 337, 4…)
function contar(el) {
  const fim = parseInt(el.textContent, 10);
  if (!fim || semMovimento) return;
  const inicio = performance.now();
  const passo = (t) => {
    const k = Math.min((t - inicio) / 1400, 1);
    el.textContent = Math.round(fim * (1 - Math.pow(1 - k, 4)));
    if (k < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// Só o texto da Yank (linha a linha) e os números dos certificados entram ao rolar.
// A classe .reveal é posta aqui: sem JavaScript nada fica escondido.
if (!semMovimento) {
  document.querySelectorAll(".yank .linha, .cert-stats > *").forEach((el) => el.classList.add("reveal"));
}
const io = new IntersectionObserver(
  (entries) => {
    const novos = entries.filter((en) => en.isIntersecting).map((en) => en.target);
    novos.forEach((el, i) => {
      el.style.setProperty("--stagger", `${Math.min(i, 8) * 140}ms`);
      el.classList.add("visible");
      if (el.matches(".stat")) el.querySelectorAll("strong").forEach(contar);
      io.unobserve(el);
    });
  },
  { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
// Com movimento reduzido os contadores já mostram o valor final.

// ===== Engrenagem da requisição (FinTrack por dentro) =====
// A cena fica presa e a rolagem empurra a requisição pelas 7 etapas.
// Sem JavaScript ou com movimento reduzido, fica o diagrama estático do HTML.
const cena = document.getElementById("fintrack");
if (cena && !semMovimento) {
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
    img.src = `img/mecanismo/${leve ? "celular" : "desktop"}/${String(i).padStart(3, "0")}.webp`;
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

// Prévia muda do vídeo ao passar o mouse na capa
if (!semMovimento && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  document.querySelectorAll("[data-video]").forEach((moldura) => {
    let video;
    moldura.addEventListener("pointerenter", () => {
      video = document.createElement("video");
      video.preload = "none";
      video.muted = video.loop = video.playsInline = true;
      video.setAttribute("aria-hidden", "true");
      video.src = moldura.dataset.video;
      moldura.append(video);
      video.play().catch(() => {});
    });
    moldura.addEventListener("pointerleave", () => video?.remove());
  });
}

// ===== Link ativo no menu =====
const links = [...document.querySelectorAll(".nav-links a")];
const navIO = new IntersectionObserver(
  (entries) =>
    entries.forEach((en) => {
      if (en.isIntersecting) {
        links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${en.target.id}`));
      }
    }),
  { rootMargin: "-45% 0px -50% 0px" }
);
// Observa todas as seções: no topo (#inicio), que não tem link no menu, nenhum fica marcado.
document.querySelectorAll("main > section").forEach((s) => navIO.observe(s));
