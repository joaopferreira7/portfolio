// Lightbox da galeria das páginas de projeto: a miniatura abre a imagem grande (data-src).
// Botões, setas do teclado e arrasto passam de imagem; Esc, o botão Fechar ou um clique fora fecham.
function iniciarGaleria() {
  const caixa = document.getElementById("lightbox");
  const imagem = document.getElementById("lightbox-img");
  const contador = document.getElementById("lightbox-count");
  const botoes = [...document.querySelectorAll(".gallery button[data-src]")];
  if (!caixa || !imagem || !botoes.length) return;
  let atual = 0;
  const mostrar = (i) => {
    atual = (i + botoes.length) % botoes.length;
    imagem.src = botoes[atual].dataset.src;
    imagem.alt = botoes[atual].querySelector("img")?.alt || "";
    contador.textContent = `${atual + 1} de ${botoes.length}`;
  };
  botoes.forEach((botao, i) =>
    botao.addEventListener("click", () => {
      mostrar(i);
      caixa.showModal();
    })
  );
  document.getElementById("lightbox-prev").addEventListener("click", () => mostrar(atual - 1));
  document.getElementById("lightbox-next").addEventListener("click", () => mostrar(atual + 1));
  document.getElementById("lightbox-close").addEventListener("click", () => caixa.close());
  caixa.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") mostrar(atual - 1);
    if (e.key === "ArrowRight") mostrar(atual + 1);
  });
  let inicioX = null;
  let arrastou = false;
  imagem.draggable = false;
  imagem.addEventListener("pointerdown", (e) => {
    inicioX = e.clientX;
    arrastou = false;
  });
  imagem.addEventListener("pointerup", (e) => {
    const d = inicioX === null ? 0 : e.clientX - inicioX;
    inicioX = null;
    if (Math.abs(d) < 40) return;
    arrastou = true;
    mostrar(atual + (d < 0 ? 1 : -1));
  });
  caixa.addEventListener("click", (e) => {
    if (!arrastou && (e.target === caixa || e.target === imagem)) caixa.close();
    arrastou = false;
  });
}
iniciarGaleria();
