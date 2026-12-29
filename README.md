# Portfólio — João Pedro Ferreira

Portfólio pessoal de **João Pedro Ferreira**, desenvolvedor back-end, estagiário de desenvolvimento Java na Yank Solutions e estudante de Ciência da Computação na UNISAGRADO (Bauru/SP).

Site estático em HTML, CSS e JavaScript puro, sem build, hospedado na **Vercel**: https://joaopferreira.vercel.app

Tema claro, no estilo "manual da Braun" (papel, tinta e um único acento laranja). O plano do redesign está no `BRIEF.md`; o guia para agentes de IA, no `CLAUDE.md`. Esses dois, o `README.md`, `tools/`, `tests/` e `docs/` ficam no repositório, mas **não vão para o site** (`.vercelignore`).

## Estrutura

| Arquivo | O que faz |
|---|---|
| `index.html` | Página única em seis cenas: o nome gigante, experiência, projetos (quatro cenas grandes e a grade), habilidades, formação e contato |
| `style.css` | Todo o CSS (variáveis de cor e fonte no topo) |
| `dados.js` | Fonte de verdade do conteúdo: projetos, formação, idiomas, trajetória e certificados. O comentário no topo explica cada campo |
| `script.js` | Renderiza projetos, ferramentas, formação e certificados, o formulário de contato (FormSubmit, com fallback para mailto) e as animações de entrada |
| `cenas.js` | O ponto laranja que atravessa a página inicial: a lente no nome, a viagem pela rolagem e o trabalho em cada projeto |
| `engrenagem.js` | O "por dentro" do FinTrack (sete etapas e mecanismo 3D), só em `projetos/fintrack.html`; o HTML vem de `tools/extras/fintrack.html` |
| `projetos/<id>.html` | **Gerados** a partir do `dados.js`: uma página por projeto, com metas, Open Graph e JSON-LD próprios. Não edite à mão |
| `projeto.html` + `projeto.js` | Endereço antigo (`projeto.html?id=<id>`): redireciona para `projetos/<id>.html` |
| `menu.js`, `galeria.js` | Menu do celular e lightbox das galerias |
| `404.html`, `robots.txt`, `sitemap.xml` | Página de erro e SEO (o `sitemap.xml` é gerado junto com as páginas de projeto) |
| `fonts/` | Inter Tight e JetBrains Mono (woff2, subconjunto latin, licença OFL), carregadas do próprio site |
| `favicon.svg`, `apple-touch-icon.png` | Ícones do site (próprios, sem depender do GitHub) |
| `img/projetos/<id>/` | Capturas (WebP) e vídeos (MP4) de cada projeto. `demo-previa.mp4` é o clipe curto que toca ao passar o mouse |
| `img/ferramentas/` | Ícones das ferramentas (devicon, licença MIT) copiados para cá |
| `img/certificados/`, `img/og/` | Certificados em WebP (o CPF do certificado da FAT foi coberto) e prévias 1200×630 geradas |
| `cv-joao-pedro-ferreira.pdf`, `og.png` | Currículo do botão "Baixar CV" e prévia de compartilhamento |
| `vercel.json` | URLs limpas, cabeçalhos de segurança (CSP incluída), cache e o redirect do endereço antigo de projeto |
| `tools/`, `tests/` | Ferramentas que rodam na sua máquina e testes automáticos. Não fazem parte do site |

## Como atualizar

- **Projetos:** lista `projectsData` no `dados.js`. `featured: true` coloca o projeto primeiro na grade; o campo `cena` dá a ele uma cena grande. Projetos com `gallery` ou `video` ganham página própria; os outros abrem direto no GitHub. Para projetos novos do GitHub, `node tools/importar-projetos.mjs` (detalhes no `CLAUDE.md`).
- **Imagens e vídeos:** coloque em `img/projetos/<id>/`. Prefira WebP com até 1280 px de largura e MP4 (H.264) com `-movflags +faststart`. Para vídeo com prévia ao passar o mouse, gere um clipe curto (até 1,5 MB, sem áudio) e aponte `video.preview` no `dados.js`.
- **Formação e certificados:** `education`, `languages`, `otherCourses`, `journey` e `certificates` no `dados.js`. Cada certificado usa duas imagens em `img/certificados/`: `<nome>.webp` e `<nome>-thumb.webp`. Não use link de credencial para documentos que mostram CPF ou outros dados pessoais.
- **Ferramentas:** lista `stack` no `script.js`; o ícone é `img/ferramentas/<nome>.svg`.
- **Experiência:** direto no `index.html`, seção `#experiencia`. Para trocar o CV, substitua o PDF mantendo o nome.
- **Formulário:** usa o [FormSubmit](https://formsubmit.co) (`FORM_ENDPOINT` no `script.js`) e um campo-isca (`_honey`) contra robôs. Se o envio falhar, o formulário oferece abrir o app de e-mail.

> Ao mudar qualquer CSS/JS, atualize o `?v=` em `index.html`, `projeto.html` e `404.html`, e a constante `VERSAO` de `tools/gerar-paginas.mjs`; depois rode `node tools/gerar-paginas.mjs`. Os arquivos ficam em cache por 1 hora, e sem trocar o `?v=` quem já visitou continua vendo a versão antiga. Um teste falha se as versões divergirem.

> O `vercel.json` define uma **CSP**: só scripts, estilos e fontes do próprio domínio, e envio do formulário para o FormSubmit. Ao adicionar um recurso externo (outro CDN, outro serviço), libere o domínio na CSP; os testes "CSP real" avisam se algo for bloqueado. Não use `<script>` inline nem `onclick=`.

## Depois de editar o `dados.js`

```bash
python3 tools/gerar-imagens.py   # miniaturas e prévias (precisa de Python + Pillow)
node tools/gerar-paginas.mjs     # páginas de projeto, sitemap e redirect
cd tests && npm install && npx playwright install chromium && npm test
```

## Rodar localmente

```bash
npx serve .
# ou
python -m http.server 8000
```

Localmente os cabeçalhos do `vercel.json` não são aplicados; os testes "CSP real" simulam a CSP para conferir.

## Deploy

1. Em [vercel.com/new](https://vercel.com/new), importe este repositório.
2. Framework Preset: **Other** · Build Command: vazio · Output Directory: `.`
3. Deploy. Cada push na branch `main` gera um novo deploy.
