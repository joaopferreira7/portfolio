# CLAUDE.md — Portfólio de João Pedro Ferreira

Guia para agentes (Claude) que trabalham neste repositório. Leia inteiro antes de mudar qualquer coisa.

## O que é

Portfólio pessoal de **João Pedro Ferreira**: estudante de Ciência da Computação na UNISAGRADO (Bauru/SP, formatura prevista 12/2027) e estagiário de desenvolvimento Java na Yank Solutions (time de Sustentação de automações RPA).

- **Site no ar:** https://joaopferreira.vercel.app (deploy automático da Vercel a cada push na `main`)
- **Público-alvo:** recrutadores de vagas de desenvolvimento de software (estágio/júnior). Toda decisão de conteúdo e layout deve servir a quem tem ~30 segundos para decidir se chama o João para conversar.
- **Idioma do site, do código e dos commits:** português do Brasil.

## Stack e princípios

- HTML, CSS e JavaScript puros. **Sem build, sem framework, sem npm no site.** Abrir o `index.html` num servidor estático tem de bastar.
- Um único tema claro, "manual da Braun" (vibe do `BRIEF.md`: sério, preciso, confiável), definido em variáveis no topo do `style.css`: papel `--bg` `#f1f0ec`, `--surface`, tinta `--text` `#1b1b1a`, `--soft` (5,9:1 sobre o fundo) e um **único** acento laranja `--accent` `#c2410c` (4,5:1 sobre `--bg`, 5,2:1 com texto branco por cima; como texto, só sobre `--bg`). Blocos de código em tinta escura (`--ink`). Fontes: Inter Tight (texto e títulos, títulos em peso 600) e JetBrains Mono para rótulos (`.rotulo`), datas, tags e código (hospedadas em `fonts/`, sem Google Fonts).
- **Escala de letras:** 12, 14, 16, 18 e 24 px, mais três títulos fluidos (seção, nome da cena e nome do topo). Nada abaixo de 12 px nem tamanho novo fora da escala (um teste conta os tamanhos).
- Redesign de 29/12/2026; o plano está no `BRIEF.md`. O **ponto laranja** (o ponto final do nome) é o fio condutor: sai do nome, desce pelo trilho da Yank, abre os projetos, sublinha a ferramenta escolhida e volta a ser ponto final em "Vamos conversar.". O nome ocupa a primeira tela. Sem faixa correndo, sem rótulos numerados ("01 / …"), sem glifos/emoji no lugar de ícones.
- **O pico** são as quatro cenas de projeto (`#projetos`), com o destaque dividido entre elas: DocumentFlow (o ponto vira o anel no valor que não bate), AutoLeitura (a moldura do contador), Feedback Radar (43 avaliações que formam o gráfico) e Meu Bolso (a moeda que cai no saldo). Cada uma tem a cor do projeto (campo `cena` do `dados.js`). As marcas são medidas em pixels da captura: **trocou a captura, refaça as medidas** no `script.js` (`cenasExtras`), no `cenas.js` (`trabalhos`) e no `style.css` (`.tampa`, `.saldo`, `.moeda`).
- **Ida e volta entre a cena e a página do projeto:** com o ponto em viagem, só a cena na tela tem `view-transition-name` (o navegador fotografa cada elemento com nome sem o recorte da cena; com as quatro nomeadas, elas aparecem empilhadas). A classe `chegando`, no `<html>` do `index.html`, desliga a rolagem suave e a ancoragem até a página carregar, para a volta cair no ponto exato; quem a tira é o `cenas.js`. Notebook com a barra do navegador aberta (cerca de 641 px de altura) tem ajuste próprio e teste.
- **O FinTrack não é o destaque da página inicial** (pedido do João): nela é um cartão da grade. O "por dentro" (sete etapas, `POST /api/v1/gastos`, código copiado do repositório público) fica em `projetos/fintrack.html`, com o HTML em `tools/extras/fintrack.html`. O rótulo é **Python · Flask**; nunca escreva "Java" ali. Se o código do FinTrack mudar, confira os trechos.
- **A lente do nome** mostra código Java real do DocumentFlow (`PaymentRules.java`, a regra que acha o pagamento da primeira cena). É enfeite (`aria-hidden`); não troque por código inventado.
- **O mecanismo** do FinTrack é um relógio em 7 camadas feito no Blender (`tools/mecanismo.py`), em quadros WebP num `<canvas>` criado pelo `engrenagem.js`: a rolagem escolhe o quadro, a esfera laranja é a requisição. É decorativo (`aria-hidden`), só baixa perto da cena e não existe com movimento reduzido. Nada de three.js.
- Movimento sempre em resposta à rolagem ou ao ponteiro. Não há animação contínua (um teste garante); se algum dia houver, ela precisa de um botão de pausa. A viagem do ponto só existe em telas de 961×600 ou mais (classe `.viaja` no `<html>`, posta pelo `cenas.js`). No celular as cenas ficam empilhadas e a marca se desenha ao entrar; com `prefers-reduced-motion`, tudo já aparece pronto. O `.reveal` (texto da Yank e contadores) é posto pelo `script.js`, nunca no HTML. Alvos clicáveis não se deslocam no hover.
- As skills Sites Incríveis e Site de Produto têm licença que proíbe publicar os arquivos delas em repositório público: o motor delas **não** entra neste repositório. Tudo é escrito no `script.js`/`style.css` do próprio site.
- Conteúdo é **dado**, não HTML: projetos, formação e certificados ficam em `dados.js` e são renderizados por `script.js` / `projeto.html`.

## Estrutura

| Arquivo | Papel |
|---|---|
| `index.html` | Página única em seis cenas, nesta ordem: Início (`#inicio`, nome gigante e ficha técnica), Experiência (`#experiencia`: a Yank em destaque e as outras em lista curta), Projetos (`#projetos`: as quatro cenas, montadas pelo `script.js` dentro de `#palco`, e a grade com filtro por `area`), Habilidades (`#habilidades`: tocar numa ferramenta mostra onde foi usada), Formação (`#formacao`, com a trajetória recolhida e os certificados em `#certificados`, 4 à vista + "Ver todos") e Contato. Menu com 5 itens. Alvos de toque com pelo menos 40 px. O menu recolhe abaixo de 961 px |
| `cenas.js` | Só na página inicial, depois do `script.js`: a lente do nome e a viagem do ponto (um `<canvas>` fixo, `#ponto`) |
| `engrenagem.js` | Só em `projetos/fintrack.html`: a requisição pelas 7 etapas e o mecanismo |
| `BRIEF.md` | O plano do redesign de 12/2026 (entrevista, cenas, pico, paleta). Referência para mudanças de design. **Não vai para o site** (`.vercelignore`) |
| `.vercelignore` | O que fica fora do deploy: `BRIEF.md`, `CLAUDE.md`, `README.md`, `tools/`, `tests/`, `docs/` (antes eram públicos: dava para ler este guia em `/CLAUDE.md`). Arquivo interno novo na raiz entra aqui |
| `projetos/<id>.html` | **Gerados** por `tools/gerar-paginas.mjs` a partir do `dados.js`: página de cada projeto com título, descrição, canonical e Open Graph próprios (vídeo, problema/o que fiz/resultado, "como foi feito", galeria). Nunca edite à mão |
| `projeto.html` + `projeto.js` | Endereço antigo (`projeto.html?id=<id>`): o `projeto.js` redireciona para `projetos/<id>.html` (no ar, o `vercel.json` faz um 308 antes). Mostra "Projeto não encontrado" se o id não existir. O script é um arquivo, não inline, por causa da CSP |
| `menu.js` | Menu recolhível do celular (botão "Menu" abaixo de 641 px). Carregado em todas as páginas |
| `galeria.js` | Lightbox das galerias das páginas de projeto (miniatura → imagem grande em `data-src`) |
| `404.html` | Página de erro (a Vercel serve sozinha). Usa caminhos absolutos (`/style.css`) |
| `robots.txt`, `sitemap.xml` | SEO. O `sitemap.xml` é **gerado** junto com as páginas de projeto |
| `tools/` | Ferramentas que rodam na sua máquina, nunca no site: `importar-projetos.mjs` (traz projetos novos do GitHub), `gerar-paginas.mjs` (Node), `gerar-imagens.py` (Python + Pillow) e `mecanismo.py` (Blender). `tools/extras/<id>.html` é um trecho próprio que o gerador põe na página daquele projeto |
| `tests/` | Testes automáticos (Playwright + axe-core). Não fazem parte do site |
| `img/og/<id>.jpg` | **Gerados**: prévias 1200×630 de cada projeto com capa |
| `dados.js` | **Fonte de verdade do conteúdo**: `projectsData`, `education`, `languages`, `otherCourses`, `journey`, `certificates`. Comentário no topo explica cada campo |
| `script.js` | Renderiza a grade de projetos, as cenas dos projetos (`cenasExtras`), as ferramentas e suas provas de uso (`stack`: as etiquetas do `dados.js` dizem em que projetos aparecem; ícones do devicon copiados para `img/ferramentas/`, sem CDN), formação, trajetória, certificados (filtros + lightbox), formulário de contato e as entradas ao rolar |
| `style.css` | Todo o CSS. Seções no fim: página de projeto, formação, certificados |
| `img/projetos/<id>/` | Capturas em WebP e vídeos MP4 de cada projeto. Vídeo pesado ganha `demo-previa.mp4` (até 1,5 MB, sem áudio; campo `video.preview` do `dados.js`), que é o que toca ao passar o mouse no cartão. Um teste confere o tamanho. Ao trocar uma captura, dê um nome novo ao arquivo: o navegador guarda `/img/` por até 8 dias e quem já visitou o site continuaria vendo a antiga |
| `img/mecanismo/` | **Gerados**: quadros do mecanismo do FinTrack (`desktop/` 97, `celular/` 49; múltiplos de 16 são as paradas das etapas). Teto de 4 MB e 1,5 MB, com teste. Ao refazer, troque o nome da pasta (cache de `/img/`) |
| `img/ferramentas/` | Ícones SVG das ferramentas (devicon, licença MIT em `LICENSE-devicon.txt`; o `banco-de-dados.svg`, do SQL Server, é desenho próprio), um por item do `stack` |
| `fonts/` | Inter Tight e JetBrains Mono em woff2 variável, subconjunto `latin` (cobre o português), com a licença OFL ao lado. O `@font-face` fica no topo do `style.css`; o `preload` da Inter Tight está no `<head>` de todas as páginas (e no gerador). Cache de 1 ano (`immutable`): ao trocar um arquivo, mude o nome |
| `favicon.svg`, `apple-touch-icon.png` | Ícones do site. Próprios: nada de ícone vindo do GitHub |
| `img/certificados/` | `<nome>.webp` (ampliado) + `<nome>-thumb.webp` (miniatura) |
| `cv-joao-pedro-ferreira.pdf` | Currículo do botão "Baixar CV". Trocar mantendo o nome |
| `og.png` | Prévia de compartilhamento 1200×630, só tipografia na paleta clara |
| `vercel.json` | `cleanUrls`, cabeçalhos de segurança (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` e uma **CSP** restrita, que não vale para o PDF do CV), cache de 1 h para CSS/JS, de 1 dia para `/img/` e redirect 308 de `/projeto?id=X` para `/projetos/X`. A lista de ids desse redirect é **reescrita** por `tools/gerar-paginas.mjs` (só ids com página; os outros caem no "Projeto não encontrado" do `projeto.html`) |

## Regras que não podem ser quebradas

1. **Nada de inventar fatos.** Todo texto sobre o João (cargo, datas, horas, prêmios, o que ele fez) tem de vir do currículo (`cv-joao-pedro-ferreira.pdf`), do LinkedIn dele ou do que ele disse. Se não sabe qual foi a parte dele num projeto em equipe, escreva do ponto de vista da equipe ("Em equipe de 5…") e avise-o. Nunca transforme trabalho da equipe em "eu fiz".
2. **Privacidade.** Nunca publique CPF, RG, RA, telefone ou endereço. O certificado da FAT teve CPF e RA cobertos; ele **não** tem `credential` (o link original expõe o CPF). Ao adicionar certificado novo, abra a imagem e confira antes de publicar.
3. **Projetos em equipe com o Heitor Lupino** (ChronoMundi, Jornada do Bem, Reciclei!, Protocolo Ômega): João autorizou usar as capturas e vídeos do portfólio do Heitor (github.com/heitorlupino/heitorlupino.github.io). O link da Play Store da Jornada do Bem (`br.edu.unisagrado.jornadadobem`) está **quebrado** — não recoloque sem verificar.
4. **Cache:** ao mudar qualquer CSS/JS local, troque o `?v=` em **todas** as páginas (`index.html`, `projeto.html`, `404.html`; o `projeto.html` tem 4 arquivos com `?v=`) e a constante `VERSAO` em `tools/gerar-paginas.mjs`, depois regenere. Um teste falha se as versões divergirem. Sem isso, visitantes veem a versão antiga por até 1 h.
5. **CSP:** o `vercel.json` só aceita script do próprio domínio, estilo e fontes do próprio domínio, e `fetch` para o próprio domínio + FormSubmit. Não use `<script>` inline nem `onclick=`; recurso de outro domínio (CDN, imagem externa) precisa ser liberado na CSP **ou** copiado para o repositório. Os testes "CSP real" servem o site com a CSP e falham em qualquer violação.
6. **Não declare trabalho concluído sem validação executada** (ver abaixo). O João pediu isso explicitamente.
7. Mudanças pequenas e focadas. Não reescreva o layout nem troque a stack sem pedido.

## Como adicionar conteúdo

### Projeto novo, automático

1. No repositório do projeto (GitHub), adicione o tópico `portfolio` e uma descrição de pelo menos 50 caracteres.
2. Imagens: crie a pasta `.portfolio/` no repositório com as capturas (`01-....png`; a primeira em ordem alfabética vira a capa; um `.mp4` vira o vídeo). Sem a pasta, o site informado no repositório é fotografado. Opcional: `.portfolio/projeto.json` com `name`, `kind`, `area` (`web`, `ia`, `mobile` ou `jogos`; sem ele o projeto só aparece em "Outros projetos"), `desc`, `tags`, `featured`, `problem`, `did`, `result`, `highlights`.
3. Aqui, rode `node tools/importar-projetos.mjs`. Ele escreve a entrada no bloco `// <importados>` do `dados.js`, converte as imagens, troca a versão de cache e roda os geradores. Não faz commit.
4. **Antes de publicar**, abra cada imagem (regra 2, privacidade), confira os textos (regra 1) e rode os testes. Repositório privado entra sem link de código.

Para refazer um projeto importado, apague a entrada dele no `dados.js` e a pasta em `img/projetos/`, e rode de novo.

Jogos sem site precisam das capturas na pasta `.portfolio/`. Nunca publique foto de dataset com licença só acadêmica (ex.: UFPR-AMR, do AutoLeitura).

### À mão

- **Projeto:** novo objeto em `projectsData` (`dados.js`). `featured: true` → vem primeiro na grade da página inicial; com `cena`, ganha uma cena grande e sai da abertura da grade ("Outros projetos"), mas continua no filtro da área. O cartão mostra o `resumo` inteiro (até 320 caracteres, um teste confere; sem ele, a `desc`) e o `selo` ("em andamento", "código privado", "demo"), que aparece também no celular. Projetos com `area: "jogos"` só aparecem na aba Jogos, nunca na abertura; problema → o que fiz → resultado ficam na página do projeto. Com `gallery` ou `video` ganha página própria; sem eles o card abre o GitHub (`repo`).
- **Depois de mexer em `dados.js` ou em imagens de projeto, rode os geradores** e commite o que eles produzirem:
  ```bash
  python3 tools/gerar-imagens.py   # miniaturas -thumb.webp e prévias img/og/<id>.jpg
  node tools/gerar-paginas.mjs     # projetos/<id>.html, sitemap.xml e ids do redirect no vercel.json
  ```
- **Certificado:** item em `certificates` (data em `MM/AAAA`, ou `MM/AAAA — MM/AAAA`) + duas imagens em `img/certificados/`. Os números do bloco de estatísticas (quantidade, horas, instituições) são calculados sozinhos.
- **Trajetória:** `journey` (um item por ano; `future: true` para o que ainda vai acontecer).
- **Experiência:** direto no `index.html`, seção `#experiencia` (timeline `.tl-item`).

### Pipeline de mídia

```bash
# Imagens → WebP, no máximo 1280 px de largura
python3 -c "from PIL import Image; im=Image.open('in.png').convert('RGB'); im.thumbnail((1280,1280)); im.save('out.webp','WEBP',quality=78,method=6)"
# Vídeo → MP4 H.264 leve, com faststart
ffmpeg -i in.mp4 -vf "scale=960:-2,fps=24" -c:v libx264 -preset slow -crf 31 -an -movflags +faststart out.mp4
```

Mecanismo do FinTrack (Blender 5.x, cerca de 10 min numa RTX 3060; `QUADROS` é uma pasta temporária):

```bash
blender -b --factory-startup -P tools/mecanismo.py -- QUADROS --largura 800
for n in $(seq -f %03g 0 96); do   # desktop: todos os quadros
  ffmpeg -nostdin -v error -y -i QUADROS/$n.png -vf crop=580:1200:110:0 -c:v libwebp -quality 72 img/mecanismo/desktop/$n.webp
done
for n in $(seq -f %03g 0 2 96); do # celular: só os pares, com o mesmo número no nome
  ffmpeg -nostdin -v error -y -i QUADROS/$n.png -vf crop=580:1200:110:0,scale=340:704 -c:v libwebp -quality 72 img/mecanismo/celular/$n.webp
done
```

Mantenha cada arquivo abaixo de 10 MB (limite prático do upload pelo navegador) e o repositório enxuto.

## Validação (obrigatória antes de dizer "pronto")

```bash
python3 -m http.server 8765   # na raiz do repositório
```

Esse servidor serve para olhar o site. A validação em si é automática:

```bash
python3 tools/gerar-imagens.py --check   # nada faltando
node tools/gerar-paginas.mjs --check     # páginas geradas em dia com dados.js
cd tests && npm install && npx playwright install chromium && npm test
```

No ambiente do Claude o Playwright já vem instalado: use `npm i --no-save --no-package-lock axe-core@4.10.2`, apague `tests/node_modules/playwright*` se o npm tiver instalado e rode `node --test`.

O que a suíte (`tests/site.test.mjs`) cobre: página inicial em desktop e celular sem erro de JS, sem 404 local, sem imagem quebrada e sem rolagem horizontal; filtros e lightbox de certificados; formulário (sucesso e falha, com a rede interceptada, **sem enviar mensagem real**); menu do celular; miniaturas e prévias; metas de cada página de projeto sem JavaScript; galeria; redirecionamento do endereço antigo; 404, robots, sitemap e JSON-LD; versão de cache igual em todas as páginas; axe-core sem violações `serious`/`critical` no início, numa página de projeto e na 404.

Ao criar comportamento novo, escreva o teste antes (ele precisa falhar primeiro). Depois do deploy, confira no domínio da Vercel o que o teste local não alcança: redirects do `vercel.json`, `cleanUrls` e a 404.

Os testes bloqueiam qualquer pedido para fora do servidor local. Fontes, ícones e favicon são do próprio site; erros de rede para FormSubmit ou GitHub dentro do sandbox do Claude são do ambiente, não do site.

## Deploy

- Push na `main` → Vercel publica em ~30 s. Não há staging.
- O sandbox do Claude **não tem credencial de push** para este repositório. Caminhos que funcionaram: upload pelo GitHub web no Chrome do João (logado), uma pasta por commit, código por último; ou o João adiciona o repositório às fontes da sessão.
- Formulário de contato: FormSubmit já **ativado** para `jpf190617@gmail.com` (alias aleatório disponível no e-mail de ativação).

## Comunicação com o João

- Feedback honesto e direto, sem bajulação.
- Entregue os arquivos alterados, não o projeto inteiro zipado.
- Retome exatamente de onde parou.
