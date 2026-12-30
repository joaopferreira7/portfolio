// Dados dos projetos: dados.js (carregado antes deste arquivo).

// Formulário de contato via FormSubmit (https://formsubmit.co), sem cadastro.
// Na primeira mensagem enviada, o FormSubmit manda um e-mail de ativação para EMAIL:
// é só clicar no link uma vez. Para esconder o e-mail do código, troque pelo
// endereço aleatório que o FormSubmit envia depois da ativação.
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${EMAIL}`;

// Ícones do devicon (MIT), copiados para img/ferramentas/ (sem depender de CDN).
const icon = (name) => `img/ferramentas/${name}.svg`;

// Ferramentas, Java e Spring Boot primeiro (foco em back-end Java).
// tags: etiquetas do dados.js que contam como uso da ferramenta; provas: usos que não são projeto da grade.
const YANK = { texto: "Estágio na Yank Solutions", nota: "automações em produção", href: "#experiencia" };
const stack = [
  { name: "Java", img: icon("java"), tags: ["Java"], provas: [YANK] },
  { name: "Spring Boot", img: icon("spring"), tags: ["Spring Boot"] },
  { name: "Python", img: icon("python"), tags: ["Python"] },
  { name: "Flask", img: icon("flask"), tags: ["Flask"] },
  {
    name: "SQL Server",
    img: icon("banco-de-dados"), // desenho próprio, não é do devicon
    tags: [],
    provas: [
      { texto: "Sistema de avaliação do suporte financeiro", nota: "SQL Server · UNISAGRADO", href: "#experiencia" },
      { texto: "Aplicação de Banco de Dados Online", nota: "curso de 120 h · Fundação FAT", href: "#certificados" },
    ],
  },
  { name: "PostgreSQL & SQLite", img: icon("postgresql"), tags: ["PostgreSQL", "SQLite"] },
  { name: "Redis", img: icon("redis"), tags: ["Redis"] },
  { name: "Docker", img: icon("docker"), tags: ["Docker"] },
  {
    name: "Git & GitHub",
    img: icon("github"),
    tags: [],
    provas: [{ texto: "Repositórios públicos", nota: "github.com/joaopferreira7", href: `${GITHUB}?tab=repositories` }],
  },
  { name: "pytest", img: icon("pytest"), tags: ["pytest"] },
  { name: "C#", img: icon("csharp"), tags: ["C#"] },
  { name: "JavaScript", img: icon("javascript"), tags: ["JavaScript"] },
  { name: "HTML & CSS", img: icon("html5"), tags: ["HTML", "CSS"] },
  { name: "Flutter", img: icon("flutter"), tags: ["Flutter"] },
  { name: "Unity", img: icon("unity"), tags: ["Unity", "Unity 6"] },
  { name: "YOLOv8 & PyTorch", img: icon("pytorch"), tags: ["YOLOv8", "PyTorch"] },
  { name: "OpenCV", img: icon("opencv"), tags: ["OpenCV"] },
  { name: "Unreal Engine", img: icon("unrealengine"), tags: ["Unreal Engine 5"] },
];
const listaStack = document.getElementById("stack");
listaStack.innerHTML = stack
  .map((t, i) => `<button type="button" class="tool-chip" data-i="${i}" aria-pressed="false"><img src="${t.img}" alt="" loading="lazy" />${t.name}</button>`)
  .join("");

// Tocar numa ferramenta mostra onde ela foi usada: os projetos saem das etiquetas do dados.js.
function escolherFerramenta(i) {
  const t = stack[i];
  [...listaStack.children].forEach((b, j) => b.setAttribute("aria-pressed", j === i));
  const usos = [
    ...(t.provas || []),
    ...projectsData
      .filter((p) => p.tags.some((tag) => t.tags.includes(tag)))
      .map((p) => ({ texto: p.name, nota: p.kind, href: projectUrl(p), img: p.image?.replace(/\.webp$/, "-thumb.webp"), vertical: p.galleryVertical })),
  ];
  document.getElementById("stack-usos").innerHTML = `
    <h3>${t.name}</h3>
    <ul>${usos
      .map((u) => {
        const fora = /^https?:/.test(u.href) ? ' target="_blank" rel="noopener"' : "";
        const foto = u.img ? `<img src="${u.img}" alt="" />` : `<span class="uso-sem-foto" aria-hidden="true"></span>`;
        return `<li><a href="${u.href}"${fora}>${foto}<span><strong>${u.texto}</strong><span>${u.nota || ""}</span></span></a></li>`;
      })
      .join("")}</ul>`;
  document.dispatchEvent(new Event("ferramenta")); // o ponto (cenas.js) vai para baixo da escolhida
}
listaStack.addEventListener("click", (e) => {
  const b = e.target.closest(".tool-chip");
  if (b) escolherFerramenta(Number(b.dataset.i));
});
escolherFerramenta(0);

// ===== Projetos =====
// A capa leva o mesmo view-transition-name da capa na página do projeto. O nome não pode repetir:
// quem tem cena leva o nome na cena, não no cartão.
const estiloCapa = (p) =>
  [hasPage(p) && !p.cena ? `view-transition-name:capa-${p.id}` : "", p.imagePosition ? `object-position:${p.imagePosition}` : ""]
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

// ===== Cenas: os projetos com o campo "cena" =====
// A marca de cada cena (anel, moldura, moeda) vem desenhada no lugar final, em coordenadas da captura.
// Sem animação ela fica assim; com animação, o cenas.js leva o ponto até ela.
const PONTO_FINAL = '<span class="ponto-final" aria-hidden="true">.</span>';
const cenasExtras = {
  documentflow: { marca: '<ellipse class="marca" pathLength="1" cx="1030" cy="392.5" rx="70" ry="25" />' },
  autoleitura: {
    marca: '<path class="marca" pathLength="1" d="M278 290 437 180 467 227 307 332Z" />',
    texto: `<img class="tira" src="${P}/autoleitura/leitura.webp" width="700" height="268" alt="Recorte do contador com a leitura 00137 e confiança de 88%" loading="lazy" />`,
  },
  "feedback-radar": {
    // tampas sobre as três barras do gráfico: as 43 avaliações caem e formam cada barra
    quadro: '<span class="tampa" data-n="15"></span><span class="tampa" data-n="8"></span><span class="tampa" data-n="20"></span>',
  },
  "meu-bolso": {
    quadro: `<span class="saldo" aria-hidden="true"><img src="${P}/meu-bolso/inicio.webp" alt="" loading="lazy" /></span><span class="moeda" aria-hidden="true">R$</span>`,
  },
};
const cenas = projectsData.filter((p) => p.cena);
document.getElementById("palco").innerHTML =
  cenas
    .map((p, i) => {
      const { cor, frase, texto, legenda, w, h } = p.cena;
      const extra = cenasExtras[p.id] || {};
      const links = (p.links || []).slice(0, 1).map((l) => `<a class="btn-cena vazado" href="${l.url}" target="_blank" rel="noopener">${l.label} <span aria-hidden="true">↗</span></a>`);
      return `
    <article class="cena cena-${p.id}" id="cena-${p.id}" data-i="${i}" style="--cor:${cor};--w:${w};--h:${h}">
      <h3 class="cena-nome">${p.name.split(" ").map((x) => `<span>${x}</span>`).join(" ").replace(/<\/span>$/, `${PONTO_FINAL}</span>`)}</h3>
      <div class="cena-quadro" style="view-transition-name:capa-${p.id}"><div class="camera">
        <img class="cena-img" src="${p.image}" width="${w}" height="${h}" alt="Captura de tela do ${p.name}" loading="lazy" />
        ${extra.marca ? `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${extra.marca}</svg>` : ""}${extra.quadro || ""}
      </div></div>
      <div class="cena-texto">
        ${extra.texto || ""}
        <p class="rotulo">${p.kind}${p.selo ? ` · <span class="selo">${p.selo}</span>` : ""}</p>
        <p class="cena-frase">${frase}</p>
        <p>${texto}</p>
        <div class="cena-links"><a class="btn-cena" href="${projectUrl(p)}">Ver o projeto</a>${links.join("")}</div>
        <p class="legenda">${legenda}</p>
      </div>
    </article>`;
    })
    .join("") +
  `<nav class="palco-indice" aria-label="Projetos em destaque">${cenas.map((p, i) => `<a href="#cena-${p.id}" data-i="${i}">${p.name}</a>`).join("")}</nav>`;

// ===== Grade: os outros projetos =====
const ordem = [...projectsData.filter((p) => p.featured), ...projectsData.filter((p) => !p.featured)];
// Na abertura, só o que ainda não apareceu nas cenas; jogos ficam na aba Jogos. Cada área mostra tudo o que é dela.
const naAbertura = (p) => !p.cena && p.area !== "jogos";

document.getElementById("project-grid").innerHTML = ordem
  .map(
    (p) => `
    <article class="card" data-area="${p.area || ""}"${naAbertura(p) ? "" : " hidden"}>
      <a class="card-capa" ${alvo(p)} tabindex="-1" aria-hidden="true">${capa(p)}</a>
      <div class="card-corpo">
        ${p.kind ? `<span class="rotulo">${p.kind}</span>` : ""}
        <h4><a ${alvo(p)}>${p.name}${hasPage(p) ? "" : ' <span aria-hidden="true">↗</span>'}</a></h4>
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
  cartoes.forEach((c, i) => (c.hidden = area === "outros" ? !naAbertura(ordem[i]) : c.dataset.area !== area));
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
