// Dados dos projetos: dados.js (carregado antes deste arquivo).

// Formulário de contato via FormSubmit (https://formsubmit.co), sem cadastro.
// Na primeira mensagem enviada, o FormSubmit manda um e-mail de ativação para EMAIL:
// é só clicar no link uma vez. Para esconder o e-mail do código, troque pelo
// endereço aleatório que o FormSubmit envia depois da ativação.
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${EMAIL}`;

const featured = projectsData.filter((p) => p.featured);
const projects = projectsData.filter((p) => !p.featured);

const icon = (name, variant = "original") =>
  `https://cdn.jsdelivr.net/gh/devicons/devicon/icons/${name}/${name}-${variant}.svg`;

const toolsMain = [
  { name: "Java", role: "Estágio: sustentação de automações", img: icon("java") },
  { name: "Python", role: "APIs, back-end e IA", img: icon("python") },
  { name: "Flask", role: "APIs REST (FinTrack)", img: icon("flask") },
  { name: "SQL", role: "MySQL e SQL Server", img: icon("microsoftsqlserver") },
  { name: "C#", role: "Jogos e aplicações .NET", img: icon("csharp") },
  { name: "Unity", role: "Jogos 2D, 3D e VR", img: icon("unity") },
  { name: "Docker", role: "Ambiente do FinTrack", img: icon("docker") },
  { name: "Git & GitHub", role: "Versionamento e equipe", img: icon("github") },
];

const toolsExtra = [
  { name: "pytest", img: icon("pytest") },
  { name: "Redis", img: icon("redis") },
  { name: "MongoDB", img: icon("mongodb") },
  { name: "OpenCV", img: icon("opencv") },
  { name: "PyTorch", img: icon("pytorch") },
  { name: "Flutter", img: icon("flutter") },
  { name: "Unreal Engine", img: icon("unrealengine") },
  { name: "HTML, CSS & JS", img: icon("javascript") },
];

// ===== Renderização =====
const tagsHtml = (tags) => `<div class="tags">${tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>`;
// A capa leva o mesmo view-transition-name da capa na página do projeto.
const estiloCapa = (p) =>
  [hasPage(p) ? `view-transition-name:capa-${p.id}` : "", p.imagePosition ? `object-position:${p.imagePosition}` : ""]
    .filter(Boolean)
    .join(";");
const imagemCapa = (p, cls) =>
  `<img class="${cls}" src="${p.image}" alt="Captura de tela do ${p.name}" loading="lazy" style="${estiloCapa(p)}" />`;
// App de celular em destaque: três telas lado a lado em vez de uma fatia cortada.
const telas = (p) => {
  const [antes = "", depois = ""] = (p.gallery || [])
    .filter((s) => s !== p.image)
    .map((s) => `<img src="${s.replace(/\.webp$/, "-thumb.webp")}" alt="" loading="lazy" />`);
  return `<div class="feat-thumb telas">${antes}${imagemCapa(p, "tela")}${depois}</div>`;
};
const thumb = (p, cls) => {
  let capa = `<div class="${cls} thumb-empty" aria-hidden="true">${p.initials}</div>`;
  if (p.image) capa = cls === "feat-thumb" && p.galleryVertical ? telas(p) : imagemCapa(p, cls);
  // Com vídeo, a capa ganha uma moldura onde a prévia toca ao passar o mouse.
  const moldura = p.video && `midia${p.video.vertical ? " vertical" : ""}`;
  return moldura ? `<span class="${moldura}" data-video="${p.video.src}">${capa}</span>` : capa;
};
// A imagem do destaque também leva à página; teclado e leitor de tela usam o botão logo abaixo.
const capaDestaque = (p) =>
  hasPage(p)
    ? `<a class="feat-shot" href="${projectUrl(p)}" tabindex="-1" aria-hidden="true">${thumb(p, "feat-thumb")}</a>`
    : `<div class="feat-shot">${thumb(p, "feat-thumb")}</div>`;

document.getElementById("featured-list").innerHTML = featured
  .map(
    (p) => `
    <article class="feat reveal">
      ${capaDestaque(p)}
      <div class="feat-body">
        <span class="feat-kind">${p.kind}</span>
        <h3>${p.name}</h3>
        <p class="feat-resumo">${p.resumo || p.desc || p.problem}</p>
        ${tagsHtml(p.tags)}
        <div class="feat-links">
          ${hasPage(p) ? `<a class="btn small" href="${projectUrl(p)}">${p.video ? "Ver vídeo e capturas" : "Ver capturas"} →</a>` : ""}
          ${p.repo ? `<a class="btn-outline small" href="${GITHUB}/${p.repo}" target="_blank" rel="noopener">Código ↗</a>` : ""}
          ${(p.links || []).map((l) => `<a class="btn-outline small" href="${l.url}" target="_blank" rel="noopener">${l.label} ↗</a>`).join("")}
        </div>
      </div>
    </article>`
  )
  .join("");

document.getElementById("project-list").innerHTML = projects
  .map(
    (p) => `
    <a class="project" href="${projectUrl(p)}"${hasPage(p) ? "" : ' target="_blank" rel="noopener"'}>
      ${thumb(p, "project-thumb")}
      <div class="project-body">
        <h3>${p.name}</h3>
        <p>${p.desc}</p>
        ${tagsHtml(p.tags)}
      </div>
      <span class="project-arrow" aria-hidden="true">${hasPage(p) ? "→" : "↗"}</span>
    </a>`
  )
  .join("");

document.getElementById("tool-main").innerHTML = toolsMain
  .map(
    (t) => `
    <div class="tool">
      <div class="tool-icon"><img src="${t.img}" alt="" loading="lazy" /></div>
      <div><h3>${t.name}</h3><span>${t.role}</span></div>
    </div>`
  )
  .join("");

document.getElementById("tool-extra").innerHTML = toolsExtra
  .map(
    (t) => `
    <div class="tool-chip"><img src="${t.img}" alt="" loading="lazy" /><span>${t.name}</span></div>`
  )
  .join("");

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

// Só os destaques e os números dos certificados entram ao rolar
document.querySelectorAll(".cert-stats > *").forEach((el) => el.classList.add("reveal"));
const io = new IntersectionObserver(
  (entries) => {
    const novos = entries.filter((en) => en.isIntersecting).map((en) => en.target);
    novos.forEach((el, i) => {
      el.style.setProperty("--stagger", `${Math.min(i, 8) * 70}ms`);
      el.classList.add("visible");
      if (el.matches(".stat")) el.querySelectorAll("strong").forEach(contar);
      io.unobserve(el);
    });
  },
  { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

// Baralho de capturas acompanha o mouse
const deck = document.getElementById("deck");
if (deck && !semMovimento && matchMedia("(pointer: fine)").matches) {
  // A suavização é só a transição do CSS.
  const mover = (x, y) => {
    deck.style.setProperty("--mx", x.toFixed(3));
    deck.style.setProperty("--my", y.toFixed(3));
  };
  const hero = deck.closest(".hero");
  hero.addEventListener("pointermove", (e) => {
    if (document.documentElement.classList.contains("parado")) return;
    const r = hero.getBoundingClientRect();
    mover((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  });
  hero.addEventListener("pointerleave", () => mover(0, 0));
}

// Pausa das animações contínuas (faixa, baralho e ponto de status)
const pausa = document.getElementById("motion-toggle");
pausa.addEventListener("click", () => {
  const parado = document.documentElement.classList.toggle("parado");
  pausa.setAttribute("aria-pressed", parado);
});
// Longe da tela, elas também param
const foraIO = new IntersectionObserver(
  (entries) => entries.forEach((en) => en.target.classList.toggle("fora", !en.isIntersecting)),
  { rootMargin: "50% 0px" }
);
document.querySelectorAll(".hero, .marquee").forEach((el) => foraIO.observe(el));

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
// Observa todas as seções: numa sem link no menu (Ferramentas), nenhum fica marcado.
document.querySelectorAll("main > section").forEach((s) => navIO.observe(s));
