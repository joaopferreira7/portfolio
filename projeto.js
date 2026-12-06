// Endereço antigo projeto.html?id=<id>: leva para projetos/<id>.html.
// Fica num arquivo próprio (e não inline no HTML) porque a CSP do site só aceita scripts do próprio domínio.
// Usa dados.js, carregado antes deste arquivo.
(function () {
  const id = new URLSearchParams(location.search).get("id");
  const p = projectsData.find((x) => x.id === id);
  if (p && hasPage(p)) location.replace(projectUrl(p));
})();
