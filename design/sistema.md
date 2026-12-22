# Sistema visual — Futebol

Jogo de celular, paisagem, vista lateral elevada. Mascote de desenho, não retrato. O tema escuro da GLAMOS não entra aqui.

## Princípio

Cabeça grande, corpo curto, contorno grosso, cor chapada. Tem de ler numa tela de celular no sol, com o personagem a cerca de 96 px de altura. Os dois times são o mesmo mascote. A camisa separa quem é quem.

Arte de perfil olhando para a direita. O jogo espelha para a esquerda. Sombra no chão é elipse do código, nunca pintada no sprite.

## Cor

| Token | Valor | Uso |
|---|---|---|
| `--ceu` | `#7ec8f0` | Faixa de céu |
| `--ceu-fundo` | `#4aa3d8` | Fundo atrás da arquibancada |
| `--grama-clara` | `#3dae4a` | Faixa clara do gramado |
| `--grama-escura` | `#2f8f3c` | Faixa escura do gramado |
| `--linha` | `rgba(255,255,255,0.9)` | Marcações, desenhadas no código |
| `--trave` | `#f7f4ef` | Postes e travessão |
| `--azul` | `#2563eb` | Camisa do atacante da criança |
| `--vermelho` | `#dc2626` | Camisa do atacante do computador |
| `--goleiro-azul` | `#f5c518` | Goleiro do time azul |
| `--goleiro-vermelho` | `#1f2937` | Goleiro do time vermelho |
| `--pele` | `#f1c27d` | Os dois times |
| `--tinta` | `#1a1a1a` | Contorno |
| `--creme` | `#fff7e8` | Botão e placar |

Fonte: Fredoka Bold, arquivo em `fontes/`, licença OFL. Não carrega de CDN.

## Tamanho

- Campo lógico: 960×540.
- Toque mínimo: 64 px. O botão Chute e o controle respeitam isso na tela real.
- Personagem na tela: cerca de 96 px de altura. O quadro de arte é 256×320, com os pés na mesma linha de base.
- Bola: quadro 128×128, desenhada a cerca de 28 px.
- Trave: mais alta que o personagem. A boca do gol, no campo lógico, tem 150 px de altura.

## Telas

Cinco, no guia e no jogo. Palavra só no HTML.

1. Início — emblema e o botão Jogar.
2. Partida — campo, placar, controle, Chute.
3. Gol — a mesma partida, com o confete do código.
4. Fim — placar e Jogar de novo.
5. Em pé — só "Gira o celular".

## Sprites

Fundo magenta chapado na geração. Entrega em PNG com transparência, pés alinhados, sem cenário e sem sombra.

| Arquivo de âncora | Conteúdo |
|---|---|
| `design/ancoras/azul-parado.png` | Atacante azul, perfil direito, pose parada |
| `design/ancoras/vermelho-parado.png` | O mesmo, camisa vermelha |
| `design/ancoras/goleiro-azul-parado.png` | Goleiro, camisa amarela, luvas |
| `design/ancoras/goleiro-vermelho-parado.png` | Goleiro, camisa chumbo, luvas |
| `design/ancoras/bola.png` | Bola sem marca |
| `design/ancoras/trave.png` | Trave de lado, rede vazada |
| `design/ancoras/grama.jpg` | Textura que repete, sem linha |
| `design/ancoras/arquibancada.jpg` | Faixa de céu e arquibancada |
| `design/ancoras/botao.png` | Placa de botão, sem letra |
| `design/ancoras/botao-press.png` | A mesma placa, mais escura |
| `design/ancoras/placar.png` | Moldura, sem número |
| `design/ancoras/controle.png` | Base e mancha do controle, sem letra |
| `design/ancoras/icone.png` | Ícone do site |

Movimento fica em `assets/`, nomes no `design/manifesto.md`, depois dos ciclos.

## Fora da arte

Linhas do campo, sombra, confete, apito, chute, trave e gol. Som pelo Web Audio, no primeiro toque em Jogar.
