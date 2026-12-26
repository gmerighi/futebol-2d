# Futebol

Meu filho pediu um jogo de futebol. Este é o código: JavaScript puro e canvas, sem biblioteca no jogo e sem etapa de build, criado com IA.

- Jogar: https://futebol.glamos.online/jogar/
- Site: https://futebol.glamos.online

## Rodar

Precisa só do Python 3.

```bash
git clone https://github.com/gmerighi/futebol-2d.git
cd futebol-2d
python3 -m http.server 8766
```

Abra http://127.0.0.1:8766 para o jogo e http://127.0.0.1:8766/landing/ para o site.

## Controles

| Ação | Celular | Teclado |
|---|---|---|
| Correr | Arrastar o dedo na metade esquerda | Setas ou WASD |
| Chutar ou pular (goleiro) | Botão grande; segurar dá mais força | Espaço |
| Passar | Passe | X |
| Driblar, com a bola | Drible | C |
| Dar rasteira, sem a bola | O mesmo botão | C |
| Trocar entre visão de lado e de cima | Botão no alto, à direita | V |

## Onde fica cada coisa

| Arquivo | O que tem |
|---|---|
| `jogo.js` | Regras, física, computador, câmera e desenho |
| `controles.js` | Toque e teclado |
| `som.js` | Efeitos, torcida e música, gerados no navegador |
| `index.html`, `estilo.css` | Telas, botões e cores |
| `design/` | Imagens e guia visual |
| `landing/` | O site; `gerar.py` tira as imagens dele do próprio jogo |

Em `jogo.js`, bons lugares para começar a mexer: `NIVEL` (goleiros), `MARCA` (marcação), `DRIBLE`, `RASTEIRA`, `FALTA`, `DEFESA` (super defesa), `INVASAO`, `COPAS` (competições e times), `CAMPOS` (o chão de cada campo), `LAVA` e `ONDA`.
O campo (estádio, rua, gelo, vulcão ou mar) e o tema de Natal se escolhem na tela inicial. Para forçar pelo endereço: `?campo=gelo`, `?natal=1` ou `?natal=0`. A competição é sempre no estádio.

## Colaborar

- **Ideia ou erro:** abra uma [issue](https://github.com/gmerighi/futebol-2d/issues).
- **Código:** faça um fork, crie um branch e abra um pull request para `main`.

## Licença

- **Código:** [MIT](LICENSE).
- **Imagens, personagens, nomes e falas:** direitos reservados. Veja [LICENCA-ARTES.md](LICENCA-ARTES.md).
- **De terceiros:** a fonte Fredoka usa a licença [OFL](fontes/OFL.txt), e o GSAP, no site, tem [licença própria](https://gsap.com/standard-license).

O código enviado por pull request entra sob a mesma licença MIT.
