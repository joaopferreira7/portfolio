# BRIEF — portfólio de João Pedro Ferreira (o ponto que atravessa o site)

Redesign de 29/12/2026. O plano anterior ("Sites Incríveis", 01/12/2026) está no fim: a entrevista, a paleta e a requisição do FinTrack continuam valendo; a jornada foi substituída por esta.

## O que o João pediu e escolheu

- Nome gigante ocupando a primeira tela, gráficos interativos, transições de cinema, projetos como experiências visuais, elementos que se transformam com a rolagem, projetos e informações reais.
- **Fio condutor:** o ponto laranja (o ponto final do nome).
- **O FinTrack não é o maior destaque:** vai inteiro para a página dele.
- **Pico:** o ponto trabalha em cada projeto; o destaque fica dividido entre quatro.
- **Visual:** papel, tinta e laranja, e a tela muda para a cor do projeto.
- **Destaques:** DocumentFlow, AutoLeitura, Feedback Radar e Meu Bolso.
- **Imagens:** só as reais, custo zero. Nenhuma imagem gerada.

## Jornada, com o teste "sem ler"

| Cena | O que se vê | Tampando o texto, a pessoa entende |
|---|---|---|
| 1. Nome | O nome enche a tela; uma lente varre as letras, mostra código Java e vira o ponto final | "Essa pessoa é feita de código" |
| 2. Yank | O ponto desce por um trilho ao lado do trabalho com robôs em produção | "Isso está rodando e alguém acompanha" |
| 3. DocumentFlow | A tela fica azul; o ponto circula R$ 1.500,00 ao lado de R$ 1.000,00 | "O programa achou o valor errado" |
| 4. AutoLeitura | A foto está cinza; o ponto vira moldura no contador, a cor volta e sai a leitura | "Ele lê o número da foto" |
| 5. Feedback Radar | O ponto se divide em 43 e forma as barras do gráfico | "Muitas opiniões viram um resumo" |
| 6. Meu Bolso | O ponto vira moeda e cai no saldo, que se levanta | "É sobre dinheiro que sobra" |
| 7. Habilidades | O ponto sublinha a ferramenta; ao lado, os projetos em que foi usada | "Cada ferramenta tem uma prova" |
| 8. Contato | O ponto termina a frase "Vamos conversar." | "Acabou; é aqui que eu falo com ele" |

Entre os projetos, a marca de um (anel, moldura, gráfico) cresce e abre a cena do seguinte. No celular não há viagem: cada cena tem a sua composição e a marca se desenha ao entrar.

## Só dados reais

Valores, números e legendas das cenas vêm do `dados.js` e das próprias capturas (dados inventados ou fictícios têm legenda dizendo isso). O código da lente é de `document-flow`, `reconciliation/rules/PaymentRules.java` (repositório público).

---

# Plano anterior — portfólio de João Pedro Ferreira (redesign "Sites Incríveis")

Entrevista feita em 01/12/2026. Respostas anotadas como o João respondeu.

## As 7 respostas

1. **O que é e pra quem:** portfólio de estudante de Ciência da Computação (UNISAGRADO, formatura 12/2027) e estagiário de desenvolvimento Java na Yank Solutions. Público: recrutadores de vagas de estágio/júnior, com ~30 segundos. **Foco: back-end Java.**
2. **Vibe:** sério, preciso, confiável. Referências de fora: **relógio suíço** e **manual da Braun**.
3. **Caminho:** quem é (uma linha + Yank) → experiência na Yank → projetos back-end em destaque → outros projetos (IA, mobile, jogos) compactos → formação e certificados → contato e CV.
4. **O que acreditar no final** (frase ajustada, porque nenhum projeto do portfólio é em Java): **"Ele constrói back-end sólido e já trabalha com Java em produção."** A Yank prova o Java; o FinTrack prova o back-end sólido.
5. **Energia e pico:** página calma; **o pico é o FinTrack aberto por dentro.**
6. **Movimento-assinatura:** **a engrenagem da requisição** — a rolagem empurra uma requisição real pelas camadas do FinTrack.
7. **Materiais:** capturas e vídeos dos 12 projetos, CV, 10 certificados, código do FinTrack (repositório público). Sem números da Yank (não há números reais), sem foto.

## A requisição real (lida do repositório FinTrack)

`POST /api/v1/gastos/` (prefixo registrado em `app/__init__.py`, rota em `app/api/v1/gastos.py`), nesta ordem:

| # | Estação | De onde vem |
|---|---|---|
| 1 | Requisição chega com `{ descricao, valor, data?, categoria_id }` | docstring de `criar` |
| 2 | `@jwt_required()` — quem é o usuário | flask_jwt_extended |
| 3 | `@limiter.limit("60 per minute")` — limite de uso | `app/extensions.py` |
| 4 | `@validate_body(GastoCreateSchema())` — validação Marshmallow | `app/api/deps.py`, `app/schemas/gasto.py` |
| 5 | `GastoService.criar(user_id, dados)` — regra de negócio | `app/services/gasto_service.py` |
| 6 | `GastoRepository` — acesso ao banco, isolado por usuário | `app/repositories/gasto.py` |
| 7 | `201 Created` + JSON | `jsonify(...), 201` |

Rótulo honesto em toda a cena: **Python · Flask**. Nada de "Java" nessa cena. Banco: PostgreSQL em produção, SQLite em desenvolvimento e testes (`app/extensions.py`). O isolamento por usuário está no `BaseRepository.get_by_id` (`filter_by(id=id, usuario_id=usuario_id)`); no cadastro, o serviço confere a categoria por ele.

## Jornada em cenas

| Cena | O que VÊ | O que SENTE | O que PASSA A ACREDITAR | Energia | Família de efeito |
|---|---|---|---|---|---|
| 1. Abertura | Nome, "Desenvolvedor back-end", "Estagiário Java na Yank Solutions · Ciência da Computação na UNISAGRADO", 2 botões (Ver projetos, Baixar CV). Tipografia, sem escultura | Calma, seriedade | "É um dev back-end de verdade" | Baixa | Entrada única, sem movimento contínuo |
| 2. Yank | O estágio: Sustentação de automações RPA em Java, robôs em produção (texto atual, sem números) | Confiança | "Já mexe com Java em produção" | Média | Texto se revela linha a linha |
| 3. **PICO — FinTrack aberto** | Cena fixa (~4 telas de rolagem): a requisição atravessa as 7 estações; cada uma acende e mostra o trecho real de código | Precisão, "olha o mecanismo" | "Ele sabe organizar um back-end em camadas" | **Alta** | **Engrenagem da requisição** (cena presa + progresso pela rolagem) |
| 4. Outros projetos | Grade compacta com filtro por área (12 projetos) | Amplitude | "Também faz IA, mobile e jogos" | Média-baixa | Nenhum efeito de rolagem; hover discreto |
| 5. Formação e certificados | Uma faixa: UNISAGRADO, idiomas, certificados (4 à vista + "Ver todos") | Calma | "Estuda de forma consistente" | Baixa | Contadores dos certificados |
| 6. Contato | UMA chamada: "Vamos conversar", e-mail, LinkedIn, CV | Resolução | "Vale chamar pra conversa" | Média | Fechamento estático |

**Pico:** cena 3. **Movimento-assinatura:** a engrenagem da requisição, feita em código próprio na página.

## O que sai ou encolhe

- Escultura 3D do topo e a faixa "Ferramentas do meu dia a dia" (marquee) → saem.
- Seção "Sobre / Além do código" → sai (o conteúdo não serve à frase da resposta 4).
- Stack (hoje 4,4 telas no celular) → vira uma linha de ícones dentro da cena 2 ou 4, sem filtro.
- Kickers numerados "01 / …" → saem (a ordem não significa nada).
- Experiência: a timeline continua, mas o estágio na Yank ganha a cena 2 sozinho; o resto vira lista curta.

## Paleta e tipografia (precisa do OK do João)

Inspirada no manual da Braun: fundo claro de papel, tinta quase preta, **um** acento laranja usado só no pico e no botão principal.

| Papel | Cor |
|---|---|
| Fundo | `#f1f0ec` |
| Superfície | `#e7e5df` |
| Tinta | `#1b1b1a` |
| Tinta suave | `#5c5b57` |
| Acento | `#c2410c` (laranja Braun; 4,5:1 sobre o fundo e 5,2:1 com texto branco. O `#d9480f` do primeiro plano não passava no contraste) |

Tipografia: **Inter Tight** (títulos, peso 600) + **JetBrains Mono** (código, rótulos, datas). Escala: 15 / 18 / 24 / 36 / 56 / 88.

Isso troca o tema escuro e o verde-limão descritos no `CLAUDE.md`, que precisa ser atualizado junto.

## Decisões técnicas

- **Motor da skill não entra no site.** A licença do Sites Incríveis proíbe publicar a skill (inclusive os arquivos do motor) em repositório público, e o repositório do portfólio é público. A cena presa e a engrenagem são escritas no próprio `script.js`/`style.css`, como já é a regra do site.
- Sem build, sem framework (regra do `CLAUDE.md`).
- Movimento-reduzido: a cena do pico vira um diagrama estático das 7 estações, legível sem rolar.
- Verificação: suíte Playwright do repositório + screenshots rolando em desktop, celular e movimento-reduzido.

## Trava anti-repetição

`construcoes.md` da skill está vazio: nenhum build anterior, então a trava passa.
