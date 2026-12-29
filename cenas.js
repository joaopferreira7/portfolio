// O ponto final do nome atravessa o site (só na página inicial; carregado depois do script.js):
//   nome → lente que mostra o código por dentro das letras → trilho da Yank → abre cada projeto e trabalha nele
//   → sublinha a ferramenta escolhida → volta a ser ponto final em "Vamos conversar."
// Tudo responde à rolagem ou ao ponteiro: nada roda sozinho em loop. Com movimento reduzido ou no
// celular, as cenas ficam uma embaixo da outra com a marca já desenhada (style.css).
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const raiz = document.documentElement;
  const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const faixa = (v, a, b) => limitar((v - a) / (b - a));
  const suave = (t) => t * t * (3 - 2 * t);
  const mistura = (a, b, t) => a + (b - a) * t;

  // ===== O nome: letras soltas e a lente =====
  const palco1 = document.getElementById("hero-palco");
  const nome = palco1.querySelector(".hero-name");
  const pontoNome = nome.querySelector(".ponto-final");
  nome.setAttribute("aria-label", nome.textContent.trim()); // as letras ficam em <span>: o leitor de tela lê o nome inteiro
  const soltar = (no) => {
    [...no.childNodes].forEach((f) => {
      if (f === pontoNome) return;
      if (f.nodeType !== 3) return soltar(f);
      if (!f.textContent.trim()) return;
      const letras = [...f.textContent].map((c) => Object.assign(document.createElement("span"), { className: "letra", textContent: c }));
      f.replaceWith(...letras);
    });
  };
  soltar(nome);
  const letras = [...nome.querySelectorAll(".letra")];
  // cada letra sobe numa velocidade; a ordem é fixa para a saída ser sempre a mesma
  const passo = letras.map((_, i) => 0.15 + ((i * 7) % 11) / 11);

  // Trecho real da regra que acha o pagamento da primeira cena:
  // github.com/joaopferreira7/document-flow, reconciliation/rules/PaymentRules.java
  const CODIGO = String.raw`private static void amountMismatch(ReconciliationContext context, RuleSettings settings,
        AbstractRule.Findings found) {
    BigDecimal tolerance = settings.get(Parameter.AMOUNT);
    for (Invoice invoice : context.activeInvoices()) {
        BigDecimal paid = context.paid(invoice.id());
        if (paid.signum() == 0) {
            continue;
        }
        // com juros de parcelamento as duplicatas somam mais que a nota: pagá-las é certo
        BigDecimal billed = invoice.installments().stream().map(Installment::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .max(invoice.totalAmount());
        if (paid.subtract(billed).compareTo(tolerance) > 0) {
            found.add().keys(invoice.id()).about(invoice)
                    .values(Format.money(billed), Format.money(paid));
            continue;
        }
        shortfall(context, settings, invoice, paid).ifPresent(
                part -> found.addMinor(Severity.MEDIUM).keys(invoice.id()).about(invoice)
                        .detail("dueDate", part.dueDate())
                        .values(Format.money(part.due()), Format.money(part.covered())));
    }
    // o valor alocado só é conferido ao vincular; um CSV novo pode reduzir o pagamento depois
    for (Payment payment : context.payments()) {
        BigDecimal allocated = context.linksOfPayment(payment.id()).stream()
                .map(ReconciliationContext.PaymentLink::allocatedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (allocated.subtract(payment.amount()).compareTo(tolerance) > 0) {
            found.add().keys("payment", payment.id()).about(payment)
                    .detail("reference", payment.externalReference())
                    .values(Format.money(payment.amount()), Format.money(allocated));
        }
    }
}

/** Uma parcela vencida, o que ela cobra e quanto dela os pagamentos cobriram. */
private record Coverage(int seq, LocalDate dueDate, BigDecimal due, BigDecimal covered) {
}

/** Os pagamentos cobrem as parcelas na ordem do vencimento. */
private static List<Coverage> coverage(Invoice invoice, BigDecimal paid) {
    List<Coverage> result = new ArrayList<>();
    BigDecimal left = paid;
    List<Installment> ordered = invoice.installments().stream()
            .sorted(Comparator.comparing(Installment::dueDate, Comparator.nullsLast(Comparator.naturalOrder()))
                    .thenComparingInt(Installment::seq))
            .toList();
    for (Installment installment : ordered) {
        BigDecimal covered = left.min(installment.amount());
        left = left.subtract(covered);
        result.add(new Coverage(installment.seq(), installment.dueDate(), installment.amount(), covered));
    }
    return result;
}

private static boolean overdue(ReconciliationContext context, RuleSettings settings, LocalDate dueDate) {
    return dueDate != null
            && dueDate.plusDays(settings.get(Parameter.GRACE_DAYS).longValue()).isBefore(context.today());
}

/** A parcela vencida e paga só em parte; sem parcelas, a nota paga só em parte. */
private static Optional<Coverage> shortfall(ReconciliationContext context, RuleSettings settings,
        Invoice invoice, BigDecimal paid) {
    List<Coverage> parts = invoice.installments().isEmpty()
            ? List.of(new Coverage(0, LocalDate.ofInstant(invoice.issuedAt(), BRAZIL), invoice.totalAmount(),
                    paid.min(invoice.totalAmount())))
            : coverage(invoice, paid);
    return parts.stream()
            .filter(c -> c.covered().signum() > 0 && overdue(context, settings, c.dueDate())
                    && c.due().subtract(c.covered()).compareTo(settings.get(Parameter.AMOUNT)) > 0)
            .findFirst();
}`;
  const raio = document.createElement("div");
  raio.className = "raio";
  raio.setAttribute("aria-hidden", "true");
  const pre = document.createElement("pre");
  pre.textContent = CODIGO;
  const contorno = document.createElement("div");
  contorno.className = "raio-nome";
  contorno.append(...[...nome.childNodes].map((n) => n.cloneNode(true)));
  raio.append(pre, contorno);
  const lente = document.createElement("span");
  lente.className = "lente";
  lente.setAttribute("aria-hidden", "true");
  palco1.append(raio, lente);

  let L = { x: 0, y: 0, r: 0 }; // onde a lente está (coordenadas do palco)
  let alvoLente = null; // onde o ponteiro está; null = voltar ao ponto final
  let quadroLente = 0;
  const casa = () => {
    const p = pontoNome.getBoundingClientRect();
    const b = palco1.getBoundingClientRect();
    const f = parseFloat(getComputedStyle(nome).fontSize);
    return { x: p.left - b.left + f * 0.1125, y: p.bottom - b.top - f * 0.2775, r: f * 0.0775 };
  };
  const pintarLente = () => {
    const c = raio.getBoundingClientRect();
    const b = palco1.getBoundingClientRect();
    raio.style.clipPath = `circle(${L.r}px at ${L.x + b.left - c.left}px ${L.y + b.top - c.top}px)`;
    lente.style.width = lente.style.height = `${2 * L.r}px`;
    lente.style.transform = `translate(${L.x - L.r}px, ${L.y - L.r}px)`;
  };
  const fecharLente = () => {
    cancelAnimationFrame(quadroLente);
    quadroLente = 0;
    alvoLente = null;
    raio.style.clipPath = "circle(0 at 0 0)";
    lente.style.width = lente.style.height = "0";
    lente.style.display = "none";
    raiz.classList.remove("na-lente");
    pedir(); // devolve o ponto final do nome
  };
  const raioLente = () => limitar(innerWidth * 0.12, 80, 170);
  const andarLente = () => {
    const c = casa();
    const a = alvoLente ? { ...alvoLente, r: raioLente() } : c;
    const k = alvoLente ? 0.2 : 0.14;
    for (const e of ["x", "y", "r"]) L[e] = mistura(L[e], a[e], k);
    pintarLente();
    const parou = Math.abs(L.x - a.x) + Math.abs(L.y - a.y) + Math.abs(L.r - a.r) < 0.6;
    if (parou && !alvoLente) return fecharLente();
    quadroLente = parou ? 0 : requestAnimationFrame(andarLente);
  };
  const abrirLente = () => {
    if (!raiz.classList.contains("na-lente")) {
      L = casa();
      lente.style.display = "";
      raiz.classList.add("na-lente");
      pedir(); // o ponto do nome agora é a lente
    }
    quadroLente ||= requestAnimationFrame(andarLente);
  };
  lente.style.display = "none";
  const noTopo = () => scrollY < innerHeight * 0.06;
  palco1.addEventListener("pointermove", (e) => {
    if (!noTopo()) return;
    const b = palco1.getBoundingClientRect();
    alvoLente = { x: e.clientX - b.left, y: e.clientY - b.top };
    abrirLente();
  });
  const soltarLente = () => {
    if (!raiz.classList.contains("na-lente")) return;
    alvoLente = null;
    quadroLente ||= requestAnimationFrame(andarLente);
  };
  palco1.addEventListener("pointerleave", soltarLente);
  palco1.addEventListener("pointercancel", soltarLente);

  // Abertura: a lente varre o nome uma vez e vira o ponto final. Mostra, sem explicar, que dá para mexer.
  document.fonts.ready.then(() => {
    if (!noTopo() || alvoLente) return;
    const b = palco1.getBoundingClientRect();
    L = { x: 0, y: b.height * 0.3, r: 0 };
    lente.style.display = "";
    raiz.classList.add("na-lente");
    const inicio = performance.now();
    const varrer = (agora) => {
      if (alvoLente || !noTopo()) return void (noTopo() ? (quadroLente = requestAnimationFrame(andarLente)) : fecharLente());
      const t = limitar((agora - inicio) / 1500);
      const c = casa();
      const e = suave(t);
      L = { x: mistura(b.width * 0.04, c.x, e), y: mistura(b.height * 0.28, c.y, e * e), r: raioLente() * faixa(t, 0, 0.18) };
      pintarLente();
      quadroLente = requestAnimationFrame(t < 1 ? varrer : andarLente);
    };
    quadroLente = requestAnimationFrame(varrer);
  });

  const subirLetras = () => {
    const p = limitar(scrollY / innerHeight);
    letras.forEach((l, i) => (l.style.transform = p ? `translateY(${(-p * passo[i] * innerHeight * 0.5).toFixed(1)}px)` : ""));
  };

  // ===== Celular e janelas baixas: a marca de cada cena se desenha quando ela entra =====
  const cenas = [...document.querySelectorAll(".cena")];
  const grande = matchMedia("(min-width: 961px) and (min-height: 600px)");
  const entrada = new IntersectionObserver(
    (es) => es.forEach((e) => e.isIntersecting && (e.target.classList.remove("espera"), entrada.unobserve(e.target))),
    { threshold: 0.35 }
  );

  // ===== A viagem (desktop) =====
  const trilhoPalco = document.getElementById("palco-trilho");
  const palco = document.getElementById("palco");
  const trilho = document.getElementById("yank-trilho");
  const menu = document.querySelector(".nav");
  const indice = [...palco.querySelectorAll(".palco-indice a")];
  const lista = document.getElementById("stack");
  const pontoFim = document.querySelector(".contato-titulo .ponto-final");
  const tela = document.createElement("canvas");
  tela.id = "ponto";
  tela.setAttribute("aria-hidden", "true");
  const pincel = tela.getContext("2d");
  const LARANJA = [194, 65, 12];
  const PAPEL = [255, 255, 255];
  const cor = (c, a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;
  const misturaCor = (a, b, t) => a.map((v, i) => mistura(v, b[i], t));
  const N = 64;
  let W = 0;
  let H = 0;

  // Formas = 64 pontos na mesma ordem de ângulo: qualquer uma vira qualquer outra por mistura
  const elipse = (x, y, rx, ry = rx) =>
    Array.from({ length: N }, (_, i) => {
      const a = (i / N) * 2 * Math.PI - Math.PI;
      return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
    });
  const poligono = (cantos) => {
    // anda pelo contorno a partir do canto esquerdo, no mesmo sentido da elipse
    const lados = cantos.map((c, i) => [c, cantos[(i + 1) % cantos.length]]);
    const comp = lados.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
    const total = comp.reduce((s, v) => s + v, 0);
    return Array.from({ length: N }, (_, i) => {
      let d = (i / N) * total;
      let k = 0;
      while (d > comp[k] && k < comp.length - 1) d -= comp[k++];
      const [a, b] = lados[k];
      return [mistura(a[0], b[0], d / comp[k]), mistura(a[1], b[1], d / comp[k])];
    });
  };
  const misturaForma = (a, b, t, arco = 0) => a.map((p, i) => [mistura(p[0], b[i][0], t), mistura(p[1], b[i][1], t) - Math.sin(t * Math.PI) * arco]);
  const desenhar = (forma, c, cheio, traco) => {
    pincel.beginPath();
    forma.forEach(([x, y], i) => (i ? pincel.lineTo(x, y) : pincel.moveTo(x, y)));
    pincel.closePath();
    if (cheio > 0) (pincel.fillStyle = cor(c, cheio)), pincel.fill();
    if (traco > 0) (pincel.strokeStyle = cor(c)), (pincel.lineWidth = traco), (pincel.lineJoin = "round"), pincel.stroke();
  };
  const bola = (x, y, r, c) => desenhar(elipse(x, y, r), c, 1, 0);

  /** Centro e raio do ponto final de um título, na tela. */
  const pontoDe = (el) => {
    const r = el.getBoundingClientRect();
    const f = parseFloat(getComputedStyle(el).fontSize);
    return { x: r.left + f * 0.1125, y: r.bottom - f * 0.2775, r: f * 0.0775 };
  };
  /** Leva um ponto da captura (em pixels da imagem) para a tela, com object-fit: cover e zoom. */
  const naCaptura = (cena) => {
    const q = cena.querySelector(".camera").getBoundingClientRect();
    const w = Number(cena.style.getPropertyValue("--w"));
    const h = Number(cena.style.getPropertyValue("--h"));
    const e = Math.max(q.width / w, q.height / h);
    const x0 = q.left + (q.width - w * e) / 2;
    const y0 = q.top + (q.height - h * e) / 2;
    return { e, p: (x, y) => [x0 + x * e, y0 + y * e] };
  };

  // O que o ponto faz em cada projeto. k: 0 = saindo do nome do projeto, 1 = trabalho feito.
  const trabalhos = {
    documentflow(cena, de, k) {
      const { e, p } = naCaptura(cena);
      const [x, y] = p(1030, 392.5);
      const t = suave(k);
      desenhar(misturaForma(elipse(de.x, de.y, de.r), elipse(x, y, 70 * e, 25 * e), t, 60), LARANJA, 1 - faixa(t, 0.5, 0.95), mistura(0, 5, t));
      return { x, y, r: 60 * e };
    },
    autoleitura(cena, de, k) {
      const { p } = naCaptura(cena);
      const cantos = [[278, 290], [437, 180], [467, 227], [307, 332]].map(([x, y]) => p(x, y));
      const t = suave(k);
      desenhar(misturaForma(elipse(de.x, de.y, de.r), poligono(cantos), t, 40), PAPEL, 1 - faixa(t, 0.4, 0.9), mistura(0, 6, t));
      const [x, y] = p(372, 257);
      return { x, y, r: 90 };
    },
    "feedback-radar"(cena, de, k) {
      const { e, p } = naCaptura(cena);
      // as 43 avaliações do gráfico: 15 positivas, 17 neutras, 11 negativas (medidas em pixels da captura)
      const barras = [[153, 15, [79, 123, 90]], [268.5, 17, [185, 178, 164]], [384, 11, [176, 73, 60]]];
      const [x, y] = p(268, 560);
      let i = 0;
      if (k < 1) {
        const total = 43;
        for (let linha = 0; linha < 17; linha++)
          for (const [bx, n, c] of barras) {
            if (linha >= n) continue;
            const t = suave(faixa(k, (i / total) * 0.6, (i / total) * 0.6 + 0.4));
            i++;
            if (!t) continue;
            const [tx, ty] = p(bx, 661 - (linha + 0.5) * 15.07);
            const px = mistura(de.x, tx, t);
            const py = mistura(de.y, ty, t) - Math.sin(t * Math.PI) * 90;
            const lw = mistura(de.r * 0.9, 92 * e, faixa(t, 0.6, 1));
            const lh = mistura(de.r * 0.9, 15.4 * e, faixa(t, 0.6, 1));
            pincel.fillStyle = cor(misturaCor(PAPEL, c, faixa(t, 0.3, 0.8)));
            pincel.beginPath();
            pincel.roundRect(px - lw / 2, py - lh / 2, lw, lh, (Math.min(lw, lh) / 2) * (1 - faixa(t, 0.85, 1)));
            pincel.fill();
          }
        const resta = 1 - faixa(k, 0, 0.6);
        if (resta > 0) bola(de.x, de.y, de.r * Math.sqrt(resta), PAPEL);
      }
      return { x, y, r: 120 };
    },
    "meu-bolso"(cena, de, k) {
      const { e, p } = naCaptura(cena);
      const [x, y] = p(785, 470);
      // sobe em arco e cai no canto do cartão, girando como moeda
      const t = faixa(k, 0, 1);
      const r = mistura(de.r, 41 * e, suave(t));
      const topo = Math.min(y, de.y) - 130;
      const cy = t < 0.55 ? mistura(de.y, topo, Math.sin((t / 0.55) * (Math.PI / 2))) : mistura(topo, y, ((t - 0.55) / 0.45) ** 2);
      const cx = mistura(de.x, x, suave(faixa(t, 0, 0.85)));
      const giro = Math.max(0.12, Math.abs(Math.cos(t * Math.PI * 3)));
      desenhar(elipse(cx, cy, r * giro, r), LARANJA, 1, 0);
      desenhar(elipse(cx, cy, r * giro * 0.86, r * 0.86), [255, 179, 128], 0, Math.max(1.5, 3 * e));
      if (t > 0.9) {
        pincel.fillStyle = "#fff";
        pincel.font = `600 ${(r * 0.72).toFixed(1)}px "Inter Tight", sans-serif`;
        pincel.textAlign = "center";
        pincel.textBaseline = "middle";
        pincel.fillText("R$", cx, cy + r * 0.04);
      }
      return { x: cx, y: cy, r };
    },
  };

  // A calha: a margem à esquerda do texto, por onde o ponto desce sem cobrir nada
  const calha = () => Math.max(14, trilho.parentElement.getBoundingClientRect().left - 26);
  let ultimaCor = "";
  const vestirMenu = (c) => {
    if (c === ultimaCor) return;
    ultimaCor = c;
    menu.classList.toggle("na-cena", Boolean(c));
    if (c) menu.style.setProperty("--cor-cena", c);
  };
  const recortar = (cena, x, y, r) => {
    const v = r === Infinity ? "none" : `circle(${r.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
    if (cena.style.clipPath !== v) cena.style.clipPath = v;
  };

  // Uma cena inteira = 1 tela de rolagem: 0,02–0,14 o ponto nasce no nome · 0,14–0,42 vai trabalhar ·
  // 0,42–0,78 a captura se aproxima · 0,78–1,04 a marca cresce e abre a cena seguinte.
  const NASCE = 0.02;
  const SAI = 0.14;
  const CHEGA = 0.42;
  const ABRE = 0.78;
  const ABRIU = 1.04;
  let atual = null; // índice da cena na tela; -1 = nenhuma
  const definirAtual = (i) => {
    if (i === atual) return;
    atual = i;
    indice.forEach((a, j) => (j === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    cenas.forEach((c, j) => {
      c.style.pointerEvents = j === i ? "" : "none";
      // Só a cena na tela entra na passagem para a página do projeto: o navegador fotografa quem tem nome
      // sem o recorte (clip-path) da cena, e as capturas fechadas piscariam por cima.
      c.querySelector(".cena-quadro").style.viewTransitionName = j === i ? c.id.replace("cena-", "capa-") : "none";
    });
  };

  function palcoNaTela(s, topo, comMarca) {
    const n = cenas.length;
    const i = limitar(Math.floor(s), 0, n - 1);
    const t = s - i;
    const cena = cenas[i];
    // antes: abertas; depois: fechadas
    cenas.forEach((c, j) => j !== i && j !== i + 1 && recortar(c, 0, 0, j < i ? Infinity : 0));
    const zoom = 1 + suave(faixa(t, CHEGA, CHEGA + 0.22)) * 0.4;
    if (["documentflow", "autoleitura"].some((id) => cena.id.endsWith(id))) cena.style.setProperty("--zoom", zoom.toFixed(3));
    cena.classList.toggle("achou", t >= CHEGA);
    cenas.forEach((c, j) => j !== i && c.classList.toggle("achou", j < i));
    let anel = null;
    if (t < ABRIU - 1 && i > 0) {
      // fim da abertura desta cena, que começou na anterior
      anel = { cena, alvo: trabalho(cenas[i - 1], 1, true), k: faixa(t + 1, ABRE, ABRIU) };
    } else recortar(cena, 0, 0, Infinity);
    const proxima = cenas[i + 1];
    if (proxima) {
      if (t > ABRE) anel = { cena: proxima, alvo: trabalho(cena, 1, true), k: faixa(t, ABRE, ABRIU) };
      else recortar(proxima, 0, 0, 0);
    }
    if (anel) {
      const { x, y, r } = anel.alvo;
      const fim = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 60;
      const R = mistura(r, fim, anel.k ** 1.8);
      recortar(anel.cena, x, y - topo, Math.max(0, R - 14 * faixa(anel.k, 0, 0.15)));
      desenhar(elipse(x, y, R - 7), LARANJA, 0, 14);
    }
    const dono = anel && anel.k > 0.5 ? anel.cena : cena;
    definirAtual(cenas.indexOf(dono));
    if (comMarca && !(t > ABRE && proxima) && t >= NASCE) trabalho(cena, t);
    return dono.style.getPropertyValue("--cor");
  }
  /** Desenha (ou só mede) o ponto trabalhando na cena. */
  function trabalho(cena, t, soMedir = false) {
    const id = cena.id.replace("cena-", "");
    const de = pontoDe(cena.querySelector(".ponto-final"));
    if (soMedir) {
      pincel.save();
      pincel.beginPath();
      pincel.rect(0, 0, 0, 0);
      pincel.clip();
      const m = trabalhos[id](cena, de, 1);
      pincel.restore();
      return m;
    }
    if (t < SAI) {
      const k = faixa(t, NASCE, SAI);
      const c = id === "autoleitura" || id === "feedback-radar" ? PAPEL : LARANJA;
      bola(de.x, de.y, de.r * k * (1 + 0.35 * Math.sin(k * Math.PI)), c);
      return de;
    }
    return trabalhos[id](cena, de, faixa(t, SAI, CHEGA));
  }

  let pedido = 0;
  const pedir = () => (pedido ||= requestAnimationFrame(atualizar));
  function atualizar() {
    pedido = 0;
    subirLetras();
    if (!noTopo() && raiz.classList.contains("na-lente")) fecharLente();
    if (!raiz.classList.contains("viaja")) return;

    pincel.clearRect(0, 0, W, H);
    const t = trilho.getBoundingClientRect();
    const T = trilhoPalco.getBoundingClientRect();
    const MEIO = H * 0.55;
    const fundo = T.bottom - H; // quanto falta para o palco se soltar
    raiz.classList.toggle("ponto-na-lista", false);
    palco.parentElement.classList.toggle("na-tela", T.top <= 1 && fundo >= -1);

    // Menu: veste a cor da cena enquanto ela está embaixo dele
    const alturaMenu = menu.offsetHeight / 2;
    let corMenu = "";
    trilho.style.setProperty("--andou", faixa(MEIO, t.top + 14, t.bottom).toFixed(4));

    if (T.top > H) {
      // 1. do nome ao trilho da Yank, e descendo por ele
      const casa1 = pontoDe(pontoNome);
      if (scrollY < 2) {
        if (!raiz.classList.contains("na-lente")) bola(casa1.x, casa1.y, casa1.r, LARANJA);
      } else {
        const chegada = scrollY + t.top + 14 - MEIO; // rolagem em que o topo do trilho passa pela altura do ponto
        const k = faixa(scrollY, 0, chegada);
        const e = suave(k);
        const y = k < 1 ? mistura(casa1.y + scrollY, MEIO, e) : MEIO;
        const x = k < 1 ? mistura(casa1.x, t.left, e) : mistura(t.left, calha(), suave(faixa(MEIO, t.bottom - 20, t.bottom + 70)));
        bola(x, k < 1 ? limitar(y, -60, H + 60) : MEIO, mistura(casa1.r, 9, suave(faixa(k, 0, 0.8))), LARANJA);
      }
      cenas.forEach((c) => recortar(c, 0, 0, 0));
      definirAtual(-1);
    } else if (T.top > 0) {
      // 2. o ponto entra no palco, cresce e vira o primeiro projeto
      const k = 1 - T.top / H;
      const cx = mistura(calha(), W / 2, suave(faixa(k, 0.1, 0.8)));
      const cy = mistura(MEIO, T.top + mistura(60, H / 2, faixa(k, 0.3, 1)), suave(faixa(k, 0, 0.35)));
      const fim = Math.hypot(W / 2, H / 2) + 80;
      const R = mistura(9, fim, faixa(k, 0.22, 1) ** 2);
      cenas.slice(1).forEach((c) => recortar(c, 0, 0, 0));
      const dentro = Math.max(0, R - 9 - 26 * faixa(k, 0.25, 0.5));
      recortar(cenas[0], cx, cy - T.top, k > 0.22 ? dentro : 0);
      pincel.save();
      if (k > 0.35) {
        pincel.beginPath();
        pincel.rect(0, T.top, W, H);
        pincel.clip();
      }
      if (k > 0.22) {
        const largura = R - dentro;
        desenhar(elipse(cx, cy, R - largura / 2), LARANJA, 0, largura);
      } else bola(cx, cy, 9, LARANJA);
      pincel.restore();
      cenas[0].classList.remove("achou");
      definirAtual(0);
      if (T.top < alturaMenu) corMenu = cenas[0].style.getPropertyValue("--cor");
    } else {
      // 3. o palco preso (e, depois de solto, a última marca sobe com ele)
      const s = -T.top / H;
      const c = palcoNaTela(Math.min(s, cenas.length - 0.1), Math.min(0, fundo), fundo >= 0);
      if (T.bottom > alturaMenu) corMenu = c;
      if (T.bottom < 0) definirAtual(-1);
      if (fundo < 0) {
        // 4. deixa a moeda no Meu Bolso, desce pela calha e sublinha a ferramenta; depois, ponto final
        const chip = lista.querySelector('[aria-pressed="true"]').getBoundingClientRect();
        const fim = pontoDe(pontoFim);
        const moeda = trabalho(cenas.at(-1), 1, true);
        const lado = calha();
        const saiu = scrollY + fundo; // rolagem em que o palco se soltou
        const noChip = Math.min(scrollY + chip.bottom - MEIO, scrollY + lista.getBoundingClientRect().top - H * 0.25);
        const deixaChip = scrollY + lista.getBoundingClientRect().bottom - H * 0.3;
        const noFim = Math.min(scrollY + fim.y - H * 0.5, document.body.scrollHeight - H - 2);
        const barra = (cx) => elipse(cx.left + cx.width / 2, cx.bottom - 2, cx.width / 2, 2);
        if (scrollY < noChip) {
          const u = faixa(scrollY, saiu, noChip);
          const v = suave(faixa(u, 0.8, 1));
          const sai = suave(faixa(u, 0, 0.18));
          const de = elipse(mistura(moeda.x, lado, sai), mistura(moeda.y + scrollY - saiu, MEIO, sai), mistura(moeda.r, 8, sai));
          desenhar(v ? misturaForma(de, barra(chip), v) : de, LARANJA, 1, v * 1.5);
          raiz.classList.add("ponto-na-lista");
        } else if (scrollY < deixaChip) {
          raiz.classList.remove("ponto-na-lista"); // o próprio botão mostra o sublinhado, sem tremer na rolagem
        } else {
          const u = faixa(scrollY, deixaChip, noFim);
          if (u < 1) {
            const v = suave(faixa(u, 0, 0.15));
            const w = suave(faixa(u, 0.78, 1));
            raiz.classList.add("ponto-na-lista");
            let forma = misturaForma(barra(chip), elipse(lado, MEIO, 8), v);
            if (w) forma = misturaForma(elipse(lado, MEIO, 8), elipse(fim.x, fim.y, fim.r), w, 80);
            desenhar(forma, LARANJA, 1, 0);
          } else {
            raiz.classList.add("ponto-na-lista");
            bola(fim.x, fim.y, fim.r, LARANJA);
          }
        }
      }
    }
    vestirMenu(corMenu);
    tela.dataset.cena = T.top <= 0 && fundo >= 0 ? cenas[atual]?.id || "" : "";
  }

  // Clicar no índice ou navegar por Tab leva até a cena, já com o trabalho feito
  const irPara = (i) => scrollTo({ top: scrollY + trilhoPalco.getBoundingClientRect().top + (i + 0.6) * H });
  palco.addEventListener("click", (e) => {
    const a = e.target.closest(".palco-indice a");
    if (!a || !raiz.classList.contains("viaja")) return;
    e.preventDefault();
    irPara(Number(a.dataset.i));
  });
  palco.addEventListener("focusin", (e) => {
    const c = e.target.closest(".cena");
    if (!c || !raiz.classList.contains("viaja") || tela.dataset.cena === c.id || !e.target.matches(":focus-visible")) return;
    irPara(cenas.indexOf(c));
  });

  const medir = () => {
    W = raiz.clientWidth;
    H = innerHeight;
    const d = Math.min(devicePixelRatio || 1, 2);
    tela.width = W * d;
    tela.height = H * d;
    pincel.setTransform(d, 0, 0, d, 0, 0);
    trilhoPalco.style.height = raiz.classList.contains("viaja") ? `${(cenas.length + 0.9) * H}px` : "";
    pedir();
  };
  const montar = () => {
    const viaja = grande.matches;
    raiz.classList.toggle("viaja", viaja);
    if (viaja) {
      entrada.disconnect();
      cenas.forEach((c) => c.classList.remove("espera"));
      document.body.append(tela);
      atual = null;
    } else {
      tela.remove();
      vestirMenu("");
      cenas.forEach((c) => {
        c.style.clipPath = c.style.pointerEvents = "";
        c.classList.remove("achou");
        c.querySelector(".cena-quadro").style.viewTransitionName = c.id.replace("cena-", "capa-");
        if (c.getBoundingClientRect().top > innerHeight) {
          c.classList.add("espera");
          entrada.observe(c);
        }
      });
    }
    medir();
  };
  grande.addEventListener("change", montar);
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", medir);
  document.addEventListener("ferramenta", pedir);
  document.fonts.ready.then(pedir);
  new ResizeObserver(pedir).observe(document.body); // filtros, "Ver todos" e sanfonas mudam a altura da página
  // Ao voltar para a página, a rolagem antiga já foi devolvida quando o palco ganha altura; sem isto o navegador
  // "compensa" o crescimento, aparece mais embaixo e desliza de volta até o lugar.
  // A classe "chegando" (já no HTML, para valer desde o primeiro desenho) evita isso e faz a volta ser direta.
  const soltarRolagem = () => requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.remove("chegando")));
  document.readyState === "complete" ? soltarRolagem() : addEventListener("load", soltarRolagem, { once: true });
  montar();
  // Ao voltar de uma página de projeto, o navegador fotografa a página antes do primeiro quadro:
  // as cenas precisam estar no lugar já aqui, e de novo quando a rolagem antiga é devolvida.
  atualizar();
  addEventListener("pagereveal", atualizar);
})();
