# Mecanismo do FinTrack em 3D

Aprovado pelo João em 23/12/2026, a partir da simulação da etapa 5.

**Por quê:** a cena `#fintrack` é o pico do site, mas era a mais vazia (círculos, um bloco de código e muito espaço em branco; no celular, meia tela). O mecanismo mostra a arquitetura em camadas sem depender da leitura do código.

**O que se vê:** um relógio desmontado em sete camadas, nas cores do site. A esfera laranja é a requisição. A camada da etapa ativa se abre e a peça dela fica laranja: mostrador, anéis de fechadura, roda de escape, gabarito, engrenagens, gavetas e discos.

## Caminhos considerados
- **A. 3D na cena do FinTrack (escolhido).** Reforça o pico; é o mais trabalhoso.
- B. 3D no topo: compete com nome e cargo e desfaz uma decisão do redesign.
- C. Sem 3D: mais leve, mas não usa o Blender, que foi o pedido.

## Regras
- Quadros WebP pré-renderizados (`tools/mecanismo.py`), servidos pelo próprio site. Sem three.js, sem CDN.
- 97 quadros no desktop e 49 no celular, até 4 MB e 1,5 MB. Só carregam perto da cena, começando pelos 7 quadros de repouso.
- A rolagem é a única coisa que move o mecanismo, nos dois sentidos. Nada em loop.
- Decorativo para leitor de tela (`aria-hidden`); o texto e o código das etapas continuam em HTML.
- Sem JavaScript ou com movimento reduzido, a cena continua sendo a sanfona das 7 etapas e nenhum quadro é baixado. Com economia de dados, só os 7 quadros de repouso.
- Rótulo da cena: Python · Flask. Nunca "Java".

**Fora deste trabalho:** DocumentFlow em destaque, capas, ferramentas em uma cor e Formação.
