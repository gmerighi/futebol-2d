// Futebol 2D: laço, física, IA e desenho. O campo é maior que a tela e a câmera acompanha a bola.
(function () {
  "use strict";
  // página antiga guardada no aparelho com este arquivo novo: busca a página nova uma vez e recomeça
  if (!document.getElementById("sala") || !document.getElementById("fases") || typeof Bichos === "undefined") {
    let ja = true;
    try { ja = sessionStorage.getItem("futebol-pagina-bolinha"); sessionStorage.setItem("futebol-pagina-bolinha", "1"); } catch (e) { /* sem memória, não insiste */ }
    if (!ja) fetch(location.href, { cache: "reload" }).finally(() => location.reload());
    return;
  }

  // tamanho do mundo: L e ALT mudam com o campo (medirCampo); A é a altura que aparece na tela
  const A = 670;
  let L = 2260, ALT = A;
  const ZOOM = 540 / A;           // a altura do mundo cabe inteira na tela; a largura rola
  let VISTA = 960 / ZOOM;         // quanto da largura aparece de cada vez: 16:9 aqui, e mais em tela comprida (redimensionar)
  const DURACAO = 120;            // segundos de partida
  const DURACAO_COPA = 90;        // na competição são até cinco jogos: cada um é mais curto
  const CAMPO = { x1: 340, x2: 1920, y1: 205, y2: 652 };
  const CENTRO = { x: (CAMPO.x1 + CAMPO.x2) / 2, y: (CAMPO.y1 + CAMPO.y2) / 2 };
  const ALT_PESSOA = 96, PES = ALT_PESSOA * 300 / 320;
  const RAIO_BOLA = 14;
  // vão do gol como aparece na tela: altura do centro da bola desenhada entre uma trave e a outra
  const VAO = { alto: 296, baixo: 540, ferro: 18 };
  const FUNDO_GOL = 94;           // profundidade da rede, na proporção de um gol de verdade (7,32 m por 2,44 m)
  const GOL = { y1: VAO.alto + RAIO_BOLA, y2: VAO.baixo + RAIO_BOLA }; // o mesmo vão com a bola no chão
  let MEIO_GOL = (GOL.y1 + GOL.y2) / 2;
  // bola gigante, da final da Copa Maluca: "gorda" é quanto o raio passa do normal. O centro da bola continua em bola.y - RAIO_BOLA - bola.z,
  // e ela encosta no chão mais embaixo. No vão só entra a bola inteira. leva: chute que chega mais rápido que isso
  // empurra o goleiro do computador para dentro do gol; o do time da pessoa é mais firme
  const GIGANTE = { gorda: 30, leva: 330, firme: 520 };
  let gorda = 0;
  function medirGol() { GOL.y1 = VAO.alto + RAIO_BOLA + gorda; GOL.y2 = VAO.baixo + RAIO_BOLA - gorda; MEIO_GOL = (GOL.y1 + GOL.y2) / 2; }
  const noVao = (cy) => cy > VAO.alto + gorda && cy < VAO.baixo - gorda;
  const AREA = { larg: 230, y1: VAO.alto - 44, y2: VAO.baixo + 44 };
  const RECUO = 300;    // distância que o adversário dá quando o goleiro está com a bola na mão

  // campo maior: o médio, do 7 x 7, e o grande, do 10 x 10. A torcida continua em cima, o gol tem o mesmo tamanho e fica no meio da linha de fundo
  const MAIORES = { 7: { L: 2820, ALT: 860, larg: 280, sobra: 76, roda: 1.3 }, 10: { L: 3390, ALT: 1030, larg: 330, sobra: 110, roda: 1.6 } };
  const PALCO = { x1: 206, x2: 2054, y2: 662 }; // o contorno do campo que flutua ou brota no meio de outra coisa
  let grande = 0; // 0 é o campo normal; no maior, para quantos de cada lado ele é
  function medirCampo(n) {
    if (n === grande) return;
    grande = n;
    const maior = MAIORES[n];
    L = maior ? maior.L : 2260; ALT = maior ? maior.ALT : A;
    CAMPO.x2 = L - 340; CAMPO.y2 = ALT - 18;
    CENTRO.x = (CAMPO.x1 + CAMPO.x2) / 2; CENTRO.y = (CAMPO.y1 + CAMPO.y2) / 2;
    const desce = (ALT - A) / 2;
    VAO.alto = 296 + desce; VAO.baixo = 540 + desce;
    medirGol();
    const sobra = maior ? maior.sobra : 44;
    AREA.larg = maior ? maior.larg : 230; AREA.y1 = VAO.alto - sobra; AREA.y2 = VAO.baixo + sobra;
    PALCO.x2 = L - 206; PALCO.y2 = ALT - 8;
    bolinha.x = CENTRO.x + 150;
    fundos.de = null;
  }

  // Natal: opção da tela inicial, guardada no aparelho. "?natal=1" e "?natal=0" forçam, para teste e vídeo
  const MEMORIA_TEMA = "futebol-tema";
  let natal = (() => {
    const forca = new URLSearchParams(location.search).get("natal");
    if (forca !== null) return forca !== "0";
    try { return localStorage.getItem(MEMORIA_TEMA) === "natal"; } catch (e) { return false; }
  })();

  // campos: cada um com o seu chão. atrito: quanto a bola perde por segundo; quique: quanto volta do chão; parede: quanto volta das
  // laterais; pe: firmeza do pé (menos é escorregadio); chega: velocidade com que o passe chega. lava e onda são os perigos de cada um
  const CAMPOS = [
    { id: "estadio", nome: "Estádio", atrito: 1.15, quique: 0.45, parede: 0.7, pe: 12, chega: 190 },
    { id: "rua", nome: "Rua", atrito: 1, quique: 0.66, parede: 0.95, pe: 12, chega: 190, linha: "rgba(255,221,110,0.92)" },
    { id: "gelo", nome: "Gelo", atrito: 0.5, quique: 0.35, parede: 0.8, pe: 4, chega: 240, linha: "#1d5fb8", marca: "#0f3f86" },
    { id: "vulcao", nome: "Vulcão", atrito: 1.15, quique: 0.45, parede: 0.7, pe: 12, chega: 190, lava: true },
    { id: "mar", nome: "Mar", atrito: 1.5, quique: 0.4, parede: 0.6, pe: 12, chega: 190, onda: true },
  ];
  // "?campo=gelo" força o campo, para teste e vídeo; a competição é no estádio, menos a Copa Maluca
  const MEMORIA_CAMPO = "futebol-campo";
  let campoEscolhido = (() => {
    let id = new URLSearchParams(location.search).get("campo");
    try { id = id || localStorage.getItem(MEMORIA_CAMPO); } catch (e) { /* sem memória, começa no estádio */ }
    return CAMPOS.find((c) => c.id === id) || CAMPOS[0];
  })();
  let piso = campoEscolhido; // onde a partida acontece

  // estilo do desenho (estilos.js), guardado no aparelho; "?estilo=blocos" força, para teste e vídeo
  const MEMORIA_ESTILO = "futebol-estilo";
  let estilo = (() => {
    let id = new URLSearchParams(location.search).get("estilo");
    try { id = id || localStorage.getItem(MEMORIA_ESTILO); } catch (e) { /* sem memória, começa no original */ }
    return Estilos.lista.find((e) => e.id === id) || Estilos.lista[0];
  })();

  const canvas = document.getElementById("campo");
  let ctx = canvas.getContext("2d");
  const principal = ctx, nomesCtx = document.getElementById("nomes").getContext("2d");
  let rotulos = []; // com estilo, os nomes ficam por cima do filtro, para continuar dando para ler
  const $ = (id) => document.getElementById(id);

  // ---------- imagens ----------
  const nomes = {
    azul: "azul-parado.png", vermelho: "vermelho-parado.png",
    gAzul: "goleiro-azul-parado.png", gVermelho: "goleiro-vermelho-parado.png", uniforme: "uniforme.png", pele: "pele.png",
    bola: "bola.png", grama: "grama.jpg", arquibancada: "arquibancada.jpg",
  };
  const img = {};
  let faltam = Object.keys(nomes).length;
  for (const k in nomes) {
    const i = new Image();
    i.onload = i.onerror = () => { faltam--; if (!faltam) prontoImagens(); };
    i.src = "design/ancoras/" + nomes[k];
    img[k] = i;
  }
  const fundos = { de: null, lado: null, cima: null }; // cenário estático do campo da vez, de lado e de cima

  // ---------- estado ----------
  const estado = {
    tela: "inicio", // inicio | legenda | jogo | gol | replay | falta | invasao | fim
    tempo: DURACAO,
    gols: { azul: 0, vermelho: 0 },
    pausa: 0,
    t: 0,
  };
  const bola = { x: CENTRO.x, y: CENTRO.y, vx: 0, vy: 0, z: 0, vz: 0, giro: 0, dono: null, livreDe: null, livreT: 0, fora: null, foraT: 0, noGol: null, cai: null, passou: null };
  let chapeu = null; // o chapéu que está no ar, se houver
  function pessoa(time, papel, sprite, nome, cabelo, apelido) {
    return { time, papel, sprite, nome, cabelo, apelido, x: 0, y: 0, vx: 0, vy: 0, dir: time === "azul" ? 1 : -1, passo: 0, roubo: 0, pensa: 0, erro: 0, alvoY: CENTRO.y };
  }
  const azul = pessoa("azul", "atacante", "azul", "Miguel", { tipo: "espetado", cor: "#6b3f1d" });
  const joao = pessoa("azul", "atacante", "azul", "João", { tipo: "cacheado", cor: "#3b2314" }, "Pé de Feijão");
  const vermelho = pessoa("vermelho", "atacante", "vermelho", "Guilherme", { tipo: "topete", cor: "#4a2c17", barba: true });
  const tharcisio = pessoa("vermelho", "atacante", "vermelho", "Pai do Feijão", { tipo: "curto", cor: "#231a16" });
  const gAzul = pessoa("azul", "goleiro", "gAzul", "Matheus", { tipo: "franja", cor: "#a8682a" });
  const gVermelho = pessoa("vermelho", "goleiro", "gVermelho", "Vovô Paulo", { tipo: "curto", cor: "#d9dce1" });
  const elenco = [azul, joao, vermelho, tharcisio, gAzul, gVermelho];
  // o terceiro de cada time, só no 3 x 3: não tem carta de escolha, e o nome é sorteado a cada partida
  const reforcos = [["franja", "#e0b04a"], ["cacheado", "#231a16"], ["curto", "#4a2c17"], ["espetado", "#231a16"], ["topete", "#c4501f"], ["franja", "#231a16"], ["cacheado", "#8a5426"], ["curto", "#e0b04a"],
    ["espetado", "#8a5426"], ["topete", "#231a16"], ["franja", "#4a2c17"], ["curto", "#c4501f"], ["curto", "#231a16"], ["franja", "#8a5426"], ["topete", "#e0b04a"], ["cacheado", "#4a2c17"]]
    .map(([tipo, cor], i) => pessoa(i % 2 ? "vermelho" : "azul", "atacante", i % 2 ? "vermelho" : "azul", "", { tipo, cor }));
  const NOMES = ["Léo", "Dudu", "Caio", "Davi", "Enzo", "Theo", "Rafa", "Pedro", "Lucas", "Igor", "Breno", "Tito", "Nico", "Gael", "Bento", "Otto", "Ravi", "Luan", "Hugo", "Yuri", "Gabriel", "Gugu"];
  // posição de cada um: o atacante corre mais e o zagueiro, menos. No 1 x 1 não há posição
  const RITMO = { atacante: 1.06, meia: 1, volante: 0.97, zagueiro: 0.93 };
  // de 4 em diante cada um tem o seu lugar: posição, avanço (0 é o próprio gol, 1 é o do adversário) e lado (-1 é em cima, 1 é embaixo)
  const Z = "zagueiro", V = "volante", M = "meia", T = "atacante";
  const FORMACAO = {
    4: [[T, 0.72, 0.15], [M, 0.5, -0.45], [Z, 0.26, 0.45], [Z, 0.26, -0.4]],
    5: [[T, 0.76, 0.35], [T, 0.72, -0.4], [M, 0.5, 0], [Z, 0.26, 0.5], [Z, 0.26, -0.5]],
    7: [[T, 0.78, 0.35], [T, 0.74, -0.4], [M, 0.52, -0.6], [M, 0.52, 0.6], [V, 0.36, 0], [Z, 0.26, -0.45], [Z, 0.26, 0.45]],
    10: [[T, 0.8, 0.05], [T, 0.74, -0.72], [T, 0.74, 0.72], [M, 0.52, -0.5], [M, 0.52, 0.5], [V, 0.36, 0], [Z, 0.26, -0.25], [Z, 0.26, 0.25], [Z, 0.26, -0.78], [Z, 0.26, 0.78]],
  };
  // zagueiro e volante seguram a posição, cada um na sua linha: espera e marca até "linha", e com a bola nunca passa do meio do campo.
  // De "solta" em diante já procura para quem tocar. Do meia para a frente, sobe. Vale para o computador: quem a pessoa controla vai aonde quiser
  const SEGURA = { linha: { zagueiro: 0.45, volante: 0.49 }, meio: 0.49, solta: 0.36, lanca: 0.44, sobe: 0.14 }; // sobe: quanto os outros avançam no campo grande com a bola do time
  const linhaDe = (p) => (p.lugar && SEGURA.linha[p.posicao]) || 0;
  const avanco = (p, x) => ((x - CENTRO.x) * (p.time === "azul" ? 1 : -1)) / (CAMPO.x2 - CAMPO.x1) + 0.5; // 0 é o próprio gol, 1 é o do adversário
  const alcanca = (p, x) => !linhaDe(p) || humano(p) || avanco(p, x) <= linhaDe(p);
  const segurar = (p, ax, ate) => linhaDe(p) && ax * (p.time === "azul" ? 1 : -1) > 0 ? ax * limitar((ate - avanco(p, p.x)) / 0.02, 0, 1) : ax; // chega na linha e para
  function darPosicoes() {
    for (const time of ["azul", "vermelho"]) {
      const l = linha.filter((p) => p.time === time).sort((a, b) => humano(b) - humano(a)); // o personagem escolhido é sempre o atacante
      const f = FORMACAO[l.length];
      l.forEach((p, i) => { p.lugar = f ? f[i] : null; p.posicao = f ? f[i][0] : l.length === 1 ? "" : i === 0 ? T : i === l.length - 1 ? Z : M; });
    }
  }
  function batizarReforcos() {
    const livres = NOMES.filter((n) => !todos.some((p) => p.nome === n && !reforcos.includes(p))); // sem repetir o jogador da torcida
    for (const p of reforcos) p.nome = livres.splice(Math.floor(Math.random() * livres.length), 1)[0];
  }
  let linha = elenco.slice(0, 4), todos = elenco; // quem está em campo
  azul.parceiro = joao; joao.parceiro = azul;
  vermelho.parceiro = tharcisio; tharcisio.parceiro = vermelho;
  let eu = azul; // quem a criança controla, escolhido na tela inicial
  // jogar com amigos: a partida roda no aparelho de quem criou a sala, e cada pessoa controla um jogador. Fora da sala, online é nulo
  let online = null, Cmd = Controles; // Cmd: os comandos de quem está jogando agora
  const daSala = (p) => online && online.jogando ? online.gente.find((h) => h.p === p) : undefined;
  const humano = (p) => p === eu || !!daSala(p);
  const temGente = (time) => online && online.jogando ? online.gente.some((h) => h.p && h.p.time === time) : time === eu.time; // time com gente de verdade
  let confete = [];
  let porTime = 2; // jogadores de linha em cada time: 1, 2 ou 3
  azul.duelo = vermelho; vermelho.duelo = azul;
  joao.duelo = tharcisio; tharcisio.duelo = joao;
  // no 1 x 1 ficam só a criança, o rival dela e os goleiros
  function escalar() {
    if (online) { linha = ordemDaSala(porTime); todos = [...linha, gAzul, gVermelho]; darPosicoes(); return; }
    const dupla = eu.papel === "goleiro" || porTime > 1;
    linha = elenco.slice(0, 4).filter((p) => dupla || p === eu || p === eu.duelo);
    if (eu.papel === "atacante" && porTime > 2) linha.push(...reforcos.slice(0, (porTime - 2) * 2));
    todos = [...linha, gAzul, gVermelho];
    darPosicoes();
  }
  const companheiros = (p) => linha.filter((o) => o !== p && o.time === p.time);

  function posicionar(saida) {
    // na frente de cada time sai o personagem escolhido, ou o titular
    const titular = (time) => !online && linha.includes(eu) && eu.time === time ? eu : linha.find((p) => p.time === time);
    const a = titular("azul"), v = titular("vermelho");
    a.x = CENTRO.x - 130; a.y = CENTRO.y + 10;
    v.x = CENTRO.x + 130; v.y = CENTRO.y - 10;
    companheiros(a).forEach((p, i) => { p.x = CENTRO.x - 330; p.y = CENTRO.y + (i ? 120 : -120); });
    companheiros(v).forEach((p, i) => { p.x = CENTRO.x + 330; p.y = CENTRO.y + (i ? -120 : 120); });
    for (const p of linha) if (p.lugar && p !== a && p !== v) { // cada um no seu lugar, no próprio campo
      const f = p.time === "azul" ? 1 : -1, meio = (CAMPO.x2 - CAMPO.x1) / 2;
      p.x = CENTRO.x - f * (meio - 60) * (1 - p.lugar[1] * 0.9 + 0.02); p.y = CENTRO.y + p.lugar[2] * (CAMPO.y2 - CAMPO.y1) * 0.42;
    }
    for (const p of linha) p.dir = p.time === "azul" ? 1 : -1;
    gAzul.x = CAMPO.x1 + 44; gAzul.y = MEIO_GOL + 28; gAzul.dir = 1;
    gVermelho.x = CAMPO.x2 - 44; gVermelho.y = MEIO_GOL + 28; gVermelho.dir = -1;
    for (const p of todos) { p.vx = p.vy = 0; p.mergulho = 0; p.cansa = 0; p.chuteT = 0; p.dribla = p.serie = 0; p.emenda = false; p.tonto = 0; p.caido = p.levado = false; p.voo = p.rasteira = p.chao = p.salva = p.turbo = p.golpe = p.susto = p.imune = 0; p.folego = 1; p.esgotado = false; }
    pocas = []; // o jogo recomeça com o chão limpo
    chapeu = null;
    bola.super = bola.bike = false;
    bola.x = CENTRO.x; bola.y = CENTRO.y; bola.vx = bola.vy = bola.z = bola.vz = 0;
    bola.dono = null; bola.livreDe = null; bola.fora = null; bola.noGol = null; bola.reposicao = null; bola.recebe = null; bola.curva = null; bola.cai = bola.passou = null;
    // quem sofreu o gol começa mais perto da bola
    if (saida === "azul") a.x = CENTRO.x - 30;
    if (saida === "vermelho") v.x = CENTRO.x + 30;
  }

  // ---------- câmera ----------
  const camera = { x: CENTRO.x - VISTA / 2, y: 0 };
  function atualizarCamera(dt) {
    let x = bola.x + limitar(bola.vx * 0.25, -110, 110) - VISTA / 2;
    // quem a criança controla nunca sai da tela
    if (estado.tela === "jogo") x = limitar(x, eu.x - VISTA + (eu === gVermelho ? 340 : 110), eu.x - 110); // no gol da direita, folga para o botão não cobrir a trave
    if (mira.ativa && eu.time === "azul") x += 90; // mirando no gol da direita, ele sai de baixo dos botões
    // o goleiro fica no gol: se a bola vai longe, a câmera vai com ela
    if (eu.papel === "goleiro") x = limitar(x, bola.x - VISTA + 120, bola.x - 120);
    x = limitar(x, 0, L - VISTA + folga);
    camera.x += (x - camera.x) * (1 - Math.exp(-4.5 * dt));
    // no campo grande ela também sobe e desce
    let y = bola.y + limitar(bola.vy * 0.2, -70, 70) - A * 0.55;
    if (estado.tela === "jogo") y = limitar(y, eu.y - A + 60, eu.y - 170);
    camera.y += (limitar(y, 0, ALT - A) - camera.y) * (1 - Math.exp(-4.5 * dt));
  }

  // ---------- tamanho do canvas ----------
  let leve = false, lento = 0; // aparelho que não acompanha o estilo passa a desenhar com menos pixels
  const saida = { w: 0, h: 0, un: 1, cel: 1 }; // tamanho na tela, em pixels, quando há estilo
  let escala = 1, folga = 0;      // folga: em tela comprida a câmera passa um pouco do fim do cenário, para os botões não cobrirem o gol da direita
  function redimensionar() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, leve && estilo.n ? 1 : 2);
    if (r.width && r.height) VISTA = Math.min(L, A * r.width / r.height);
    saida.w = Math.round(r.width * dpr); saida.h = Math.round(r.height * dpr); saida.un = saida.w / VISTA;
    // no quadradinho grande não adianta desenhar fino: o jogo sai menor e o filtro completa
    saida.cel = estilo.n ? Math.max(estilo.cel * saida.un, estilo.menor * dpr) : 1;
    const menos = estilo.n && estilo.id !== "quadrinhos" ? Math.min(1, 4 / saida.cel) : 1;
    canvas.width = Math.round(saida.w * menos);
    canvas.height = Math.round(saida.h * menos);
    nomesCtx.canvas.width = estilo.n ? saida.w : 1; nomesCtx.canvas.height = estilo.n ? saida.h : 1;
    folga = limitar(VISTA - 960 / ZOOM, 0, 140);
    camera.x = limitar(camera.x, 0, L - VISTA + folga); camera.y = limitar(camera.y, 0, ALT - A);
    escala = canvas.width / VISTA;
  }
  window.addEventListener("resize", redimensionar);

  // ---------- esqueleto: corta cada sprite em tronco, pernas e braços ----------
  // coordenadas no quadro de arte 256×320. piv = ponto de giro (quadril, ombro, cotovelo).
  // enche: de que lado o buraco do braço no tronco puxa a cor (+ esquerda, - direita, 0 não enche)
  const RIG = {
    atacante: {
      corte: 224,
      pernas: [
        { poly: [[123, 221], [143, 221], [143, 262], [162, 272], [162, 302], [123, 302]], piv: [131, 212] },
        { poly: [[88, 221], [124, 221], [123, 266], [148, 278], [148, 302], [86, 302]], piv: [110, 212] },
      ],
      bracos: [
        { poly: [[90, 104], [121, 104], [126, 146], [119, 150], [119, 178], [128, 186], [128, 215], [96, 215], [90, 190]], piv: [108, 118], enche: -3 },
      ],
    },
    goleiro: {
      corte: 224,
      pernas: [
        { poly: [[112, 221], [150, 221], [150, 262], [172, 272], [172, 302], [114, 302], [118, 262]], piv: [130, 212] },
        { poly: [[66, 221], [113, 221], [110, 262], [122, 276], [122, 302], [64, 302]], piv: [100, 212] },
      ],
      bracos: [
        { poly: [[140, 146], [190, 146], [190, 194], [140, 194]], piv: [134, 152], enche: 0 },
        { poly: [[86, 146], [118, 150], [142, 152], [150, 168], [150, 200], [116, 204], [98, 190], [84, 162]], piv: [96, 150], enche: 3 },
      ],
    },
  };

  function tela(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function caminho(c, poly) { c.beginPath(); poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }

  // monta as partes só com operações de canvas (sem getImageData, que o file:// bloqueia)
  function montarRig(fonte, def) {
    const W = fonte.naturalWidth || fonte.width, H = fonte.naturalHeight || fonte.height;
    const parte = (poly) => { const c = tela(W, H), x = c.getContext("2d"); x.save(); caminho(x, poly); x.clip(); x.drawImage(fonte, 0, 0); x.restore(); return c; };
    const pernas = def.pernas.map((p) => ({ c: parte(p.poly), piv: p.piv }));
    const bracos = def.bracos.map((b) => ({ c: parte(b.poly), piv: b.piv }));

    // tronco: tudo acima do corte, sem os braços
    const t = tela(W, H), tc = t.getContext("2d");
    tc.drawImage(fonte, 0, 0, W, def.corte, 0, 0, W, def.corte);
    tc.globalCompositeOperation = "destination-out";
    for (const b of def.bracos) { caminho(tc, b.poly); tc.fill(); }
    tc.globalCompositeOperation = "source-over";

    // silhueta original, para o enchimento não vazar para fora do corpo
    const sil = tela(W, H), sc = sil.getContext("2d");
    sc.drawImage(fonte, 0, 0, W, def.corte, 0, 0, W, def.corte);

    for (const b of def.bracos) {
      if (!b.enche) continue;
      // arrasta a cor vizinha para dentro do buraco, alguns pixels por passada
      for (let i = 0; i < 16; i++) {
        const tmp = tela(W, H), x = tmp.getContext("2d");
        caminho(x, b.poly); x.clip();
        x.drawImage(t, b.enche, 0);
        x.globalCompositeOperation = "destination-in";
        x.drawImage(sil, 0, 0);
        tc.globalCompositeOperation = "destination-over";
        tc.drawImage(tmp, 0, 0);
        tc.globalCompositeOperation = "source-over";
      }
      // contorno novo na borda que o braço cobria
      const cont = tela(W, H), x = cont.getContext("2d");
      for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) x.drawImage(t, ox, oy);
      x.globalCompositeOperation = "source-in";
      x.fillStyle = "#1a1a1a"; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = "destination-in";
      caminho(x, b.poly); x.fill();
      tc.globalCompositeOperation = "destination-over";
      tc.drawImage(cont, 0, 0);
      tc.globalCompositeOperation = "source-over";
    }
    return { tronco: t, pernas, bracos };
  }
  const rigs = {};

  // ---------- modo time: uniformes ----------
  // [sigla, nome (só para leitor de tela), desenho da camisa, cores da camisa, calção, meia]. Sem escudo: só as cores
  const TIMES = [
    ["PAL", "Palmeiras", "lisa", ["#0b7a3b"], "#ffffff", "#0b7a3b"],
    ["FLA", "Flamengo", "aros", ["#c8102e", "#1c1c1c"], "#ffffff", "#c8102e"],
    ["COR", "Corinthians", "lisa", ["#ffffff"], "#262626", "#ffffff"],
    ["VAS", "Vasco da Gama", "faixa", ["#262626", "#ffffff"], "#262626", "#262626"],
    ["SAN", "Santos", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    ["BOT", "Botafogo", "listras", ["#262626", "#ffffff"], "#262626", "#8b8f96"],
    ["CRU", "Cruzeiro", "lisa", ["#1746a2"], "#ffffff", "#1746a2"],
    ["CAM", "Atlético Mineiro", "listras", ["#262626", "#ffffff"], "#262626", "#ffffff"],
    ["CAP", "Atlético Paranaense", "listras", ["#c8102e", "#262626"], "#262626", "#262626"],
    ["CHA", "Chapecoense", "lisa", ["#0f9d4a"], "#0f9d4a", "#0f9d4a"],
    ["REM", "Remo", "lisa", ["#16265c"], "#16265c", "#16265c"],
    ["MCI", "Manchester City", "lisa", ["#7fc4ee"], "#ffffff", "#7fc4ee"],
    ["MUN", "Manchester United", "lisa", ["#d81920"], "#ffffff", "#262626"],
    ["GRE", "Grêmio", "listras", ["#35a3dc", "#262626", "#ffffff"], "#262626", "#ffffff"],
    ["INT", "Internacional", "lisa", ["#d81920"], "#ffffff", "#ffffff"],
    ["MIR", "Mirassol", "lisa", ["#ffd91a"], "#0b7a3b", "#ffd91a"],
    ["SAO", "São Paulo", "peito", ["#ffffff", "#d81920", "#262626"], "#ffffff", "#ffffff"],
    ["BAH", "Bahia", "lisa", ["#ffffff"], "#1657b8", "#d81920"],
    ["FLU", "Fluminense", "listras", ["#8a1538", "#ffffff", "#0b6b45"], "#ffffff", "#ffffff"],
    ["RBB", "Bragantino", "lisa", ["#ffffff"], "#ffffff", "#d81920"],
    ["VIT", "Vitória", "aros", ["#d81920", "#262626"], "#262626", "#262626"],
    ["CFC", "Coritiba", "peito", ["#ffffff", "#0b7a3b", "#0b7a3b"], "#262626", "#ffffff"],
    ["RMA", "Real Madrid", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    ["CHE", "Chelsea", "lisa", ["#1a3fb5"], "#1a3fb5", "#ffffff"],
    ["BAR", "Barcelona", "listras", ["#1d3f94", "#a3123f"], "#1d3f94", "#1d3f94"],
    ["PFC", "Predadores F.C", "faixa", ["#5b2a9d", "#b4f000"], "#262626", "#b4f000"], // time de um inscrito
    // daqui para baixo, só nas competições
    ["LIV", "Liverpool", "lisa", ["#c8102e"], "#c8102e", "#c8102e"],
    ["ARS", "Arsenal", "lisa", ["#e0202b"], "#ffffff", "#e0202b"],
    ["TOT", "Tottenham", "lisa", ["#ffffff"], "#16265c", "#ffffff"],
    ["NEW", "Newcastle", "listras", ["#262626", "#ffffff"], "#262626", "#262626"],
    ["AVL", "Aston Villa", "lisa", ["#7a1f3d"], "#ffffff", "#8cc8ee"],
    ["EVE", "Everton", "lisa", ["#1746a2"], "#ffffff", "#ffffff"],
    ["ATM", "Atlético de Madrid", "listras", ["#d81920", "#ffffff"], "#1d3f94", "#d81920"],
    ["SEV", "Sevilla", "lisa", ["#ffffff"], "#ffffff", "#262626"],
    ["VAL", "Valencia", "lisa", ["#ffffff"], "#262626", "#ffffff"],
    ["BET", "Betis", "listras", ["#0f9d4a", "#ffffff"], "#ffffff", "#0f9d4a"],
    ["ATH", "Athletic Bilbao", "listras", ["#d81920", "#ffffff"], "#262626", "#262626"],
    ["RSO", "Real Sociedad", "listras", ["#1657b8", "#ffffff"], "#ffffff", "#1657b8"],
    ["PSG", "Paris Saint-Germain", "peito", ["#16265c", "#d81920", "#ffffff"], "#16265c", "#16265c"],
    ["BAY", "Bayern de Munique", "lisa", ["#d81920"], "#d81920", "#d81920"],
    ["DOR", "Borussia Dortmund", "lisa", ["#ffd91a"], "#262626", "#ffd91a"],
    ["JUV", "Juventus", "listras", ["#262626", "#ffffff"], "#ffffff", "#ffffff"],
    ["MIL", "Milan", "listras", ["#c8102e", "#262626"], "#ffffff", "#262626"],
    ["INM", "Inter de Milão", "listras", ["#1746a2", "#262626"], "#262626", "#262626"],
    ["BOC", "Boca Juniors", "peito", ["#12327a", "#f5c518", "#f5c518"], "#12327a", "#12327a"],
    ["RIV", "River Plate", "faixa", ["#ffffff", "#d81920"], "#262626", "#ffffff"],
    ["RAC", "Racing", "listras", ["#8cc8ee", "#ffffff"], "#262626", "#8cc8ee"],
    ["PEN", "Peñarol", "listras", ["#f5c518", "#262626"], "#262626", "#262626"],
    ["NAC", "Nacional", "lisa", ["#ffffff"], "#1d3f94", "#ffffff"],
    ["COL", "Colo-Colo", "lisa", ["#ffffff"], "#262626", "#ffffff"],
    ["LDU", "LDU", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    ["OLI", "Olimpia", "peito", ["#ffffff", "#262626", "#262626"], "#262626", "#ffffff"],
    ["HIL", "Al-Hilal", "lisa", ["#1657b8"], "#1657b8", "#1657b8"],
    ["NAS", "Al-Nassr", "lisa", ["#ffd91a"], "#1d3f94", "#ffd91a"],
    ["ITT", "Al-Ittihad", "listras", ["#f5c518", "#262626"], "#262626", "#f5c518"],
    ["AHL", "Al-Ahli", "lisa", ["#0b7a3b"], "#ffffff", "#0b7a3b"],
    ["SAD", "Al-Sadd", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    ["URA", "Urawa Red Diamonds", "lisa", ["#d81920"], "#ffffff", "#262626"],
    ["KAW", "Kawasaki Frontale", "lisa", ["#7fc4ee"], "#262626", "#7fc4ee"],
    ["YFM", "Yokohama F. Marinos", "lisa", ["#1746a2"], "#ffffff", "#d81920"],
    ["JEO", "Jeonbuk", "lisa", ["#9be015"], "#ffffff", "#9be015"],
    ["PER", "Persépolis", "lisa", ["#c8102e"], "#c8102e", "#c8102e"],
    ["FOR", "Fortaleza", "listras", ["#1746a2", "#d81920", "#ffffff"], "#1746a2", "#1746a2"],
    ["CEA", "Ceará", "listras", ["#262626", "#ffffff"], "#262626", "#262626"],
    ["SPT", "Sport", "aros", ["#d81920", "#262626"], "#262626", "#262626"],
    ["GOI", "Goiás", "lisa", ["#0b7a3b"], "#ffffff", "#ffffff"],
    ["LAN", "Lanús", "lisa", ["#7a1f3d"], "#7a1f3d", "#7a1f3d"],
    ["IND", "Independiente", "lisa", ["#d81920"], "#1d3f94", "#d81920"],
    ["SLO", "San Lorenzo", "listras", ["#1d3f94", "#d81920"], "#1d3f94", "#1d3f94"],
    ["EST", "Estudiantes", "listras", ["#d81920", "#ffffff"], "#262626", "#ffffff"],
    ["UCH", "Universidad de Chile", "lisa", ["#1746a2"], "#1746a2", "#d81920"],
    ["CER", "Cerro Porteño", "listras", ["#d81920", "#1d3f94"], "#ffffff", "#ffffff"],
    ["IDV", "Independiente del Valle", "listras", ["#1a3fb5", "#262626"], "#262626", "#262626"],
    ["ANL", "Atlético Nacional", "listras", ["#0f9d4a", "#ffffff"], "#ffffff", "#ffffff"],
    ["AME", "América de Cali", "lisa", ["#d81920"], "#d81920", "#d81920"],
    // seleções
    ["BRA", "Brasil", "lisa", ["#ffd91a"], "#1746a2", "#ffffff"],
    ["ARG", "Argentina", "listras", ["#8cc8ee", "#ffffff"], "#262626", "#ffffff"],
    ["URU", "Uruguai", "lisa", ["#7fc4ee"], "#262626", "#262626"],
    ["FRA", "França", "lisa", ["#1d3f94"], "#ffffff", "#d81920"],
    ["ALE", "Alemanha", "lisa", ["#ffffff"], "#262626", "#ffffff"],
    ["ESP", "Espanha", "lisa", ["#d81920"], "#16265c", "#16265c"],
    ["ING", "Inglaterra", "lisa", ["#ffffff"], "#16265c", "#ffffff"],
    ["POR", "Portugal", "lisa", ["#b3122b"], "#0b7a3b", "#b3122b"],
    ["HOL", "Holanda", "lisa", ["#f58220"], "#f58220", "#f58220"],
    ["BEL", "Bélgica", "lisa", ["#c8102e"], "#262626", "#c8102e"],
    ["CRO", "Croácia", "listras", ["#d81920", "#ffffff"], "#ffffff", "#1746a2"],
    ["SUI", "Suíça", "lisa", ["#d81920"], "#ffffff", "#d81920"],
    ["MAR", "Marrocos", "lisa", ["#c8102e"], "#0b7a3b", "#c8102e"],
    ["JAP", "Japão", "lisa", ["#1a3fb5"], "#1a3fb5", "#1a3fb5"],
    ["MEX", "México", "lisa", ["#0b7a3b"], "#ffffff", "#d81920"],
    ["EUA", "Estados Unidos", "lisa", ["#ffffff"], "#1d3f94", "#d81920"],
    ["ITA", "Itália", "lisa", ["#1657b8"], "#ffffff", "#1657b8"],
    ["DIN", "Dinamarca", "lisa", ["#c8102e"], "#ffffff", "#c8102e"],
    ["SUE", "Suécia", "lisa", ["#ffd91a"], "#1657b8", "#ffd91a"],
    ["NOR", "Noruega", "lisa", ["#c8102e"], "#ffffff", "#1d3f94"],
    ["POL", "Polônia", "lisa", ["#ffffff"], "#d81920", "#ffffff"],
    ["AUT", "Áustria", "lisa", ["#d81920"], "#ffffff", "#d81920"],
    ["TCH", "Tchéquia", "lisa", ["#c8102e"], "#ffffff", "#1d3f94"],
    ["ESC", "Escócia", "lisa", ["#16265c"], "#ffffff", "#d81920"],
    ["GAL", "País de Gales", "lisa", ["#d81920"], "#d81920", "#d81920"],
    ["SER", "Sérvia", "lisa", ["#c8102e"], "#1d3f94", "#ffffff"],
    ["UCR", "Ucrânia", "lisa", ["#ffd91a"], "#1657b8", "#ffd91a"],
    ["TUR", "Turquia", "lisa", ["#d81920"], "#ffffff", "#d81920"],
    ["GRC", "Grécia", "lisa", ["#1657b8"], "#1657b8", "#1657b8"],
    ["HUN", "Hungria", "lisa", ["#c8102e"], "#ffffff", "#0b7a3b"],
    ["ROM", "Romênia", "lisa", ["#ffd91a"], "#ffd91a", "#ffd91a"],
    ["IRL", "Irlanda", "lisa", ["#0f9d4a"], "#ffffff", "#0f9d4a"],
    ["ISL", "Islândia", "lisa", ["#1746a2"], "#1746a2", "#1746a2"],
    ["SVK", "Eslováquia", "lisa", ["#1657b8"], "#ffffff", "#ffffff"],
    ["SVN", "Eslovênia", "lisa", ["#ffffff"], "#ffffff", "#0f9d4a"],
    ["FIN", "Finlândia", "lisa", ["#ffffff"], "#1657b8", "#ffffff"],
    ["ALB", "Albânia", "lisa", ["#d81920"], "#262626", "#d81920"],
    ["BUL", "Bulgária", "lisa", ["#ffffff"], "#0b7a3b", "#d81920"],
    ["GEO", "Geórgia", "lisa", ["#ffffff"], "#c8102e", "#ffffff"],
    ["CHI", "Chile", "lisa", ["#d81920"], "#1d3f94", "#ffffff"],
    ["CLB", "Colômbia", "lisa", ["#ffd91a"], "#1d3f94", "#d81920"],
    ["PRU", "Peru", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    ["EQU", "Equador", "lisa", ["#ffd91a"], "#1657b8", "#d81920"],
    ["PAR", "Paraguai", "lisa", ["#d81920"], "#1d3f94", "#1d3f94"],
    ["BOL", "Bolívia", "lisa", ["#0b7a3b"], "#ffffff", "#0b7a3b"],
    ["VEN", "Venezuela", "lisa", ["#7a1f3d"], "#7a1f3d", "#7a1f3d"],
    ["CAN", "Canadá", "lisa", ["#d81920"], "#d81920", "#d81920"],
    ["CRC", "Costa Rica", "lisa", ["#c8102e"], "#1d3f94", "#ffffff"],
    ["PAN", "Panamá", "lisa", ["#d81920"], "#1d3f94", "#d81920"],
    ["JAM", "Jamaica", "lisa", ["#ffd91a"], "#0b7a3b", "#ffd91a"],
    ["HON", "Honduras", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    ["GUA", "Guatemala", "lisa", ["#8cc8ee"], "#8cc8ee", "#ffffff"],
    ["SAL", "El Salvador", "lisa", ["#1746a2"], "#1746a2", "#1746a2"],
    ["HAI", "Haiti", "lisa", ["#1746a2"], "#d81920", "#d81920"],
    ["CUB", "Cuba", "lisa", ["#d81920"], "#1d3f94", "#ffffff"],
    ["TRI", "Trinidad e Tobago", "lisa", ["#d81920"], "#262626", "#d81920"],
    ["NIC", "Nicarágua", "lisa", ["#1657b8"], "#ffffff", "#1657b8"],
    ["CUR", "Curaçao", "lisa", ["#1746a2"], "#1746a2", "#1746a2"],
    ["RDO", "República Dominicana", "lisa", ["#1d3f94"], "#ffffff", "#d81920"],
    ["KOR", "Coreia do Sul", "lisa", ["#d81920"], "#262626", "#d81920"],
    ["AUS", "Austrália", "lisa", ["#ffd91a"], "#0b7a3b", "#ffffff"],
    ["CAT", "Catar", "lisa", ["#7a1f3d"], "#ffffff", "#7a1f3d"],
    ["SEN", "Senegal", "lisa", ["#ffffff"], "#ffffff", "#0f9d4a"],
    ["NGA", "Nigéria", "lisa", ["#0f9d4a"], "#ffffff", "#0f9d4a"],
    ["EGI", "Egito", "lisa", ["#d81920"], "#ffffff", "#262626"],
    ["CMR", "Camarões", "lisa", ["#0b7a3b"], "#d81920", "#ffd91a"],
    ["GAN", "Gana", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    ["CDM", "Costa do Marfim", "lisa", ["#f58220"], "#ffffff", "#0f9d4a"],
    ["ASA", "Arábia Saudita", "lisa", ["#0b7a3b"], "#ffffff", "#0b7a3b"],
    ["NZL", "Nova Zelândia", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    ["TUN", "Tunísia", "lisa", ["#d81920"], "#ffffff", "#d81920"],
    ["AGL", "Argélia", "lisa", ["#ffffff"], "#ffffff", "#ffffff"],
    // inventados, da Liga Europa
    ["FAR", "Atlético Farol", "listras", ["#f58220", "#262626"], "#262626", "#262626"],
    ["RMO", "Real Montanha", "faixa", ["#ffffff", "#0b7a3b"], "#ffffff", "#0b7a3b"],
    ["TRV", "Sporting Trovão", "peito", ["#262626", "#ffd91a", "#ffd91a"], "#262626", "#262626"],
    ["CMT", "União Cometa", "lisa", ["#7c3aed"], "#ffffff", "#7c3aed"],
    ["LOB", "Lobos da Serra", "aros", ["#6b7280", "#262626"], "#262626", "#262626"],
    ["TUB", "Tubarões", "lisa", ["#0e7490"], "#ffffff", "#0e7490"],
    ["VUL", "Vulcânicos", "faixa", ["#262626", "#f97316"], "#262626", "#f97316"],
    ["FAL", "Falcões", "listras", ["#7a4a24", "#ffffff"], "#ffffff", "#7a4a24"],
  ].map(([sigla, nome, desenho, cores, calcao, meia]) => ({ sigla, nome, desenho, cores, calcao, meia }));
  const DO_MODO_TIME = 26; // os primeiros da lista
  const porSigla = (s) => TIMES.find((u) => u.sigla === s);
  let modoTime = false, meuTime = TIMES[0], rival = TIMES[1];

  // ---------- competição ----------
  // três jogos no grupo, passam os dois primeiros e segue o mata-mata até a final: com 2 grupos começa na semifinal,
  // com 8 começa nas oitavas. As taças são desenhos nossos, não as de verdade
  const COPAS = [
    ["europa", "Champions League", "alcas", ["#e6ebf2", "#a9b4c4"], "RMA BAR ATM MCI MUN CHE LIV ARS PSG BAY DOR JUV MIL INM PFC"],
    ["america", "Libertadores", "larga", ["#d7dde6", "#8f9bad"], "PAL FLA COR SAO FLU BOT CRU INT GRE CAM BOC RIV RAC PEN NAC COL LDU OLI PFC"],
    ["asia", "Champions da Ásia", "bola", ["#ffd84d", "#c98f12"], "HIL NAS ITT AHL SAD URA KAW YFM JEO PER PFC"],
    ["brasil", "Brasileirão", "bola", ["#e6ebf2", "#a9b4c4"], "PAL FLA COR VAS SAN BOT CRU CAM CAP CHA REM GRE INT MIR SAO BAH FLU RBB VIT CFC PFC"],
    ["inglaterra", "Premier League", "larga", ["#ffd84d", "#c98f12"], "MCI MUN CHE LIV ARS TOT NEW AVL EVE PFC"],
    ["espanha", "La Liga", "alcas", ["#ffd84d", "#c98f12"], "RMA BAR ATM SEV VAL BET ATH RSO PFC"],
    // o número é a etapa: cada uma só abre para quem já ganhou todas as da etapa anterior
    ["mundo", "Copa do Mundo", "globo", ["#ffd84d", "#c98f12"], "BRA ARG URU FRA ALE ESP ING POR HOL BEL CRO SUI MAR JAP MEX EUA", 1],
    ["sulamericana", "Sul-Americana", "alcas", ["#eeb27c", "#a55f2b"], "SAO SAN VAS GRE CAM BAH RAC LAN IND SLO EST PEN CER UCH LDU IDV ANL AME PFC", 1],
    ["copabrasil", "Copa do Brasil", "larga", ["#ffd84d", "#0b7a3b"], "PAL FLA COR VAS SAN BOT CRU CAM CAP CHA REM GRE INT MIR SAO BAH FLU RBB VIT CFC FOR CEA SPT GOI PFC", 1],
    ["supercopa", "Supercopa do Brasil", "alcas", ["#ffd84d", "#1746a2"], "PAL FLA COR VAS SAN BOT CRU CAM CAP GRE INT SAO BAH FLU PFC", 2],
    ["recopa", "Recopa", "larga", ["#e6ebf2", "#c98f12"], "PAL FLA FLU BOT SAO INT GRE CAM CRU BOC RIV RAC PEN NAC COL LDU OLI LAN IND SLO EST IDV ANL PFC", 2],
    ["mundial", "Mundial de Clubes", "estrela", ["#ffd84d", "#c98f12"], "PAL FLA COR SAO FLU BOC RIV PEN RMA BAR ATM MCI CHE LIV PSG BAY JUV INM HIL NAS URA AHL PFC", 2],
    // os torneios de 8 grupos: 32 times em cada um, e o computador joga mais forte (DURO)
    ["eurocopa", "Eurocopa", "alcas", ["#cfe3ff", "#1657b8"], "FRA ALE ESP ING POR HOL BEL CRO SUI ITA DIN SUE NOR POL AUT TCH ESC GAL SER UCR TUR GRC HUN ROM IRL ISL SVK SVN FIN ALB BUL GEO", 2, null, 8],
    ["copaamerica", "Copa América", "larga", ["#ffe9a8", "#0b7a3b"], "BRA ARG URU CHI CLB PRU EQU PAR BOL VEN MEX EUA CAN CRC PAN JAM HON GUA SAL HAI CUB TRI NIC CUR RDO JAP KOR AUS CAT MAR ESP POR", 2, null, 8],
    ["confederacoes", "Copa das Confederações", "estrela", ["#ffc2c2", "#b3122b"], "BRA ARG URU MEX EUA CAN CHI CLB FRA ALE ESP ING ITA POR HOL BEL CRO MAR SEN NGA EGI CMR GAN CDM TUN AGL JAP KOR AUS ASA NZL CAT", 2, null, 8],
    ["ligaeuropa", "Liga Europa", "bola", ["#ffb46b", "#c2560c"], "RMA BAR ATM MCI MUN CHE LIV ARS TOT NEW AVL EVE SEV VAL BET ATH RSO PSG BAY DOR JUV MIL INM PFC FAR RMO TRV CMT LOB TUB VUL FAL", 2, null, 8],
    // fora das etapas (null): já nasce aberta e não conta para abrir as outras nem para os finais secretos. Cada jogo é num campo, e a final tem a bola gigante
    ["maluca", "Copa Maluca", "maluca", ["#ffd84d", "#7c3aed"], "PAL FLA COR VAS SAN BOT CRU CAM CAP CHA REM GRE INT MIR RMA BAR ATM MCI MUN CHE LIV ARS PSG BAY PFC", null, ["rua", "gelo", "mar", "vulcao", "estadio"]],
  ].map(([id, nome, forma, metal, times, etapa = 0, campos, grupos = 2]) => ({ id, nome, forma, metal, etapa, campos, grupos, times: times.split(" ").map(porSigla) }));
  const RODADAS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]]; // eu sou sempre o 0 do grupo A
  const MATA = 3; // a fase em que acaba o grupo e começa o mata-mata
  const ultima = (grupos) => MATA + Math.log2(grupos); // a fase da final: 4 com 2 grupos, 6 com 8
  const LETRAS = "ABCDEFGH";
  const nomeDaFase = (jogos) => ({ 8: "Oitavas", 4: "Quartas", 2: "Semifinal", 1: "Final" })[jogos];
  let naCopa = false, copaEscolhida = COPAS[0];
  let copa = null; // a competição em andamento: { id, meu, quem, torcida, grupos, jogos: [fase, a, b, gols a, gols b], fase, fim }
  let trofeus = {}; // quantas vezes ganhei cada uma
  const ganhouEtapa = (n) => COPAS.every((c) => c.etapa !== n || trofeus[c.id] > 0);
  const liberada = (u) => !u.etapa || ganhouEtapa(u.etapa - 1);
  let gols = 0; // do meu time, somando todas as competições
  // finais secretos do Miguel. Sem o desenho dele, o final fica desligado; quem já merecia vê assim que o desenho entrar
  const FINAIS = [
    { id: "coroa", numero: 1, desenho: "", texto: "Você ganhou todas as 9 competições! Agora você é nona coroa!", vale: () => ganhouEtapa(0) && ganhouEtapa(1) },
    { id: "ouro", numero: 2, desenho: "", texto: "100 GOLS?! ISSO NÃO É HUMANO!", vale: () => gols >= 100 },
  ];
  const TOTAL_FINAIS = 5;
  let vistos = []; // os finais que já apareceram
  const finalPendente = () => FINAIS.find((f) => f.desenho && !vistos.includes(f.id) && f.vale());
  const MEMORIA = "futebol-copa";
  function guardarCopa() {
    try { localStorage.setItem(MEMORIA, JSON.stringify({ copa: copa && !copa.fim ? copa : null, trofeus, gols, vistos })); } catch (e) { /* sem memória no navegador, vale só até fechar */ }
  }
  function lerCopa() {
    try {
      const m = JSON.parse(localStorage.getItem(MEMORIA)) || {};
      for (const c of COPAS) if (m.trofeus && m.trofeus[c.id] > 0) trofeus[c.id] = m.trofeus[c.id];
      const c = m.copa, gol = (n) => Number.isInteger(n) && n >= 0;
      if (gol(m.gols)) gols = m.gols;
      if (Array.isArray(m.vistos)) vistos = FINAIS.map((f) => f.id).filter((id) => m.vistos.includes(id));
      if (c && COPAS.some((k) => k.id === c.id && liberada(k)) && c.fase >= 0 && c.fase <= ultima(COPAS.find((k) => k.id === c.id).grupos) && Number.isInteger(c.fase) && elenco[c.quem]
        && c.grupos.length === COPAS.find((k) => k.id === c.id).grupos && c.grupos.every((g) => g.length === 4 && g.every(porSigla)) && c.grupos[0][0] === c.meu
        && c.jogos.every((g) => porSigla(g[1]) && porSigla(g[2]) && (gol(g[3]) || g[0] >= MATA))) copa = c;
      if (copa && copa.fase >= MATA && !jogoDaVez()) copa = null;
    } catch (e) { copa = null; }
  }
  const copaAtual = () => COPAS.find((c) => c.id === copa.id);
  const campoDaCopa = () => { const l = copaAtual().campos; return l ? CAMPOS.find((c) => c.id === l[copa.fase]) : CAMPOS[0]; };
  const bolaGigante = () => naCopa && !!copaAtual().campos && copa.fase === ultima(copa.grupos.length);
  const sortear = (l) => { const r = [...l]; for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; };
  function novaCopa() {
    const n = copaEscolhida.grupos, outros = sortear(copaEscolhida.times.filter((u) => u !== meuTime)).slice(0, n * 4 - 1).map((u) => u.sigla);
    const todos = [meuTime.sigla, ...outros];
    copa = { id: copaEscolhida.id, meu: meuTime.sigla, quem: elenco.indexOf(eu), torcida: convidado ? convidado.id : null,
      grupos: Array.from({ length: n }, (_, i) => todos.slice(i * 4, i * 4 + 4)), jogos: [], fase: 0, fim: "" };
    guardarCopa();
  }
  // empate em pontos favorece a criança: com duas vitórias, ela sempre passa
  function tabela(grupo) {
    const l = grupo.map((s) => ({ s, p: 0, saldo: 0 })), de = (s) => l.find((k) => k.s === s);
    for (const [f, a, b, ga, gb] of copa.jogos) {
      if (f >= MATA || !de(a) || !de(b)) continue;
      de(a).p += ga > gb ? 3 : ga === gb ? 1 : 0; de(b).p += gb > ga ? 3 : ga === gb ? 1 : 0;
      de(a).saldo += ga - gb; de(b).saldo += gb - ga;
    }
    return l.sort((x, y) => y.p - x.p || (y.s === copa.meu) - (x.s === copa.meu) || y.saldo - x.saldo);
  }
  const jogoDaVez = () => copa.fase < MATA ? [copa.fase, copa.meu, copa.grupos[0][copa.fase + 1]] : copa.jogos.find((g) => g[0] === copa.fase && (g[1] === copa.meu || g[2] === copa.meu));
  const adversario = () => { const [, a, b] = jogoDaVez(); return porSigla(a === copa.meu ? b : a); };
  const golsAoAcaso = () => [0, 0, 1, 1, 1, 2, 2, 3][Math.floor(Math.random() * 8)];
  function simular(semEmpate) {
    const r = [golsAoAcaso(), golsAoAcaso()];
    if (semEmpate && r[0] === r[1]) r[Math.random() < 0.5 ? 0 : 1]++;
    return r;
  }
  // o mata-mata não termina empatado: o jogo segue até sair um gol
  const desempate = () => (modoBolinha || (naCopa && copa.fase >= MATA)) && estado.gols.azul === estado.gols.vermelho;
  const daFase = (f) => copa.jogos.filter((g) => g[0] === f);
  const vencedor = (g) => g[3] > g[4] ? g[1] : g[2];
  // os confrontos da fase seguinte: os vencedores, dois a dois, na ordem da chave
  function proximaFase(f) {
    const v = daFase(f).map(vencedor);
    for (let i = 0; i < v.length; i += 2) copa.jogos.push([f + 1, v[i], v[i + 1], null, null]);
  }
  // o primeiro de um grupo pega o segundo do grupo vizinho (A com B, C com D...), e quem é do mesmo grupo só se reencontra na final
  function montarMata() {
    const t = copa.grupos.map((g) => tabela(g).map((k) => k.s));
    for (const [p, q] of [[0, 1], [1, 0]]) for (let i = 0; i < t.length; i += 2) copa.jogos.push([MATA, t[i + p][0], t[i + q][1], null, null]);
  }
  // joga sozinho o que falta da chave, a partir da fase f: quem saiu vê quem eliminou quem, até o campeão
  function jogarResto(f) {
    const fim = ultima(copa.grupos.length);
    for (; f <= fim; f++) {
      for (const g of daFase(f)) if (g[3] === null) [g[3], g[4]] = simular(true);
      if (f < fim && !daFase(f + 1).length) proximaFase(f);
    }
  }
  // guarda o placar, joga as outras partidas da rodada e anda a competição. Devolve o que aparece no fim do jogo
  function registrarJogo(meus, deles) {
    const f = copa.fase, n = copa.grupos.length;
    let aviso = "";
    gols += meus;
    if (f < MATA) {
      const a = copa.grupos[0];
      copa.jogos.push([f, copa.meu, a[f + 1], meus, deles]);
      const par = (g, [x, y]) => copa.jogos.push([f, g[x], g[y], ...simular()]);
      par(a, RODADAS[f][1]); RODADAS[f].forEach((r) => copa.grupos.slice(1).forEach((g) => par(g, r)));
      if (f === MATA - 1) {
        const ta = tabela(a), passei = ta[0].s === copa.meu || ta[1].s === copa.meu;
        if (passei || n > 2) montarMata(); // nos de 8 grupos a chave segue mesmo sem mim
        if (passei) aviso = "Classificado!";
        else { copa.fim = "fora"; if (n > 2) jogarResto(MATA); }
      }
    } else {
      const meu = jogoDaVez();
      [meu[3], meu[4]] = meu[1] === copa.meu ? [meus, deles] : [deles, meus];
      for (const g of daFase(f)) if (g !== meu) [g[3], g[4]] = simular(true);
      const ganhei = meus > deles;
      if (f < ultima(n)) {
        proximaFase(f);
        if (ganhei) aviso = "Classificado!";
        else { copa.fim = "fora"; jogarResto(f + 1); }
      } else if (ganhei) {
        copa.fim = "campeao"; aviso = "Campeão!";
        trofeus[copa.id] = (trofeus[copa.id] || 0) + 1;
      } else copa.fim = "fora";
    }
    if (copa.fim === "fora") aviso = "Eliminado";
    if (!copa.fim) copa.fase++;
    guardarCopa();
    return aviso;
  }
  // desenho de 130 de altura, com a base em (cx, base)
  function desenharTaca(x, cx, base, k, { forma: tipo, metal: [claro, escuro] }) {
    x.save(); x.translate(cx, base); x.scale(k, k);
    x.lineJoin = x.lineCap = "round";
    const peca = (d, cor) => { x.beginPath(); d(); x.fillStyle = cor; x.fill(); x.lineWidth = 4; x.strokeStyle = TINTA; x.stroke(); };
    const redonda = tipo === "maluca" || tipo === "bola" || tipo === "globo" || tipo === "estrela";
    if (!redonda) for (const l of [-1, 1]) {
      x.beginPath();
      if (tipo === "alcas") { x.moveTo(l * 24, -116); x.bezierCurveTo(l * 66, -128, l * 62, -62, l * 16, -58); }
      else { x.moveTo(l * 36, -104); x.bezierCurveTo(l * 62, -106, l * 56, -70, l * 26, -70); }
      x.lineWidth = 14; x.strokeStyle = TINTA; x.stroke(); x.lineWidth = 7; x.strokeStyle = escuro; x.stroke();
    }
    peca(() => x.rect(-7, -46, 14, 26), escuro);
    if (redonda) {
      peca(() => { x.moveTo(-26, -78); x.quadraticCurveTo(-8, -58, -9, -36); x.lineTo(9, -36); x.quadraticCurveTo(8, -58, 26, -78); x.closePath(); }, claro);
      if (tipo === "maluca") { // uma bola de praia grande demais, torta em cima do pé
        x.save(); x.translate(2, -94); x.scale(0.8, 0.8); x.rotate(0.35);
        peca(() => x.arc(0, 0, 43, 0, Math.PI * 2), claro);
        ["#d81920", "#ffffff", "#1657b8", "#ffd84d", "#0f9d4a", "#ffffff"].forEach((cor, i) => { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 41, i * Math.PI / 3, (i + 1) * Math.PI / 3); x.closePath(); x.fillStyle = cor; x.fill(); x.lineWidth = 2.5; x.stroke(); });
        peca(() => x.arc(0, 0, 9, 0, Math.PI * 2), escuro);
        x.restore();
      } else if (tipo === "estrela") peca(() => { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 17 : 36; x[i ? "lineTo" : "moveTo"](Math.cos(a) * r, -94 + Math.sin(a) * r); } x.closePath(); }, claro);
      else peca(() => x.arc(0, -98, 29, 0, Math.PI * 2), tipo === "globo" ? "#4aa3e0" : claro);
      if (tipo === "globo") { // continentes inventados, cortados na borda do globo
        x.save(); x.beginPath(); x.arc(0, -98, 27, 0, Math.PI * 2); x.clip(); x.fillStyle = "#3fae5a";
        for (const [ex, ey, a, b, g] of [[-14, -110, 13, 8, -0.5], [-8, -89, 7, 12, 0.3], [17, -104, 9, 13, 0.4], [16, -82, 8, 5, -0.3]]) { x.beginPath(); x.ellipse(ex, ey, a, b, g, 0, Math.PI * 2); x.fill(); }
        x.restore();
      } else if (tipo === "bola") {
      peca(() => { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; x[i ? "lineTo" : "moveTo"](Math.cos(a) * 11, -98 + Math.sin(a) * 11); } x.closePath(); }, escuro);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; x.beginPath(); x.moveTo(Math.cos(a) * 11, -98 + Math.sin(a) * 11); x.lineTo(Math.cos(a) * 27, -98 + Math.sin(a) * 27); x.stroke(); }
      }
    } else {
      const w = tipo === "larga" ? 40 : 27, alto = tipo === "larga" ? -114 : -126;
      peca(() => { x.moveTo(-w, alto); x.quadraticCurveTo(-w + 1, -58, -8, -40); x.lineTo(8, -40); x.quadraticCurveTo(w - 1, -58, w, alto); x.closePath(); }, claro);
      peca(() => x.roundRect(-w - 4, alto - 5, w * 2 + 8, 10, 5), escuro);
      x.beginPath(); x.moveTo(-w + 11, alto + 16); x.quadraticCurveTo(-w + 12, -74, -w + 20, -64); x.lineWidth = 5; x.strokeStyle = "rgba(255,255,255,0.85)"; x.stroke();
    }
    peca(() => x.roundRect(-24, -27, 48, 12, 5), claro);
    peca(() => x.roundRect(-32, -16, 64, 16, 5), "#7a4a24");
    x.restore();
  }
  const roupas = { azul: null, vermelho: null }; // o uniforme que cada lado está usando: { desenho, cores, calcao, meia }
  const uniformes = { azul: null, vermelho: null }; // boneco pintado de cada lado; vazio é o azul contra vermelho

  // camisa, calção e meia ficam lado a lado em uniforme.png, em cinza: a cor entra por multiplicação e o sombreado fica
  function pintarUniforme(u) {
    const W = 256, H = 320, c = tela(W, H), f = c.getContext("2d");
    f.drawImage(img.azul, 0, 0);
    const camada = (i, pintar) => {
      const k = tela(W, H), x = k.getContext("2d");
      pintar(x);
      x.globalCompositeOperation = "multiply"; x.drawImage(img.uniforme, i * W, 0, W, H, 0, 0, W, H);
      x.globalCompositeOperation = "destination-in"; x.drawImage(img.uniforme, i * W, 0, W, H, 0, 0, W, H);
      f.drawImage(k, 0, 0);
    };
    const liso = (cor) => (x) => { x.fillStyle = cor; x.fillRect(0, 0, W, H); };
    camada(0, (x) => {
      liso(u.cores[0])(x);
      if (u.desenho === "listras") for (let i = 0; i < 9; i++) { x.fillStyle = u.cores[i % u.cores.length]; x.fillRect(92 + i * 7.5, 0, 7.5, H); }
      if (u.desenho === "aros") for (let i = 0; i < 8; i++) { x.fillStyle = u.cores[i % 2]; x.fillRect(0, 100 + i * 11, W, 11); }
      if (u.desenho === "peito") { x.fillStyle = u.cores[1]; x.fillRect(0, 130, W, 8); x.fillStyle = u.cores[2]; x.fillRect(0, 142, W, 8); }
      if (u.desenho === "faixa") { x.strokeStyle = u.cores[1]; x.lineWidth = 11; x.beginPath(); x.moveTo(98, 100); x.lineTo(152, 172); x.stroke(); }
    });
    camada(1, liso(u.calcao));
    camada(2, liso(u.meia));
    return c;
  }
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const corMedia = (u) => { const m = [0, 0, 0]; const l = u.desenho === "listras" || u.desenho === "aros" ? u.cores : u.cores.slice(0, 1); for (const h of l) rgb(h).forEach((v, i) => { m[i] += v / l.length; }); return m; };
  const parecidos = (a, b) => { const x = corMedia(a), y = corMedia(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 125; };
  const meu = () => meuTime, dele = () => rival;
  // camisas parecidas: o adversário joga de branco, ou de escuro quando a minha já é clara
  function uniformeDoRival(meuTime = meu(), rival = dele()) {
    if (!parecidos(meuTime, rival)) return rival;
    const claro = corMedia(meuTime).reduce((s, v) => s + v, 0) > 480;
    const escura = [...rival.cores, rival.calcao, rival.meia].find((h) => rgb(h).reduce((s, v) => s + v, 0) < 400) || "#262626";
    return claro ? { ...rival, desenho: "lisa", cores: [escura], calcao: escura, meia: escura } : { ...rival, desenho: "lisa", cores: ["#ffffff"], calcao: "#ffffff", meia: "#ffffff" };
  }
  // ---------- jogador da torcida ----------
  // entra no lugar do João ou do Matheus só quando é ele o escolhido; tom de pele e cor do cabelo são posições destas listas (iguais às da landing)
  const PELES = ["#ffdcc0", "#f4b67e", "#d99a63", "#b0703f", "#7f4a28", "#4f2d1a"];
  const CABELOS = ["#231a16", "#4a2c17", "#8a5426", "#e0b04a", "#c4501f", "#d9dce1"];
  let convidado = null; // o jogador da torcida em campo
  const vagaDe = (j) => j.posicao === "goleiro" ? gAzul : joao;
  const originais = new Map([joao, gAzul].map((p) => [p, { nome: p.nome, apelido: p.apelido, cabelo: p.cabelo, figura: null, rig: null }]));
  const aparencia = (j) => ({ nome: j.nome, apelido: undefined, cabelo: { tipo: j.cabelo, cor: CABELOS[j.cor] } });
  function pintarPele(f, pele, gol) {
    if (!img.pele.naturalWidth) return;
    const k = tela(256, 320), x = k.getContext("2d"), de = gol ? 256 : 0;
    x.fillStyle = PELES[pele]; x.fillRect(0, 0, 256, 320);
    x.globalCompositeOperation = "multiply"; x.drawImage(img.pele, de, 0, 256, 320, 0, 0, 256, 320);
    x.globalCompositeOperation = "destination-in"; x.drawImage(img.pele, de, 0, 256, 320, 0, 0, 256, 320);
    f.drawImage(k, 0, 0);
  }
  // o boneco com a pele e o número dele, por cima do uniforme que estiver valendo
  function pintarConvidado(j, base) {
    const c = tela(256, 320), f = c.getContext("2d"), gol = j.posicao === "goleiro";
    f.drawImage(base, 0, 0);
    pintarPele(f, j.pele, gol);
    f.font = "700 22px " + getComputedStyle(document.body).fontFamily; f.textAlign = "center"; f.textBaseline = "middle"; f.lineJoin = "round";
    const [x, y, w] = gol ? [131, 130, 24] : [133, 158, 22];
    f.lineWidth = 5; f.strokeStyle = TINTA; f.strokeText(j.numero, x, y, w); f.fillStyle = "white"; f.fillText(j.numero, x, y, w);
    return c;
  }
  function vestirConvidado() {
    const agora = vestido + "|" + (convidado ? convidado.id + "." + (convidado.versao || 0) : "");
    if (agora === vestirConvidado.feito) return;
    vestirConvidado.feito = agora;
    for (const [p, o] of originais) Object.assign(p, o);
    if (!convidado) return;
    const p = vagaDe(convidado);
    Object.assign(p, aparencia(convidado));
    p.figura = pintarConvidado(convidado, (p.papel === "atacante" && uniformes[p.time]) || img[p.sprite]);
    p.rig = montarRig(p.figura, RIG[p.papel]);
  }

  const VERMELHO = { desenho: "lisa", cores: ["#dc2626"], calcao: "#ffffff", meia: "#dc2626" };
  let vestido = ""; // o que os bonecos estão usando: só remonta quando muda
  function vestir() {
    const minha = !modoTime && convidado && convidado.uniforme; // a roupa do Personalizar veste o time todo
    const agora = modoTime ? [eu.time, meuTime.sigla, rival.sigla].join() : minha ? JSON.stringify(minha) : "";
    if (agora === vestido) { vestirConvidado(); return; }
    vestido = agora;
    const outro = eu.time === "azul" ? "vermelho" : "azul";
    roupas[eu.time] = modoTime ? meuTime : minha || null;
    roupas[outro] = modoTime ? uniformeDoRival() : minha && parecidos(minha, VERMELHO) ? uniformeDoRival(minha, VERMELHO) : null;
    for (const k of ["azul", "vermelho"]) uniformes[k] = roupas[k] ? pintarUniforme(roupas[k]) : null;
    for (const k of ["azul", "vermelho"]) rigs[k] = montarRig(uniformes[k] || img[k], RIG.atacante);
    $("siglas").hidden = $("fim-siglas").hidden = !modoTime;
    for (const id of ["siglas", "fim-siglas"]) {
      const [a, v] = $(id).children;
      a.textContent = (eu.time === "azul" ? meuTime : rival).sigla;
      v.textContent = (eu.time === "azul" ? rival : meuTime).sigla;
    }
    vestirConvidado();
  }

  // mola amortecida: cada membro segue o ângulo-alvo com inércia (balança e passa do ponto)
  function mola(m, alvo, dt, k = 260, c = 20) {
    m.v += (k * (alvo - m.a) - c * m.v) * dt;
    m.a += m.v * dt;
  }

  function animarMembros(p, dt) {
    if (!p.m) p.m = { pernas: [{ a: 0, v: 0 }, { a: 0, v: 0 }], bracos: [{ a: 0, v: 0 }, { a: 0, v: 0 }], fase: 0, corpo: { a: 0, v: 0 } };
    const m = p.m;
    const vel = Math.hypot(p.vx, p.vy);
    const amp = Math.min(1, vel / 230);
    m.fase += dt * (4 + vel * 0.045);
    const sw = Math.sin(m.fase) * amp;
    p.chuteT = Math.max(0, (p.chuteT || 0) - dt);
    p.golpe = p.caido || p.rasteira > 0 || p.chao > 0 ? 0 : Math.max(0, (p.golpe || 0) - dt);

    // pernas: alternadas; perna da frente chuta
    let pA = 0.62 * sw, pB = -0.62 * sw;
    if (p.chuteT > 0) {
      const f = 1 - p.chuteT / 0.32;           // 0 → 1
      pB = f < 0.35 ? 0.7 : -1.25;             // arma para trás e solta para a frente
      pA = 0.15;
    }
    if (p.rasteira > 0 || p.chao > 0) { pA = -0.35; pB = -0.75; } // pernas esticadas para a frente
    if (p.papel === "goleiro" && p.cena && p.cena.giro > 0.5) { const b = Math.sin(estado.t * 16) * 0.12; pA = 0.42 + b; pB = -0.22 - b; } // voando
    mola(m.pernas[0], pA, dt);
    mola(m.pernas[1], pB, dt, p.chuteT > 0 ? 520 : 260, 22);

    // braços: contrários às pernas, um pouco atrasados pela mola
    if (p.papel === "goleiro") {
      animarDefesa(p, dt);
      const g = p.mergulho > 0 && !p.cena.ativa;
      const base = g ? -2.1 : -0.15 + Math.sin(estado.t * 2.2 + p.x) * 0.06;
      mola(m.bracos[0], base + (g ? -0.2 : 0.35 * sw), dt, g ? 420 : 200, 18);
      mola(m.bracos[1], base + (g ? 0 : -0.35 * sw), dt, g ? 420 : 200, 18);
      // corpo estica no mergulho
      mola(m.corpo, g ? -0.6 : 0, dt, 300, 22);
    } else {
      let bA = -0.75 * sw;
      if (p.cartao) bA = -2.7;                 // braço para cima, mostrando o cartão
      else if (p.festa) bA = -2.5 + Math.sin(estado.t * 14 + p.festa) * 0.5;
      else if (p.chuteT > 0) bA = 0.9;              // braço equilibra o chute
      mola(m.bracos[0], bA, dt, 180, 14);
      mola(m.corpo, p.chuteT > 0 ? 0.12 : amp * 0.1, dt, 200, 20);
      const c = poseDaBomba(p);
      if (c) for (const [o, a] of [[m.pernas[0], c.apoio], [m.pernas[1], c.perna], [m.bracos[0], c.braco], [m.corpo, c.giro]]) { o.a = a; o.v = 0; }
    }
  }

  // ---------- cenário ----------
  function prontoImagens() {
    redimensionar();
    for (const k of ["azul", "vermelho", "gAzul", "gVermelho"]) {
      if (img[k].naturalWidth) rigs[k] = montarRig(img[k], k[0] === "g" ? RIG.goleiro : RIG.atacante);
    }
    desenharTimes();
    desenharMenuInicial();
    desenhar();
    desenharCartas();
  }
  // pintado na primeira vez que aparece; trocar de campo joga o anterior fora
  function chaoDaVez(deCima) {
    if (fundos.de !== piso) Object.assign(fundos, { de: piso, lado: null, cima: null });
    const k = deCima ? "cima" : "lado";
    if (!fundos[k]) { fundos[k] = tela(L, ALT); pintarFundo(fundos[k].getContext("2d"), piso, deCima); }
    return fundos[k];
  }
  function pintarEstadio(f, deCima, topo) {
    // céu + arquibancada (faixa de cima)
    f.fillStyle = "#4aa3d8"; f.fillRect(0, 0, L, ALT);
    const arq = img.arquibancada;
    if (deCima) torcidaDeCima(f);
    else if (arq.naturalWidth) {
      // pedaços espelhados, para a emenda não aparecer
      const w = 1130, h = w * arq.naturalHeight / arq.naturalWidth;
      for (let i = 0; i * w < L; i++) {
        const lado = i % 2 ? 1 : -1;
        f.save(); f.translate(i % 2 ? i * w : (i + 1) * w, 0); f.scale(lado, 1);
        f.drawImage(arq, 0, 0, arq.naturalWidth, arq.naturalHeight * 0.62, 0, -h * 0.1, w, h * 0.62);
        f.restore();
      }
    }
    // gramado
    if (img.grama.naturalWidth) {
      f.save();
      f.translate(0, topo);
      f.scale(0.22, 0.22);
      f.fillStyle = f.createPattern(img.grama, "repeat");
      f.fillRect(0, 0, L / 0.22, (ALT - topo) / 0.22);
      f.restore();
    } else {
      f.fillStyle = "#3dae4a"; f.fillRect(0, topo, L, ALT - topo);
    }
    // faixas claras/escuras
    for (let i = 0; i * 80 < L; i++) {
      if (i % 2) { f.fillStyle = "rgba(20,80,30,0.13)"; f.fillRect(i * 80, topo, 80, ALT - topo); }
    }
    // sombra da arquibancada no gramado
    const g = f.createLinearGradient(0, topo, 0, topo + 26);
    g.addColorStop(0, "rgba(0,0,0,0.28)"); g.addColorStop(1, "rgba(0,0,0,0)");
    f.fillStyle = g; f.fillRect(0, topo, L, 26);
  }
  const TOPO = 180; // onde acaba a torcida e começa o chão
  function pintarFundo(f, campo, deCima) {
    CENARIO[campo.id](f, deCima, TOPO);
    // linhas
    f.strokeStyle = campo.linha || "rgba(255,255,255,0.9)"; f.lineWidth = 4;
    f.strokeRect(CAMPO.x1, CAMPO.y1, CAMPO.x2 - CAMPO.x1, CAMPO.y2 - CAMPO.y1);
    f.beginPath(); f.moveTo(CENTRO.x, CAMPO.y1); f.lineTo(CENTRO.x, CAMPO.y2); f.stroke();
    f.beginPath(); const roda = grande ? MAIORES[grande].roda : 1; f.ellipse(CENTRO.x, CENTRO.y, (deCima ? 92 : 110) * roda, (deCima ? 92 : 76) * roda, 0, 0, Math.PI * 2); f.stroke();
    f.fillStyle = campo.linha || "white"; f.beginPath(); f.ellipse(CENTRO.x, CENTRO.y, 5, 4, 0, 0, Math.PI * 2); f.fill();
    f.strokeRect(CAMPO.x1, AREA.y1, AREA.larg, AREA.y2 - AREA.y1);
    f.strokeRect(CAMPO.x2 - AREA.larg, AREA.y1, AREA.larg, AREA.y2 - AREA.y1);
    f.beginPath(); f.ellipse(CAMPO.x1 + 150, MEIO_GOL - RAIO_BOLA, 3, 3, 0, 0, 7); f.ellipse(CAMPO.x2 - 150, MEIO_GOL - RAIO_BOLA, 3, 3, 0, 0, 7); f.fill();
  }

  // ---------- cenários: a torcida em cima (até TOPO) e o chão embaixo, de lado e de cima ----------
  const sorte = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; // sempre o mesmo desenho
  const ROUPAS = ["#2563eb", "#dc2626", "#f5c518", "#7c3aed", "#0f9d4a", "#f07a1c", "#ffffff"];
  function pinta(f, desenho, cor, linha = 3) { // como a forma(), mas no cenário
    f.beginPath(); desenho();
    if (cor) { f.fillStyle = cor; f.fill(); }
    if (linha) { f.lineWidth = linha; f.strokeStyle = "#1a1a1a"; f.lineJoin = f.lineCap = "round"; f.stroke(); }
  }
  // um torcedor da cintura para cima; y é a altura do queixo
  function torcedor(f, x, y, n) {
    const pele = PELES[Math.floor(sorte(n) * 6)], roupa = ROUPAS[Math.floor(sorte(n + 50) * 7)];
    if (sorte(n + 90) < 0.3) for (const l of [-1, 1]) { // braços para cima
      pinta(f, () => f.roundRect(x + l * 17 - 4, y - 20, 8, 30, 4), roupa, 2.5);
      pinta(f, () => f.arc(x + l * 17, y - 22, 5, 0, Math.PI * 2), pele, 2.5);
    }
    pinta(f, () => f.roundRect(x - 15, y - 2, 30, 46, 10), roupa, 2.5);
    pinta(f, () => f.arc(x, y - 11, 12, 0, Math.PI * 2), pele, 2.5);
    pinta(f, () => { f.arc(x, y - 13, 12.5, Math.PI, 0); f.quadraticCurveTo(x, y - 19, x - 12.5, y - 13); }, CABELOS[Math.floor(sorte(n + 20) * 6)], 2.5);
    f.fillStyle = "#1a1a1a"; for (const l of [-1, 1]) { f.beginPath(); f.arc(x + l * 4.5, y - 10, 1.7, 0, 7); f.fill(); }
    f.lineWidth = 2; f.beginPath(); f.arc(x, y - 8, 4.5, 0.3, Math.PI - 0.3); f.stroke();
  }
  function torcedorDeCima(f, x, y, n) {
    pinta(f, () => f.ellipse(x, y, 13, 7, 0, 0, Math.PI * 2), ROUPAS[Math.floor(sorte(n + 50) * 7)], 2);
    pinta(f, () => f.arc(x, y - 1, 7, 0, Math.PI * 2), CABELOS[Math.floor(sorte(n + 20) * 6)], 2);
  }
  // risco quebrado: rachadura no asfalto, no gelo e na rocha
  function rachadura(f, x, y, n, passo) {
    f.beginPath(); f.moveTo(x, y);
    let a = sorte(n) * Math.PI * 2;
    for (let i = 1; i < 6; i++) { a += (sorte(n + i) - 0.5) * 1.5; x += Math.cos(a) * passo; y += Math.sin(a) * passo * 0.6; f.lineTo(x, y); }
    f.stroke();
  }
  function palco(f, topo, treme) {
    const { x1, x2, y2 } = PALCO, borda = (n) => (sorte(n) - 0.5) * treme;
    f.moveTo(x1, topo); f.lineTo(x2, topo);
    for (let y = topo + 40, i = 0; y < y2 - 20; y += 40) f.lineTo(x2 + borda(i++), y);
    for (let x = x2, i = 40; x >= x1; x -= 66) f.lineTo(x, y2 + borda(i++) * 0.2);
    for (let y = y2 - 30, i = 80; y > topo + 20; y -= 40) f.lineTo(x1 + borda(i++), y);
    f.closePath();
  }
  function degrade(f, y1, y2, ...cores) {
    const g = f.createLinearGradient(0, y1, 0, y2);
    cores.forEach((c, i) => g.addColorStop(i / (cores.length - 1), c));
    f.fillStyle = g; f.fillRect(0, y1, L, y2 - y1);
  }
  // quanto o campo da vez é maior que o de sempre: os enfeites do chão se espalham e aumentam na mesma conta
  const aLargo = () => L / 2260, aFundo = () => (ALT - TOPO) / (A - TOPO), quantos = (n) => Math.round(n * aLargo() * aFundo());
  const CENARIO = {
    estadio: pintarEstadio,

    rua(f, deCima, topo) {
      const PAREDES = ["#f2b25c", "#e98074", "#7fc8a9", "#f4e2b8", "#8fb8e8", "#d9a0c8"];
      if (deCima) {
        for (let i = 0; i * 190 < L; i++) { // telhados
          const x = i * 190, cor = ["#c65f3e", "#b5523a", "#9aa3ad", "#cf7a4a"][i % 4];
          pinta(f, () => f.rect(x, -10, 190, 122), cor);
          f.strokeStyle = "rgba(0,0,0,0.18)"; f.lineWidth = 3; for (let k = 1; k < 8; k++) { f.beginPath(); f.moveTo(x + k * 24, 0); f.lineTo(x + k * 24, 110); f.stroke(); }
          pinta(f, () => f.rect(x - 2, 46, 194, 8), "#e9dccb", 2);
        }
        f.fillStyle = "#c9c2b4"; f.fillRect(0, 112, L, 56);
        for (let i = 0; i * 34 < L; i++) if (sorte(i + 7) > 0.15) torcedorDeCima(f, i * 34 + 10, 140 + sorte(i) * 12, i);
        pinta(f, () => f.rect(-5, 162, L + 10, 18), "#e07b54");
      } else {
        degrade(f, 0, topo, "#6ec3f0", "#c9ecfb");
        for (let i = 0; i * 170 < L + 170; i++) { // casas
          const x = i * 170 - 30, w = 150 + sorte(i) * 34, alto = 26 + sorte(i + 9) * 34;
          pinta(f, () => f.rect(x, alto, w, 160), PAREDES[i % 6]);
          if (i % 3 === 1) { // laje com caixa-d'água
            pinta(f, () => f.rect(x - 6, alto - 8, w + 12, 12), "#d9d2c4");
            pinta(f, () => f.roundRect(x + 96, alto - 32, 34, 25, 5), "#3b82c4");
          } else pinta(f, () => { f.moveTo(x - 12, alto + 4); f.lineTo(x + w * 0.5, alto - 32); f.lineTo(x + w + 12, alto + 4); f.closePath(); }, "#b5523a");
          for (const k of [0.2, 0.62]) pinta(f, () => f.rect(x + w * k, alto + 18, 28, 28), sorte(i + k * 9) > 0.5 ? "#fff1b8" : "#4b6b86");
        }
        for (let i = 0; i * 52 < L; i++) if (sorte(i + 3) > 0.14) torcedor(f, i * 52 + 14, 112 + sorte(i) * 6, i);
        // muro com grafite
        pinta(f, () => f.rect(-5, 124, L + 10, 58), "#e6ddd0");
        f.strokeStyle = "rgba(0,0,0,0.1)"; f.lineWidth = 2;
        for (let r = 0; r < 3; r++) { f.beginPath(); f.moveTo(0, 139 + r * 15); f.lineTo(L, 139 + r * 15); f.stroke(); for (let x = r % 2 * 22; x < L; x += 44) { f.beginPath(); f.moveTo(x, 124 + r * 15); f.lineTo(x, 139 + r * 15); f.stroke(); } }
        f.save(); f.beginPath(); f.rect(0, 126, L, 54); f.clip();
        const TINTAS = ["#ec4899", "#22c55e", "#f59e0b", "#3b82f6", "#8b5cf6", "#ef4444", "#06b6d4"];
        for (let i = 0; i * 118 < L; i++) {
          const x = i * 118 + 50 + sorte(i) * 26, y = 154, a = TINTAS[i % 7], b = TINTAS[(i + 3) % 7], tipo = i % 5;
          if (tipo === 0) pinta(f, () => { for (let k = 0; k < 10; k++) { const g = k * Math.PI / 5 - Math.PI / 2, d = k % 2 ? 10 : 23; f.lineTo(x + Math.cos(g) * d, y + Math.sin(g) * d); } f.closePath(); }, a, 4);
          else if (tipo === 1) for (const [r, c] of [[40, a], [30, "#fff7e8"], [21, b]]) pinta(f, () => f.arc(x, 182, r, Math.PI, 0), c, 3.5);
          else if (tipo === 2) { pinta(f, () => f.arc(x, y, 21, 0, Math.PI * 2), "#ffffff", 4); pinta(f, () => { for (let k = 0; k < 5; k++) f.lineTo(x + Math.sin(k * 1.257) * 9, y - Math.cos(k * 1.257) * 9); f.closePath(); }, a, 3); for (let k = 0; k < 5; k++) { f.beginPath(); f.moveTo(x + Math.sin(k * 1.257) * 9, y - Math.cos(k * 1.257) * 9); f.lineTo(x + Math.sin(k * 1.257) * 20, y - Math.cos(k * 1.257) * 20); f.stroke(); } }
          else if (tipo === 3) pinta(f, () => { f.moveTo(x - 40, y + 12); f.lineTo(x - 14, y - 20); f.lineTo(x - 6, y - 2); f.lineTo(x + 14, y - 20); f.lineTo(x + 10, y - 2); f.lineTo(x + 40, y - 12); f.lineTo(x + 12, y + 20); f.lineTo(x + 4, y + 4); f.lineTo(x - 16, y + 20); f.lineTo(x - 14, y + 6); f.closePath(); }, a, 4);
          else { pinta(f, () => { f.moveTo(x, y + 20); f.bezierCurveTo(x - 44, y - 8, x - 18, y - 32, x, y - 10); f.bezierCurveTo(x + 18, y - 32, x + 44, y - 8, x, y + 20); }, a, 4); }
        }
        f.restore();
      }
      // asfalto
      f.fillStyle = "#737a84"; f.fillRect(0, topo, L, ALT - topo);
      for (let i = 0; i < quantos(2600); i++) { f.fillStyle = i % 2 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.13)"; f.fillRect(sorte(i) * L, topo + sorte(i + 5000) * (ALT - topo), 3, 2.4); }
      for (let i = 0; i < quantos(9); i++) { f.fillStyle = "rgba(40,44,52,0.22)"; f.beginPath(); f.roundRect(260 + i * 205 / aFundo() + sorte(i) * 60, 220 + sorte(i + 30) * 340 * aFundo(), 90 + sorte(i + 60) * 60, 44 + sorte(i + 80) * 26, 10); f.fill(); }
      f.strokeStyle = "rgba(30,34,40,0.45)"; f.lineWidth = 2.5; for (let i = 0; i < quantos(16); i++) rachadura(f, 250 + i * 118 / aFundo(), 215 + sorte(i + 200) * 400 * aFundo(), i * 11, 20);
      for (const [x, y] of [[760, ALT - 80], [L - 730, 262]]) { pinta(f, () => f.ellipse(x, y, 27, deCima ? 27 : 17, 0, 0, Math.PI * 2), "#575d66", 2.5); f.lineWidth = 2; for (const k of [-9, 0, 9]) { f.beginPath(); f.moveTo(x - 16, y + k * (deCima ? 1 : 0.6)); f.lineTo(x + 16, y + k * (deCima ? 1 : 0.6)); f.stroke(); } }
      // calçada dos lados e meio-fio embaixo
      for (const [x, w] of [[0, PALCO.x1], [PALCO.x2, L - PALCO.x2]]) {
        f.fillStyle = "#cdc6b8"; f.fillRect(x, topo, w, ALT - topo);
        f.strokeStyle = "rgba(0,0,0,0.13)"; f.lineWidth = 2; for (let k = 0; k * 42 < ALT - topo; k++) { f.beginPath(); f.moveTo(x, topo + k * 42); f.lineTo(x + w, topo + k * 42); f.stroke(); } for (let k = 1; k * 52 < w; k++) { f.beginPath(); f.moveTo(x + k * 52, topo); f.lineTo(x + k * 52, ALT); f.stroke(); }
        pinta(f, () => f.rect(x ? x - 5 : w - 5, topo, 10, ALT), "#e8e3d8", 2);
      }
      pinta(f, () => f.rect(-5, ALT - 9, L + 10, 20), "#e8e3d8", 2.5);
      const g = f.createLinearGradient(0, topo, 0, topo + 26);
      g.addColorStop(0, "rgba(0,0,0,0.3)"); g.addColorStop(1, "rgba(0,0,0,0)"); f.fillStyle = g; f.fillRect(0, topo, L, 26);
    },

    gelo(f, deCima, topo) {
      const pinheiro = (x, y, k) => {
        if (deCima) { for (const [r, c] of [[30, "#2f7d5b"], [20, "#3f9a70"], [10, "#eef8ff"]]) pinta(f, () => { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = i % 2 ? r * 0.72 : r; f.lineTo(x + Math.cos(a) * d * k, y + Math.sin(a) * d * k); } f.closePath(); }, c, 2.5); return; }
        pinta(f, () => f.rect(x - 5 * k, y - 12 * k, 10 * k, 14 * k), "#7a4a2a", 2.5);
        for (let i = 0; i < 3; i++) { const b = y - 10 * k - i * 24 * k, w = (36 - i * 8) * k; pinta(f, () => { f.moveTo(x - w, b); f.lineTo(x, b - 42 * k); f.lineTo(x + w, b); f.closePath(); }, "#2f7d5b", 2.5); pinta(f, () => { f.moveTo(x - w * 0.42, b - 25 * k); f.lineTo(x, b - 42 * k); f.lineTo(x + w * 0.42, b - 25 * k); f.quadraticCurveTo(x, b - 17 * k, x - w * 0.42, b - 25 * k); }, "#ffffff", 2); }
      };
      if (deCima) {
        f.fillStyle = "#eaf5fc"; f.fillRect(0, 0, L, topo + 4);
        for (let i = 0; i < 40 * aLargo(); i++) { f.fillStyle = "rgba(150,195,225,0.25)"; f.beginPath(); f.ellipse(sorte(i) * L, sorte(i + 60) * 150, 60, 16, 0, 0, 7); f.fill(); }
        for (let i = 0; i * 108 < L; i++) pinheiro(i * 108 + sorte(i) * 40, 30 + sorte(i + 5) * 22, 0.9);
        for (let r = 0; r < 2; r++) for (let i = 0; i * 38 < L; i++) if (sorte(i + r * 70) > 0.2) torcedorDeCima(f, i * 38 + r * 18, 108 + r * 34, i + r * 100);
      } else {
        degrade(f, 0, topo, "#7fc4ee", "#e3f4fd");
        for (let i = 0; i * 290 < L + 60; i++) { // montanhas com neve
          const x = i * 290 - 40 + sorte(i) * 60, h = 100 + sorte(i + 4) * 46, w = 180;
          pinta(f, () => { f.moveTo(x - w, 160); f.lineTo(x, 160 - h); f.lineTo(x + w, 160); f.closePath(); }, i % 2 ? "#8fb3cf" : "#7da5c4");
          pinta(f, () => { const q = 0.36; f.moveTo(x - w * q, 160 - h * (1 - q)); f.lineTo(x, 160 - h); f.lineTo(x + w * q, 160 - h * (1 - q)); f.lineTo(x + w * 0.17, 160 - h * 0.72); f.lineTo(x, 160 - h * 0.58); f.lineTo(x - w * 0.17, 160 - h * 0.72); f.closePath(); }, "#ffffff", 2.5);
        }
        for (let i = 0; i * 150 < L; i++) pinheiro(i * 150 + sorte(i + 2) * 70, 142, 0.8);
        for (let i = 0; i * 48 < L; i++) if (sorte(i + 33) > 0.12) {
          torcedor(f, i * 48 + 10, 134 + sorte(i) * 7, i + 300);
          pinta(f, () => f.roundRect(i * 48 - 3, 133 + sorte(i) * 7, 26, 8, 4), ROUPAS[(i * 3 + 1) % 7], 2.5); // cachecol
        }
        pinta(f, () => { f.moveTo(-10, topo + 10); f.lineTo(-10, 160); for (let x = 0; x <= L; x += 70) f.quadraticCurveTo(x + 35, 146 + sorte(x) * 8, x + 70, 160); f.lineTo(L + 80, topo + 10); f.closePath(); }, "#ffffff"); // barranco de neve
      }
      // gelo
      degrade(f, topo, ALT, "#a5d6ee", "#c4e8f7", "#a9daf0");
      f.save(); f.beginPath(); f.rect(0, topo, L, ALT - topo); f.clip();
      for (let i = 0; i < 26 * aLargo(); i++) { const x = sorte(i + 7) * L, w = 16 + sorte(i) * 60; f.fillStyle = "rgba(255,255,255,0.22)"; f.beginPath(); f.moveTo(x, topo); f.lineTo(x + w, topo); f.lineTo(x + w - 260, ALT); f.lineTo(x - 260, ALT); f.closePath(); f.fill(); }
      f.strokeStyle = "rgba(255,255,255,0.7)"; f.lineWidth = 2; for (let i = 0; i < quantos(60); i++) { const x = 230 + sorte(i + 40) * (L - 480), y = 215 + sorte(i + 90) * 430 * aFundo(); f.beginPath(); f.arc(x, y, 40 + sorte(i) * 90, sorte(i + 3) * 6, sorte(i + 3) * 6 + 0.7); f.stroke(); }
      f.strokeStyle = "rgba(70,130,170,0.4)"; f.lineWidth = 2; for (let i = 0; i < quantos(13); i++) rachadura(f, 260 + i * 140 / aFundo(), 220 + sorte(i + 150) * 400 * aFundo(), i * 17 + 3, 26);
      f.restore();
      // neve em volta
      const neve = (x, l) => { pinta(f, () => { f.moveTo(x - l * 400, topo); f.lineTo(x, topo); for (let y = topo, i = 0; y < ALT; y += 50) f.quadraticCurveTo(x + l * (12 + sorte(i++ + x) * 18), y + 25, x, y + 50); f.lineTo(x - l * 400, ALT + 60); f.closePath(); }, "#f4faff"); };
      neve(PALCO.x1 - 6, 1); neve(PALCO.x2 + 6, -1);
      for (const [x, y] of [[70, 300], [128, ALT - 150], [L - 70, 270], [L - 120, ALT - 200]]) pinheiro(x, y, 1.15);
      f.fillStyle = "#f4faff"; f.fillRect(0, ALT - 7, L, 10);
      const g = f.createLinearGradient(0, topo, 0, topo + 22);
      g.addColorStop(0, "rgba(40,90,130,0.3)"); g.addColorStop(1, "rgba(40,90,130,0)"); f.fillStyle = g; f.fillRect(0, topo, L, 22);
    },

    vulcao(f, deCima, topo) {
      const lavaEm = (y1, y2) => { // lava com crosta escura
        degrade(f, y1, y2, "#e2461a", "#f07a1c", "#e2461a");
        for (let i = 0; i < quantos(260); i++) { const x = sorte(i + 11) * L, y = y1 + sorte(i + 400) * (y2 - y1); f.fillStyle = i % 3 ? "rgba(255,200,60,0.6)" : "rgba(110,28,14,0.65)"; f.beginPath(); f.ellipse(x, y, 10 + sorte(i) * 26, 4 + sorte(i + 1) * 7, 0, 0, 7); f.fill(); }
      };
      if (deCima) {
        lavaEm(0, 74);
        pinta(f, () => { f.moveTo(-10, topo + 10); f.lineTo(-10, 60); for (let x = 0, i = 0; x <= L + 60; x += 60) f.lineTo(x, 56 + sorte(i++) * 22); f.lineTo(L + 60, topo + 10); f.closePath(); }, "#4d3d40");
        for (let r = 0; r < 2; r++) for (let i = 0; i * 38 < L; i++) if (sorte(i + r * 70 + 9) > 0.2) torcedorDeCima(f, i * 38 + r * 18, 106 + r * 36, i + r * 100);
      } else {
        degrade(f, 0, topo, "#33203f", "#8a3440", "#ee8440");
        for (const [x, h, w] of [[330, 128, 250], [860, 92, 190], [1230, 150, 300], [1730, 104, 210], [2120, 134, 240], ...(grande ? [[2560, 118, 230], [2960, 146, 270], [3330, 100, 200]] : [])]) {
          for (let k = 0; k < 4; k++) { f.fillStyle = `rgba(60,45,60,${0.75 - k * 0.15})`; f.beginPath(); f.arc(x + k * 22 - 10, 160 - h - 10 - k * 13, 20 + k * 6, 0, 7); f.fill(); }
          pinta(f, () => { f.moveTo(x - w, 175); f.quadraticCurveTo(x - 60, 150, x - 32, 160 - h); f.lineTo(x + 32, 160 - h); f.quadraticCurveTo(x + 60, 150, x + w, 175); f.closePath(); }, "#5a444a");
          pinta(f, () => { f.moveTo(x - 32, 160 - h); f.lineTo(x + 32, 160 - h); f.lineTo(x + 24, 176 - h); f.lineTo(x + 26, 200 - h); f.lineTo(x + 12, 184 - h); f.lineTo(x + 4, 222 - h); f.lineTo(x - 8, 184 - h); f.lineTo(x - 22, 206 - h); f.closePath(); }, "#f07a1c", 2.5);
        }
        for (let i = 0; i * 48 < L; i++) if (sorte(i + 61) > 0.12) torcedor(f, i * 48 + 14, 132 + sorte(i) * 8, i + 500);
        pinta(f, () => { f.moveTo(-10, topo + 10); f.lineTo(-10, 152); for (let x = 0, i = 0; x <= L + 40; x += 44) f.lineTo(x, 148 + sorte(i++ + 700) * 14); f.lineTo(L + 60, topo + 10); f.closePath(); }, "#4d3d40");
      }
      lavaEm(topo, ALT);
      // rocha
      pinta(f, () => { f.save(); f.translate(0, 7); palco(f, topo - 8, 34); f.restore(); }, "#2e2226", 5);
      pinta(f, () => palco(f, topo - 4, 34), "#75625f", 4);
      f.save(); f.beginPath(); palco(f, topo - 4, 34); f.clip();
      for (let i = 0; i < quantos(90); i++) { f.fillStyle = i % 2 ? "rgba(40,28,32,0.17)" : "rgba(255,235,220,0.08)"; f.beginPath(); f.ellipse(200 + sorte(i + 21) * (L - 400), topo + sorte(i + 321) * 480 * aFundo(), 26 + sorte(i) * 50, 10 + sorte(i + 2) * 18, 0, 0, 7); f.fill(); }
      f.strokeStyle = "rgba(35,22,26,0.55)"; f.lineWidth = 4; for (let i = 0; i < quantos(26); i++) rachadura(f, 230 + i * 72 / aFundo(), 205 + sorte(i + 510) * 430 * aFundo(), i * 13 + 1, 22);
      f.strokeStyle = "#e8602a"; f.lineWidth = 2; for (let i = 0; i < quantos(26); i += 3) rachadura(f, 230 + i * 72 / aFundo(), 205 + sorte(i + 510) * 430 * aFundo(), i * 13 + 1, 22);
      const g = f.createLinearGradient(0, topo, 0, topo + 26);
      g.addColorStop(0, "rgba(0,0,0,0.4)"); g.addColorStop(1, "rgba(0,0,0,0)"); f.fillStyle = g; f.fillRect(0, topo, L, 26);
      f.restore();
    },

    mar(f, deCima, topo) {
      const ondinhas = (y1, y2, n) => { f.strokeStyle = "rgba(255,255,255,0.5)"; f.lineWidth = 2.5; f.lineCap = "round"; for (let i = 0; i < n; i++) { const x = sorte(i + 31) * L, y = y1 + sorte(i + 230) * (y2 - y1); f.beginPath(); f.moveTo(x, y); f.quadraticCurveTo(x + 9, y - 6, x + 18, y); f.quadraticCurveTo(x + 27, y - 6, x + 36, y); f.stroke(); } };
      const CASCOS = ["#e2483d", "#f5c518", "#ffffff", "#2f9e6e", "#f07a1c", "#8b5cf6"];
      if (deCima) {
        degrade(f, 0, ALT, "#1c86c4", "#2ba6dc", "#1c86c4"); ondinhas(0, topo, 70 * aLargo());
        for (let r = 0; r < 2; r++) for (let i = 0; i * 236 < L + 200; i++) { // barcos
          const x = i * 236 + r * 118 - 30 + sorte(i + r * 9) * 24, y = 46 + r * 78, k = i + r * 40;
          pinta(f, () => { f.moveTo(x - 92, y - 24); f.lineTo(x + 50, y - 26); f.quadraticCurveTo(x + 88, y - 16, x + 104, y); f.quadraticCurveTo(x + 88, y + 16, x + 50, y + 26); f.lineTo(x - 92, y + 24); f.closePath(); }, CASCOS[k % 6]);
          pinta(f, () => f.roundRect(x - 82, y - 16, 134, 32, 8), "#d9b27a", 2);
          for (let j = 0; j < 4; j++) torcedorDeCima(f, x - 62 + j * 32, y + (j % 2 ? 6 : -4), k * 5 + j);
        }
      } else {
        degrade(f, 0, 76, "#5cb8ee", "#d4f1fc");
        pinta(f, () => f.arc(1620, 34, 24, 0, Math.PI * 2), "#ffd84d");
        for (const [x, y, k] of [[210, 34, 1], [640, 24, 0.8], [1010, 40, 1.1], [1390, 26, 0.9], [1960, 36, 1.1], ...(grande ? [[2350, 28, 0.9], [2760, 40, 1.1], [3150, 26, 0.8]] : [])]) pinta(f, () => { f.moveTo(x - 46 * k, y + 14 * k); f.bezierCurveTo(x - 70 * k, y - 8 * k, x - 30 * k, y - 22 * k, x - 18 * k, y - 10 * k); f.bezierCurveTo(x - 4 * k, y - 34 * k, x + 34 * k, y - 24 * k, x + 30 * k, y - 6 * k); f.bezierCurveTo(x + 64 * k, y - 10 * k, x + 62 * k, y + 14 * k, x + 44 * k, y + 14 * k); f.closePath(); }, "#ffffff", 2.5);
        degrade(f, 76, ALT, "#3fb2e4", "#1c86c4", "#1c86c4"); f.strokeStyle = "#1a1a1a"; f.lineWidth = 2; f.beginPath(); f.moveTo(0, 76); f.lineTo(L, 76); f.stroke();
        ondinhas(88, topo, 60 * aLargo());
        for (let i = 0; i * 236 < L + 200; i++) { // barcos com a torcida
          const x = i * 236 + sorte(i) * 26, y = 150 + sorte(i + 4) * 8;
          pinta(f, () => f.rect(x - 4, y - 104, 7, 90), "#a9713f", 2.5);
          pinta(f, () => { f.moveTo(x + 3, y - 102); f.quadraticCurveTo(x + 24, y - 104, x + 46, y - 92); f.quadraticCurveTo(x + 24, y - 82, x + 3, y - 80); f.closePath(); }, CASCOS[(i + 2) % 6], 2.5);
          for (let j = 0; j < 4; j++) torcedor(f, x - 66 + j * 44, y - 18 + sorte(i * 4 + j) * 5, i * 5 + j + 800);
          pinta(f, () => { f.moveTo(x - 104, y - 10); f.lineTo(x + 108, y - 10); f.quadraticCurveTo(x + 94, y + 24, x + 70, y + 30); f.lineTo(x - 78, y + 30); f.quadraticCurveTo(x - 98, y + 18, x - 104, y - 10); f.closePath(); }, CASCOS[i % 6]);
          pinta(f, () => f.rect(x - 100, y - 1, 203, 6), i % 6 === 2 ? "#2563eb" : "#ffffff", 0);
        }
      }
      ondinhas(topo + 10, ALT, quantos(130));
      // plataforma de madeira, com sombra na água e boias em volta
      const { x1, x2, y2 } = PALCO;
      f.fillStyle = "rgba(6,50,90,0.35)"; f.beginPath(); f.roundRect(x1 - 14, topo, x2 - x1 + 28, ALT - topo + 10, 14); f.fill();
      pinta(f, () => f.roundRect(x1, topo + 2, x2 - x1, y2 - topo - 2, 8), "#cf9f63", 4);
      f.save(); f.beginPath(); f.roundRect(x1, topo + 2, x2 - x1, y2 - topo - 2, 8); f.clip();
      for (let r = 0; r * 32 < ALT - topo + 10; r++) {
        const y = topo + 2 + r * 32;
        f.fillStyle = r % 2 ? "rgba(120,72,30,0.14)" : "rgba(255,240,210,0.10)"; f.fillRect(x1, y, x2 - x1, 32);
        f.strokeStyle = "rgba(90,52,20,0.45)"; f.lineWidth = 2.5; f.beginPath(); f.moveTo(x1, y); f.lineTo(x2, y); f.stroke();
        for (let x = x1 + 60 + sorte(r) * 200; x < x2; x += 260) { f.beginPath(); f.moveTo(x, y); f.lineTo(x, y + 32); f.stroke(); f.fillStyle = "rgba(70,40,16,0.5)"; for (const [a, b] of [[-7, 8], [7, 8], [-7, 24], [7, 24]]) { f.beginPath(); f.arc(x + a, y + b, 1.8, 0, 7); f.fill(); } }
      }
      f.restore();
      for (let y = topo + 24, i = 0; y < y2; y += 46, i++) for (const x of [x1, x2]) pinta(f, () => f.ellipse(x, y, 13, 17, 0, 0, Math.PI * 2), i % 2 ? "#ffffff" : "#f0562e", 3);
    },
  };

  // ---------- desenho dos perigos e do que se mexe em volta ----------
  function contornoPoca(q, k) { // borda ondulada, dentro da elipse que vale
    for (let i = 0; i <= 20; i++) {
      const a = i / 20 * Math.PI * 2, r = k * (0.95 + 0.05 * Math.sin(a * 3 + q.forma + estado.t * 1.4));
      ctx.lineTo(q.x + Math.cos(a) * LAVA.rx * r, q.y + Math.sin(a) * LAVA.ry * r);
    }
    ctx.closePath();
  }
  // bolha de sabão grande: transparente no meio, borda clara e dois brilhos; treme de leve
  function bolha(x, y, r, fase) {
    const a = 1 + Math.sin(estado.t * 6 + fase) * 0.035, rx = r * a, ry = r * (2 - a);
    ctx.save();
    const tinta = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
    tinta.addColorStop(0, "rgba(190,235,255,0.10)"); tinta.addColorStop(1, "rgba(150,220,255,0.55)");
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = tinta; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = "#1663b5"; ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = "#e6f8ff"; ctx.stroke();
    ctx.lineCap = "round"; ctx.lineWidth = Math.max(2.5, r * 0.1); ctx.strokeStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.72, ry * 0.72, 0, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x + rx * 0.45, y + ry * 0.45, r * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // o meio e o tamanho da bolha que envolve alguém, nas duas visões
  function centroBolha(p) {
    const cao = p.bicho.tipo === "cao", k = cao ? (p.papel === "goleiro" ? 1.35 : 1.15) : 1.12, alto = alturaPreso(p);
    return cima() ? { x: p.x, y: p.y - 12 - alto * 0.4, r: (cao ? 56 : 46) * k } : { x: p.x, y: p.y - alto - 38 * k, r: (cao ? 58 : 52) * k };
  }
  function bolhaEmVolta(p) {
    const t = tempoPreso(p), c = centroBolha(p);
    if (t < BOLHA.sobe + BOLHA.flutua) bolha(c.x + Math.sin(t * 5) * 3, c.y, c.r * Math.min(1, 0.75 + t), p.x);
  }
  function desenharEstalos() {
    ctx.save(); ctx.lineCap = "round";
    for (const e of estalos) {
      const v = e.t / ESTALO, r = e.r * (1 + v * 0.45);
      ctx.globalAlpha = 1 - v * v;
      for (let i = 0; i < 4; i++) { // o que sobra da película
        const a = i * Math.PI / 2 + 0.5;
        for (const [cor, larg] of [["#1f86cf", 4], ["#d3f1ff", 2]]) { ctx.strokeStyle = cor; ctx.lineWidth = larg * (1 - v * 0.5); ctx.beginPath(); ctx.arc(e.x, e.y, r, a, a + 0.85 - v * 0.45); ctx.stroke(); }
      }
      ctx.fillStyle = "#38a5ea";
      for (let i = 0; i < 10; i++) { // gotas para fora, caindo
        const a = i / 10 * Math.PI * 2 + 0.2, d = e.r * (0.95 + v * (0.6 + (i % 3) * 0.18)), tam = (i % 2 ? 4.5 : 6) * (1 - v * 0.45);
        const x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d + v * v * 46;
        ctx.beginPath(); ctx.arc(x, y, tam, 0, Math.PI * 2); ctx.moveTo(x - tam * 0.9, y - tam * 0.4); ctx.lineTo(x - Math.cos(a) * tam * 2, y - Math.sin(a) * tam * 2); ctx.lineTo(x + tam * 0.9, y - tam * 0.4); ctx.fill();
      }
    }
    ctx.restore();
  }
  function desenharBolhaNoChao(q) {
    const aviso = Math.min(1, q.t / LAVA.aviso), some = limitar((q.t - LAVA.aviso - LAVA.dura) / LAVA.esfria, 0, 1);
    ctx.save(); ctx.globalAlpha = (0.35 + aviso * 0.65) * (1 - some);
    // a poça d'água marca o tamanho que vale
    ctx.beginPath(); contornoPoca(q, 0.45 + aviso * 0.55); ctx.fillStyle = "rgba(30,120,200,0.55)"; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = "#e6f8ff"; ctx.stroke();
    if (q.t < LAVA.aviso) { // enchendo: bolhinhas e a bolha que cresce
      for (let i = 0; i < 5; i++) { const v = (estado.t * 0.9 + i * 0.21) % 1, a = q.forma + i * 1.3; bolha(q.x + Math.cos(a) * 40, q.y + Math.sin(a) * 18 - v * 22, 4 + v * 5, i); }
      bolha(q.x, q.y - 26 * aviso, 40 * aviso, q.forma);
    } else bolha(q.x, q.y - 34 - some * 20, 50 * (1 + some * 0.4), q.forma);
    ctx.restore();
  }
  function desenharPoca(q) {
    if (q.bolha) { desenharBolhaNoChao(q); return; }
    if (q.t < LAVA.aviso) { // esquenta por baixo: o brilho cresce sem piscar
      const v = q.t / LAVA.aviso;
      ctx.save(); ctx.globalAlpha = 0.25 + v * 0.6;
      ctx.beginPath(); contornoPoca(q, 0.55 + v * 0.45); ctx.fillStyle = "#c2411c"; ctx.fill();
      ctx.beginPath(); contornoPoca(q, 0.2 + v * 0.45); ctx.fillStyle = "#f07a1c"; ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = "#2e2226"; ctx.lineWidth = 3; ctx.lineCap = "round";
      for (let i = 0; i < 6; i++) { const a = q.forma + i * 1.05, r = 0.25 + v * 0.7; ctx.beginPath(); ctx.moveTo(q.x + Math.cos(a) * 8, q.y + Math.sin(a) * 5); ctx.lineTo(q.x + Math.cos(a + 0.25) * LAVA.rx * r * 0.55, q.y + Math.sin(a + 0.25) * LAVA.ry * r * 0.55); ctx.lineTo(q.x + Math.cos(a) * LAVA.rx * r, q.y + Math.sin(a) * LAVA.ry * r); ctx.stroke(); }
      ctx.restore();
      return;
    }
    const some = limitar((q.t - LAVA.aviso - LAVA.dura) / LAVA.esfria, 0, 1);
    ctx.save(); ctx.globalAlpha = 1 - some;
    forma(() => contornoPoca(q, 1), "#8f2412", 4);
    ctx.beginPath(); contornoPoca(q, 0.86); ctx.fillStyle = "#e8541c"; ctx.fill();
    ctx.beginPath(); contornoPoca(q, 0.55); ctx.fillStyle = "#f59a23"; ctx.fill();
    for (let i = 0; i < 3; i++) { // bolhas
      const v = (estado.t * 0.7 + i * 0.37 + q.forma) % 1, a = q.forma + i * 2.1;
      ctx.globalAlpha = (1 - some) * (1 - v * v); ctx.fillStyle = "#ffe08a";
      ctx.beginPath(); ctx.arc(q.x + Math.cos(a) * 30, q.y + Math.sin(a) * 14, 2 + v * 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function desenharOnda() {
    const d = onda.dir, y1 = TOPO - 6, y2 = ALT + 10;
    const lado = (recuo, fora) => { for (let y = y1; y <= y2; y += 14) ctx.lineTo(crista(y) - d * recuo + d * fora * Math.abs(Math.sin(y / 23 + estado.t * 2)), y); };
    const faixa = (de, ate, cor) => { ctx.beginPath(); lado(de, 9); for (let y = y2; y >= y1; y -= 14) ctx.lineTo(crista(y) - d * ate, y); ctx.closePath(); ctx.fillStyle = cor; ctx.fill(); };
    faixa(0, ONDA.larg, "rgba(70,180,232,0.5)");
    faixa(0, 70, "rgba(38,140,205,0.55)");
    faixa(0, 24, "#ffffff");
    ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = TINTA; ctx.beginPath(); lado(0, 9); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 4;
    for (const r of [92, 132]) { ctx.beginPath(); lado(r, 12); ctx.stroke(); }
  }
  function desenharPerigos() {
    if (piso.lava) {
      for (let i = 0; i < 12; i++) { // bolhas na lava em volta do campo
        const v = (estado.t * 0.45 + sorte(i)) % 1, x = (i % 2 ? PALCO.x2 + 34 : 10) + sorte(i + 8) * 160, y = 210 + sorte(i + 30) * (ALT - 240);
        ctx.globalAlpha = 1 - v * v; ctx.fillStyle = "#ffe08a"; ctx.beginPath(); ctx.arc(x, y, 3 + v * 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (estado.tela !== "inicio") for (const q of pocas) desenharPoca(q);
    if (piso.onda && onda.ativa && estado.tela !== "inicio") desenharOnda();
  }
  // arquibancada de cima: degraus com as cabeças enfileiradas
  function torcidaDeCima(f) {
    for (let i = 0; i < 6; i++) {
      const y = i * 30;
      f.fillStyle = i % 2 ? "#7d8694" : "#8d96a4"; f.fillRect(0, y, L, 30);
      f.fillStyle = "rgba(0,0,0,0.25)"; f.fillRect(0, y + 27, L, 3);
      for (let k = 0; k * 33 < L; k++) {
        const n = (k * 7 + i * 13 + k * i * 3) % 31, x = k * 33 + (i % 2) * 16 + n % 5;
        if (n % 9 === 4) continue; // lugar vazio
        f.lineWidth = 2; f.strokeStyle = "#1a1a1a";
        f.fillStyle = ROUPAS[n % 7]; f.beginPath(); f.ellipse(x, y + 15, 13, 7, 0, 0, Math.PI * 2); f.fill(); f.stroke();
        f.fillStyle = CABELOS[n % 6]; f.beginPath(); f.arc(x, y + 14, 7, 0, Math.PI * 2); f.fill(); f.stroke();
      }
    }
  }

  // gol visto de cima: as duas traves na linha, o travessão entre elas e a rede reta para trás
  function desenharGol(lado) {
    const y1 = VAO.alto - VAO.ferro / 2, y2 = VAO.baixo + VAO.ferro / 2, f = FUNDO_GOL;
    const teto = 36; // até aqui a rede é o teto; depois ela desce até o chão
    ctx.save();
    ctx.translate(lado === "direita" ? CAMPO.x2 : CAMPO.x1, 0);
    if (lado === "esquerda") ctx.scale(-1, 1);
    ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(0, y1, f, y2 - y1);
    // malha
    ctx.beginPath();
    for (let x = 12; x < f; x += 12) { ctx.moveTo(x, y1); ctx.lineTo(x, y2); }
    const n = Math.round((y2 - y1) / 12);
    for (let i = 1; i < n; i++) { const y = y1 + (y2 - y1) * i / n; ctx.moveTo(0, y); ctx.lineTo(f, y); }
    ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fillRect(0, y1, teto, y2 - y1);
    // armação: contorno escuro por baixo e branco por cima
    ctx.lineCap = ctx.lineJoin = "round";
    const barra = (larg, desenho) => {
      for (const [cor, l] of [[TINTA, larg + 5], ["#ffffff", larg]]) {
        ctx.beginPath(); desenho(); ctx.strokeStyle = cor; ctx.lineWidth = l; ctx.stroke();
      }
    };
    barra(4, () => { ctx.moveTo(0, y1); ctx.lineTo(f, y1); ctx.lineTo(f, y2); ctx.lineTo(0, y2); });
    barra(9, () => { ctx.moveTo(0, y1); ctx.lineTo(0, y2); });
    for (const y of [y1, y2]) forma(() => ctx.arc(0, y, 9, 0, Math.PI * 2), "#ffffff");
    ctx.restore();
  }

  // ---------- física ----------
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function mover(p, ax, ay, vel, dt) {
    vel *= RITMO[p.posicao] || 1;
    const m = Math.hypot(ax, ay);
    if (m > 1) { ax /= m; ay /= m; }
    // aceleração suave
    const k = 1 - Math.exp(-piso.pe * dt);
    p.vx += (ax * vel - p.vx) * k;
    p.vy += (ay * vel - p.vy) * k;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.x = limitar(p.x, CAMPO.x1 - 20, CAMPO.x2 + 20);
    p.y = limitar(p.y, CAMPO.y1, CAMPO.y2 + 6);
    if (Math.abs(p.vx) > 15) p.dir = p.vx > 0 ? 1 : -1;
    const sp = Math.hypot(p.vx, p.vy);
    p.passo += sp * dt * 0.06;
    if (sp < 10) p.passo = 0;
  }

  // rasteiro: chute baixo, que não sobe acima do travessão
  function chutar(p, dx, dy, forca, rasteiro) {
    const m = Math.hypot(dx, dy) || 1;
    const v = 380 + 560 * forca;
    bola.vx = dx / m * v; bola.vy = dy / m * v;
    bola.vz = rasteiro ? 80 + 60 * forca : 120 + 260 * forca;
    bola.dono = null; bola.livreDe = p; bola.livreT = 0.35; bola.recebe = null; bola.curva = null; bola.bike = false; bola.cai = null;
    p.chuteT = 0.32;
    Som.tocar("chute");
  }

  // curva: solta o chute com o direcional para cima ou para baixo e a bola abre para aquele lado, por fora, antes de voltar.
  // Ela sempre termina na mira; quem se engana é o goleiro, que lê a direção do momento
  const CURVA = { aponta: 0.5, perto: 170, abre: 0.12, maior: 85, vida: 0.3 };
  function aberturaDaCurva(e, dx, dy) { // quanto a bola se afasta da reta no meio do caminho; 0 é chute reto
    if (Math.abs(e.y) < CURVA.aponta || Math.abs(dx) < CURVA.perto) return 0;
    const lado = e.y < 0 ? -1 : 1, meio = bola.y + dy / 2, cabe = lado > 0 ? CAMPO.y2 - 14 - meio : meio - CAMPO.y1 - 16;
    const canto = limitar(((bola.y + dy - MEIO_GOL) * lado - 45) / 45, 0, 1); // só no canto: no meio do gol a curva levaria o goleiro para a bola
    return lado * canto * limitar(Math.abs(dx) * CURVA.abre, 0, Math.min(CURVA.maior, Math.max(0, cabe)));
  }
  function darCurva(dx, dy, abre) {
    bola.curva = { x: bola.x, y: bola.y, dx, dy, abre, vx: bola.vx, vy: bola.vy };
    inclinarCurva(bola.curva, 0);
  }
  function inclinarCurva(c, s) { c.vx = bola.vx; c.vy = bola.vy = bola.vx * (c.dy + c.abre * 4 * (1 - 2 * s)) / c.dx; }
  function seguirCurva() {
    const c = bola.curva, s = (bola.x - c.x) / c.dx;
    if (s >= 1) { bola.curva = null; return; }
    bola.y = c.y + c.dy * s + c.abre * 4 * s * (1 - s);
    inclinarCurva(c, s);
    bola.giro += Math.sign(c.abre) * 0.25;
    rastro.push({ x: bola.x, y: bola.y - RAIO_BOLA - bola.z, vida: CURVA.vida, leve: true });
  }

  // cavadinha: toque rápido no chute, perto do gol e com a mira na tela. A bola sobe devagar e cai em cima da linha.
  // O goleiro pode cair antes da hora para o outro lado; se não cair, segura fácil
  const CAVADINHA = { toque: 0.35, longe: 420, engana: 0.7, esperto: 0.25, tomba: 330 };
  function cavar(p, dx, dy) {
    chutar(p, dx, dy, 0, true);
    const voo = limitar(Math.abs(dx) / 380, 0.62, 0.95), a = piso.atrito, k = a / (1 - Math.exp(-a * voo));
    bola.vx = dx * k; bola.vy = dy * k; bola.vz = 450 * voo;
    const g = p.time === "azul" ? gVermelho : gAzul;
    if (g === eu || g.brilho > 0 || g.levado || foraDaArea(g) || Math.random() > CAVADINHA.engana - CAVADINHA.esperto * aperto()) return;
    g.enganado = voo + 0.15; g.mergulho = 0.5;
    const alvo = bola.y + dy + 28 - g.y; // cai para o lado que tem mais gol, longe de onde a bola vai
    g.vy = (Math.abs(alvo) > 25 ? -Math.sign(alvo) : g.y > MEIO_GOL + 28 ? -1 : 1) * CAVADINHA.tomba;
  }

  // chute falso: com o chute carregando e a mira na tela, o drible arma a perna e não solta a bola. O goleiro pode cair para o
  // lado da mira e deixar o outro aberto. Repetido em seguida, ele desconfia
  const FINTA = { longe: 560, engana: 0.72, esperto: 0.25, desconfia: 0.2, lembra: 15, tempo: 1, tomba: 380, protege: 0.45 };
  function fingir(p) {
    p.chuteT = 0.32; p.vx *= 0.3; p.vy *= 0.3;
    bola.protegeT = Math.max(bola.protegeT || 0, FINTA.protege);
    const g = p.time === "azul" ? gVermelho : gAzul, viu = g.jaViu > 0;
    if (humano(g) || g.brilho > 0 || g.levado || g.turbo > 0 || g.enganado > 0 || foraDaArea(g) || Math.abs(g.x - bola.x) > FINTA.longe) return;
    g.jaViu = FINTA.lembra;
    if (Math.random() > (viu ? FINTA.desconfia : FINTA.engana - FINTA.esperto * aperto())) return;
    g.enganado = FINTA.tempo; g.mergulho = 0.5;
    g.vy = (mira.y < MEIO_GOL ? -1 : 1) * FINTA.tomba;
  }

  // super chute: de tempos em tempos um raio aparece num lugar sorteado do campo. Quem passar por cima, da criança ou do
  // computador, fica carregado, e o próximo chute certeiro (o da criança, com a barra no vermelho) leva o goleiro junto para dentro do gol
  const SUPER = { espera: [5, 11], fica: 10, guarda: 15, pega: 42, busca: 300, vermelho: 1.04, vel: 1750, alcance: 1100, empurra: 60, tonto: 0.8 };
  // tipo: "raio" é o super chute de fogo e "bicicleta" é o gol de bicicleta; um vem depois do outro
  const raio = { tipo: "raio", vez: false, x: CENTRO.x, y: CENTRO.y + 8, ativo: false, dono: null, espera: 5, fica: 0, prazo: 0,
    get meu() { return this.dono === eu; }, set meu(v) { this.dono = v ? eu : null; this.prazo = SUPER.guarda; } };
  // efeitos: rastro de fogo, faíscas, ondas de choque, câmera lenta e tremor (com "reduzir movimento" ligado, sem os dois últimos)
  let rastro = [], faiscas = [], ondas = [];
  const show = { lento: 0, treme: 0, zunindo: false };
  const CALMO = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FOGO = ["#fff3a8", "#f5c518", "#f07a1c", "#dc2626"], VENTO = ["#ffffff", "#c8ecff", "#38bdf8", "#2563eb"];
  function zerarSuper() {
    raio.tipo = "raio"; raio.vez = Math.random() < 0.5; bola.bike = false;
    raio.ativo = false; raio.dono = null; raio.espera = SUPER.espera[0]; bola.super = false; bola.curva = null; arma.p = null;
    gAzul.enganado = gVermelho.enganado = gAzul.jaViu = gVermelho.jaViu = 0;
    gAzul.usouDefesa = gVermelho.usouDefesa = false;
    apagarLuva(gAzul); apagarLuva(gVermelho);
    rastro = []; faiscas = []; ondas = []; show.lento = show.treme = 0; show.zunindo = false;
  }
  function estouro(x, y, n, forca, cores = FOGO) {
    anotar("e", x, y, n, forca, coresDoEfeito().indexOf(cores));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = forca * (0.35 + Math.random() * 0.65), vida = 0.35 + Math.random() * 0.45;
      faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida, total: vida, r: 4 + Math.random() * 6, c: cores[i % 4] });
    }
    ondas.push({ x, y, t: 0 });
  }
  // o jogo anda devagar por um instante no chute e na pancada
  function ritmo(dt) { if (show.lento <= 0) return dt; show.lento -= dt; return dt * 0.18; }
  function atualizarSuper(dt) {
    for (const f of rastro) f.vida -= dt;
    rastro = rastro.filter((f) => f.vida > 0);
    for (const f of faiscas) { f.vida -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - 3 * dt; f.vy = f.vy * (1 - 3 * dt) + 260 * dt; }
    faiscas = faiscas.filter((f) => f.vida > 0);
    for (const o of ondas) o.t += dt;
    ondas = ondas.filter((o) => o.t < 0.5);
    for (const e of estalos) e.t += dt;
    estalos = estalos.filter((e) => e.t < ESTALO);
    show.treme = Math.max(0, show.treme - dt * 1.6);
    if (bola.super) {
      const y = bola.y - RAIO_BOLA - bola.z;
      rastro.push({ x: bola.x, y, vida: 0.45, bike: bola.bike });
      faiscas.push({ x: bola.x, y, vx: -bola.vx * 0.15 + (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 260, vida: 0.4, total: 0.4, r: 4 + Math.random() * 5, c: (bola.bike ? VENTO : FOGO)[Math.floor(Math.random() * 4)] });
    }
    // carregando o super chute: faíscas sobem em volta do pé e o som vai crescendo
    const carrega = raio.meu && estado.tela === "jogo" && Controles.carregando() && bola.dono === eu;
    if (carrega) {
      const a = Math.random() * Math.PI * 2;
      faiscas.push({ x: eu.x + Math.cos(a) * 46, y: eu.y + Math.sin(a) * 16, vx: -Math.cos(a) * 60, vy: -120 - Math.random() * 160, vida: 0.4, total: 0.4, r: 3 + Math.random() * 4 * Controles.carga(), c: (raio.tipo === "bicicleta" ? VENTO : FOGO)[Math.floor(Math.random() * 3)] });
    }
    if (carrega !== show.zunindo) { show.zunindo = carrega; Som.tocar(carrega ? "carga" : "carga-fim"); }
    if (eu.papel === "goleiro" || estado.tela !== "jogo" || visitante()) return;
    if (raio.ativo) {
      const p = linha.find((o) => !preso(o) && dist(o, raio) < SUPER.pega);
      if (p) { raio.ativo = false; raio.dono = p; raio.prazo = SUPER.guarda; Som.tocar("raio"); }
      else if ((raio.fica -= dt) <= 0) sortearRaio(); // ninguém foi buscar: muda de lugar
    } else if (raio.dono) { // demorou para usar: o raio volta para o campo (não no meio de um chute que já está carregando)
      if ((raio.prazo -= dt) <= 0 && !show.zunindo) { raio.dono = null; raio.espera = 2; }
    } else if (!bola.super && (raio.espera -= dt) <= 0) sortearRaio();
  }
  // longe de todo mundo, para ninguém ganhar de presente
  function sortearRaio() {
    let longe = -1;
    raio.tipo = raio.vez || modoBolinha ? "raio" : "bicicleta"; raio.vez = !raio.vez;
    for (let i = 0; i < 12; i++) {
      const c = { x: CAMPO.x1 + 260 + Math.random() * (CAMPO.x2 - CAMPO.x1 - 520), y: CAMPO.y1 + 70 + Math.random() * (CAMPO.y2 - CAMPO.y1 - 110) };
      const d = pocas.some((q) => dist(q, c) < 120) ? 0 : Math.min(260, ...linha.map((p) => dist(p, c)));
      if (d > longe) { longe = d; raio.x = c.x; raio.y = c.y; }
    }
    raio.ativo = true; raio.fica = SUPER.fica;
  }
  // a cena do super chute: o jogo congela (relógio também) enquanto ele toma distância, arma a perna e o pé pega fogo;
  // a bola só sai no fim, com a mira que valia na hora em que soltou o botão
  const BOMBA = { arma: 0.7, depois: 0.55 };
  const arma = { p: null, t: 0, dx: 0, dy: 0 };
  // o que cada um apertou até aqui deixa de valer
  function largar() {
    for (const c of [Controles, ...(online ? online.gente.map((h) => h.cmd).filter(Boolean) : [])]) { c.pegarChute(); c.pegarPasse(); c.pegarDrible(); c.pegarAperto(); c.pegarChapeu(); }
  }
  function armarSuper(p, dx, dy) {
    Object.assign(arma, { p, t: 0, dx, dy });
    p.vx = p.vy = 0; p.dir = dx > 0 ? 1 : -1; p.bici = raio.tipo === "bicicleta";
    if (p.bici) { p.dir *= -1; Object.assign(arma, { x: bola.x, y: bola.y }); } // de costas para o gol
    Som.tocar(p.bici ? "campainha" : "arma");
  }
  function atualizarArma(dt) {
    const p = arma.p;
    arma.t += dt;
    if (p.bici) { armarBici(p); return; }
    if (arma.t > BOMBA.arma * 0.3) { // o fogo é puxado para o pé
      const pe = peDaBomba(p, poseDaBomba(p)), a = Math.random() * Math.PI * 2;
      faiscas.push({ x: pe.x + Math.cos(a) * 62, y: pe.y + Math.sin(a) * 46, vx: -Math.cos(a) * 230, vy: -Math.sin(a) * 170 - 40, vida: 0.26, total: 0.26, r: 3 + Math.random() * 4, c: FOGO[Math.floor(Math.random() * 4)] });
    }
    if (arma.t < BOMBA.arma) return;
    arma.p = null; p.golpe = BOMBA.depois;
    largar(); // o que foi apertado durante a cena não vira outra jogada
    superChute(p, arma.dx, arma.dy);
  }
  // gol de bicicleta: levanta a bola, vira de costas, salta e chuta por cima da cabeça. No fim cai deitado e levanta
  const BICI = { arma: 0.95, depois: 0.95, z: 104, salto: 58 };
  function armarBici(p) {
    const u = Math.min(1, arma.t / BICI.arma);
    bola.x = arma.x + (p.x - p.dir * 4 - arma.x) * suave(0, 0.6, u);
    bola.y = arma.y + (p.y + 2 - arma.y) * suave(0, 0.6, u);
    bola.z = BICI.z * u + 240 * u * (1 - u); bola.vz = 0; bola.giro += 0.2;
    if (u < 1) return;
    arma.p = null; p.golpe = BICI.depois;
    largar();
    const dx = arma.x + arma.dx - bola.x, dy = arma.y + arma.dy - bola.y;
    superChute(p, dx, dy, true);
    // desce do alto e chega rente ao chão na linha do gol, onde a mira estava
    const T = -Math.log(Math.max(0.05, 1 - Math.hypot(dx, dy) * piso.atrito / Math.hypot(bola.vx, bola.vy))) / piso.atrito;
    bola.vz = (4 - BICI.z + 450 * T * T) / T;
  }
  function poseDaBici(p) {
    if (arma.p === p) {
      const u = arma.t / BICI.arma, bate = suave(0.78, 1, u);
      return {
        bici: true, x: 0, giro: 0.16 * suave(0, 0.2, u) - 1.91 * suave(0.34, 0.95, u), alto: BICI.salto * suave(0.3, 0.88, u),
        perna: 0.55 * suave(0.15, 0.5, u) - 1.95 * bate, apoio: -1.5 * suave(0.36, 0.68, u) + 1.2 * bate, braco: -1.9 * suave(0.2, 0.7, u),
        fogo: 0, foco: suave(0, 0.2, u), rastro: bate, perto: 0.45 * suave(0, 0.3, u) + 0.3 * suave(0.3, 0.8, u),
      };
    }
    if (!(p.golpe > 0)) return null;
    const e = BICI.depois - p.golpe, cai = Math.min(1, e / 0.34), sobe = suave(0.62, BICI.depois, e);
    return {
      bici: true, x: 0, giro: (-1.75 + 0.2 * cai) * (1 - sobe), alto: (BICI.salto - (BICI.salto + 15) * cai * cai) * (1 - sobe),
      perna: (-1.4 - 0.5 * suave(0, 0.08, e) + 1.7 * suave(0.1, 0.4, e)) * (1 - sobe), apoio: (-0.3 - 0.15 * cai) * (1 - sobe), braco: (-1.9 + 0.5 * cai) * (1 - sobe),
      fogo: 0, foco: 1 - suave(0.01, 0.12, e), rastro: 1 - suave(0.04, 0.24, e), perto: 0.75 * (1 - suave(0.015, 0.2, e)),
    };
  }
  // x: distância que tomou; giro do corpo; alto: pulo; perna: ângulo da perna do chute (positivo é para trás); fogo no pé; foco: o resto do campo escurece
  function poseDaBomba(p) {
    if (p.bici) return poseDaBici(p);
    if (arma.p === p) {
      const u = arma.t / BOMBA.arma, vai = suave(0.7, 1, u), bate = suave(0.86, 1, u);
      return {
        x: -32 * suave(0, 0.28, u) * (1 - vai), giro: -0.14 * suave(0, 0.25, u) + 0.3 * suave(0.3, 0.6, u) - 0.22 * bate,
        alto: 7 * Math.sin(suave(0, 0.28, u) * Math.PI) + 9 * Math.sin(vai * Math.PI), perna: 1.5 * suave(0.28, 0.58, u) - 1.8 * bate,
        apoio: -0.25 * suave(0.3, 0.6, u) + 0.3 * bate, braco: -1.5 * suave(0.28, 0.6, u) + 2.2 * bate,
        fogo: suave(0.3, 0.65, u), foco: suave(0, 0.22, u), rastro: bate, perto: 0.55 * suave(0, 0.3, u) + 0.45 * suave(0.3, 0.8, u),
      };
    }
    if (!(p.golpe > 0)) return null;
    const e = BOMBA.depois - p.golpe, fim = 1 - suave(0.26, BOMBA.depois, e), sobe = suave(0, 0.035, e);
    return {
      x: 6 * sobe * fim, giro: (-0.06 - 0.24 * sobe) * fim, alto: 14 * Math.sin(suave(0, 0.3, e) * Math.PI), perna: (-0.3 - 1.5 * sobe) * fim, apoio: 0.12 * fim, braco: 0.7 * fim,
      fogo: 1 - suave(0.06, 0.3, e), foco: 1 - suave(0.01, 0.12, e), rastro: 1 - suave(0.04, 0.2, e), perto: 1 - suave(0.015, 0.2, e),
    };
  }
  // câmera da cena: chega perto de quem chuta e volta quando a bola parte. z é a ampliação e (x, y) o canto do que aparece, medido na vista
  const LENTE = 1.25;
  const lente = { z: 1, x: 0, y: 0 };
  function ajustarLente() {
    const p = CALMO || estado.tela === "inicio" ? null : linha.find((o) => o.papel === "atacante" && poseDaBomba(o));
    const k = p ? poseDaBomba(p).perto : 0, z = 1 + LENTE * k;
    lente.z = z; lente.x = lente.y = 0;
    if (z < 1.002) return;
    // o meio do que se vê sai do meio da tela e vai para o jogador, sem passar da borda
    const px = p.x + p.dir * 14 - camera.x, py = p.y - camera.y - (cima() ? 14 : 38) - (p.bici ? 34 * k : 0);
    lente.x = limitar(VISTA / 2 + (px - VISTA / 2) * k - VISTA / z / 2, 0, VISTA - VISTA / z);
    lente.y = limitar(A / 2 + (py - A / 2) * k - A / z / 2, 0, A - A / z);
  }
  // quadril e pé do chute, na tela
  function peDaBomba(p, c) {
    if (p.bicho) { const x = p.x + p.dir * c.x, y = p.y - c.alto - (cima() ? 12 : 8); return { x: x + p.dir * 14, y, qx: x, qy: y - 14 }; }
    if (cima()) { const y = p.y - 6; return { x: p.x + p.dir * (c.x + 6 - c.perna * 17), y, qx: p.x + p.dir * c.x, qy: y }; }
    const k = ALT_PESSOA / 320, gira = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const [lx, ly] = gira(20, 74, c.perna), [qx, qy] = gira(-18, -88, c.giro), [fx, fy] = gira(-18 + lx, -88 + ly, c.giro), x = p.x + p.dir * c.x, y = p.y - c.alto;
    return { x: x + p.dir * fx * k, y: y + fy * k, qx: x + p.dir * qx * k, qy: y + qy * k };
  }
  function superChute(p, dx, dy, bike = false) {
    chutar(p, dx, dy, 1, true);
    const m = Math.hypot(bola.vx, bola.vy), vel = Math.max(SUPER.vel, 520 + piso.atrito * Math.hypot(dx, dy)); // de longe no mar a água freava a bola antes do gol
    bola.vx *= vel / m; bola.vy *= vel / m; bola.vz = 60;
    bola.super = p.time; bola.bike = bike; raio.dono = null;
    raio.espera = SUPER.espera[0] + Math.random() * (SUPER.espera[1] - SUPER.espera[0]);
    respingo(bola.x, bola.y - RAIO_BOLA - bola.z, bike ? VENTO : FOGO, 16);
    if (!CALMO) { show.lento = 0.28; show.treme = 0.55; }
    Som.tocar("super");
  }
  // a bola vai entrar? o goleiro só é levado em chute certo; no errado, defende como sempre
  function vaiEntrar(gx) {
    const y = bola.y + bola.vy / (bola.vx || 1) * (gx - bola.x);
    return y > GOL.y1 && y < GOL.y2;
  }
  const VOLTA = Math.PI * 2 + 1.35;
  function levar(g, dt) {
    const lado = g === gAzul ? -1 : 1, gx = lado === 1 ? CAMPO.x2 : CAMPO.x1;
    g.x = (lado === 1 ? Math.min : Math.max)(bola.x + lado * 14, gx + lado * (FUNDO_GOL - 34));
    g.y = limitar(bola.y + 24, GOL.y1 + 40, GOL.y2 + 8);
    g.vx = g.vy = 0;
    g.voo = Math.min(VOLTA, g.voo + dt * 13); // dá uma cambalhota e termina deitado na rede
  }

  // super defesa: de tempos em tempos a luva do goleiro brilha. Brilhando, o do computador segura até o super chute;
  // o da criança guarda o brilho, e o pulo seguinte vai atrás da bola aonde ela for. O do adversário acende uma vez por jogo
  // e fica aceso até a super defesa dele, que vale para qualquer chute no gol
  const DEFESA = { espera: [9, 15], fica: 7, minha: [7, 12], rival: [10, 40], pulo: 950, alcance: 62, cena: 1.55, preso: 0.8 };
  const GELO = ["#e0f7ff", "#7dd3fc", "#38bdf8", "#2563eb"];
  const entre = ([a, b]) => a + Math.random() * (b - a);
  const doRival = (g) => !temGente(g.time);
  function apagarLuva(g) { g.brilho = 0; g.brilhoEspera = entre(g === eu ? DEFESA.minha : doRival(g) ? DEFESA.rival : DEFESA.espera); }
  function atualizarLuva(g, dt) {
    g.salva = Math.max(0, (g.salva || 0) - dt);
    if (modoBolinha) return; // bicho não usa luva
    if (estado.tela !== "jogo" || bola.super || (doRival(g) && g.usouDefesa)) return;
    if (g.brilho > 0) { if (g !== eu && !doRival(g) && (g.brilho -= dt) <= 0) apagarLuva(g); }
    else if ((g.brilhoEspera -= dt) <= 0) { g.brilho = DEFESA.fica; Som.tocar("luva"); }
  }
  // faíscas que já nascem afastadas, sem o anel: não tapam o goleiro, as luvas nem a perna do chute
  function respingo(x, y, cores = GELO, n = 9) {
    anotar("r", x, y, coresDoEfeito().indexOf(cores), n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 380 + Math.random() * 320, vida = 0.3 + Math.random() * 0.3, cx = Math.cos(a), cy = Math.sin(a);
      faiscas.push({ x: x + cx * 48, y: y + cy * 48, vx: cx * v, vy: cy * v, vida, total: vida, r: 4 + Math.random() * 5, c: cores[i % 4] });
    }
  }
  function superDefesa(g) {
    g.voa = voo(g, bola.x, bola.y - RAIO_BOLA - bola.z);
    g.queima = !!bola.super && !bola.bike; g.usouDefesa = true;
    respingo(bola.x, bola.y - RAIO_BOLA - bola.z);
    if (!CALMO) { show.lento = 0.4; show.treme = 0.7; }
    bola.super = false; g.levado = false; g.turbo = g.mergulho = 0;
    apagarLuva(g);
    agarrar(g);
    g.salva = g.comPes ? 0 : DEFESA.cena; // fora da área a bola vai para o pé: sem a cena
    Som.tocar("superdefesa");
  }
  // a cena da super defesa, só no desenho: agacha, voa esticado na bola, encaixa, cai, levanta e ergue a bola.
  // giro do corpo, x e alto do quadril (em pixels, a partir do lugar dele), aperta (agachado) e b (0 a 1, braços esticados)
  const MAOS = { quadril: 33, braco: 68 }; // do chão ao quadril e do quadril à bola, com os braços esticados
  const PARADO = { giro: 0, x: 0, alto: 0, aperta: 0, b: 0 };
  const suave = (de, ate, v) => { const k = limitar((v - de) / (ate - de), 0, 1); return k * k * (3 - 2 * k); };
  // o voo que põe as mãos exatamente neste ponto da tela
  function voo(g, bx, by) {
    const giro = limitar(1.55 + (by - (g.y - 40)) / 90, 0.8, 1.95);
    return { giro, x: limitar((bx - g.x) * g.dir - MAOS.braco * Math.sin(giro), -40, 30), alto: limitar(g.y - MAOS.quadril - by - MAOS.braco * Math.cos(giro), -16, 60), aperta: 0, b: 1 };
  }
  function poseDaDefesa(g) {
    if (g.salva > 0 && bola.dono === g) {
      const e = DEFESA.cena - g.salva, v = g.voa, cai = suave(0.1, 0.36, e), sobe = suave(0.5, 0.8, e);
      const empurra = 12 * suave(0, 0.1, e) + 14 * suave(0.1, 0.5, e); // a força da bola ainda o leva para trás
      return {
        giro: (v.giro + (1.5 - v.giro) * cai) * (1 - sobe),
        x: (v.x - empurra) * (1 - sobe),
        alto: (v.alto + (-18 - v.alto) * cai) * (1 - sobe) + Math.sin(suave(0.84, 1.2, e) * Math.PI) * 18,
        aperta: 0.14 * Math.sin(suave(0.7, 0.88, e) * Math.PI), b: e < DEFESA.cena - 0.15 ? 1 : 0,
      };
    }
    if (g.turbo > 0) return voo(g, g.x + g.dir * 60, limitar(bola.y - RAIO_BOLA - bola.z, g.y - 90, g.y));
    if (g.brilho > 0 && g !== eu && bola.super && bola.super !== g.time && bola.vx * g.dir < 0) {
      const falta = (Math.abs(bola.x - g.x) - DEFESA.alcance) / Math.abs(bola.vx);
      if (falta < 0 || falta > 0.32) return PARADO;
      if (falta > 0.15) return { giro: -0.14, x: -4, alto: 0, aperta: 0.2, b: 0 };
      if (falta < 0.05 && !CALMO && !g.previu) { g.previu = true; show.lento = 0.3; }
      return voo(g, g.x + g.dir * 58, bola.y + bola.vy / bola.vx * (g.x + g.dir * 58 - bola.x) - RAIO_BOLA);
    }
    g.previu = false;
    return PARADO;
  }
  function animarDefesa(g, dt) {
    const c = g.cena || (g.cena = { ...PARADO }), alvo = poseDaDefesa(g), k = 1 - Math.exp(-(alvo === PARADO ? 14 : 26) * dt);
    for (const q in c) c[q] += (alvo[q] - c[q]) * k;
    c.ativa = Math.abs(c.giro) + c.aperta + c.b > 0.03 || Math.abs(c.alto) > 0.5;
  }
  const segurandoAlto = (p) => !!p && !!p.cena && p.cena.ativa && p.cena.b > 0.05;

  // passe: força na medida da distância até o companheiro
  function passar(p, alvo) {
    const dx = alvo.x + alvo.vx * 0.3 - p.x, dy = alvo.y + alvo.vy * 0.3 - p.y;
    const m = Math.hypot(dx, dy) || 1;
    const v = m * piso.atrito + piso.chega;
    bola.vx = dx / m * v; bola.vy = dy / m * v; bola.vz = 70;
    bola.dono = null; bola.livreDe = p; bola.livreT = 0.45;
    bola.recebe = alvo; bola.recebeT = 2; // o companheiro vai buscar
    bola.cai = null;
    p.chuteT = 0.32;
    Som.tocar("chute");
  }

  // lançamento: segurando o passe, a bola passa por cima dos marcadores e cai no companheiro. No primeiro quique ela amortece, para dar para dominar
  const LANCE = { vel: 560, tempo: [0.95, 1.3], perto: 220, longe: 900, frente: 40, segue: 0.6, amortece: 0.35, quique: 130 };
  function lancar(p, alvo) {
    const frente = p.time === "azul" ? 1 : -1, segue = Math.min(LANCE.segue, dist(p, alvo) / LANCE.vel);
    let dx = alvo.x + alvo.vx * segue + frente * LANCE.frente - bola.x, dy = alvo.y + alvo.vy * segue - bola.y;
    const cabe = Math.min(1, LANCE.longe / (Math.hypot(dx, dy) || 1)); // longe demais, cai no caminho e ele vai buscar
    dx = limitar(bola.x + dx * cabe, CAMPO.x1 + 40, CAMPO.x2 - 40) - bola.x; dy = limitar(bola.y + dy * cabe, CAMPO.y1 + 20, CAMPO.y2 - 14) - bola.y;
    const voo = limitar(Math.hypot(dx, dy) / LANCE.vel, ...LANCE.tempo), a = piso.atrito, k = a / (1 - Math.exp(-a * voo));
    bola.vx = dx * k; bola.vy = dy * k; bola.vz = 450 * voo; bola.z = 0;
    bola.dono = null; bola.livreDe = p; bola.livreT = 0.45; bola.curva = null; bola.bike = false;
    bola.recebe = alvo; bola.recebeT = voo + 1.5;
    bola.cai = { x: bola.x + dx, y: bola.y + dy }; // onde ele espera
    if (Math.abs(dx) > 20) p.dir = dx > 0 ? 1 : -1;
    p.chuteT = 0.32;
    Som.tocar("chute");
  }

  // de 4 em diante, depois do passe a pessoa passa a controlar quem recebeu. Vale quando a bola chega: se o rival cortar ou se
  // ela for para outra pessoa, continua com o mesmo. O boneco escolhido volta na partida seguinte
  function esperarTroca(p) { bola.passou = p.lugar ? p : null; bola.passouT = 3; }
  function conferirTroca(dt) {
    const de = bola.passou, para = bola.dono;
    if (!de) return;
    if (para || bola.fora || bola.noGol || (bola.passouT -= dt) <= 0) bola.passou = null;
    if (para && para !== de && para.time === de.time && para.papel === "atacante" && humano(de) && !humano(para)) trocarBoneco(de, para);
  }
  function trocarBoneco(de, para) {
    const h = daSala(de);
    if (h) { h.p = para; h.mira.ativa = false; } else euEscolhido = euEscolhido || de;
    if (de === eu) { eu = para; mira.ativa = false; }
    if (raio.dono === de) raio.dono = para; // o super chute segue com a pessoa
    de.tonto = para.tonto = 0; para.dribla = 0; de.serie = para.serie = 0; para.comBola = 0; de.pensa = 0.4;
  }

  // o goleiro da criança pode sair da área: lá fora a bola fica no pé dele e dá para roubar
  const distDoGol = (g) => Math.abs(g.x - (g === gAzul ? CAMPO.x1 : CAMPO.x2));
  const foraDaArea = (g) => distDoGol(g) > AREA.larg || g.y < AREA.y1 + 40 || g.y > AREA.y2;
  const nasMaos = (p) => !!p && p.papel === "goleiro" && !p.comPes;
  // o goleiro ficou com a bola na mão: os adversários recuam até ele repor
  function agarrar(g) {
    bola.dono = g; bola.livreDe = null; bola.livreT = 0;
    bola.vx = bola.vy = 0;
    g.comPes = g === eu && foraDaArea(g);
    bola.reposicao = g.comPes ? null : g; bola.reposicaoT = 0;
    if (g.comPes) bola.protegeT = SAIDA.protege;
    g.segura = 0;
  }
  // está perto demais do goleiro adversário que tem a bola na mão?
  function devolveEspaco(p) {
    const g = bola.reposicao;
    return !!g && g.time !== p.time && Math.abs(p.x - g.x) < RECUO;
  }

  function atualizarBola(dt) {
    if (bola.livreT > 0) { bola.livreT -= dt; if (bola.livreT <= 0) bola.livreDe = null; }
    if (bola.recebe && ((bola.recebeT -= dt) <= 0 || bola.dono || bola.fora || bola.noGol)) bola.recebe = null;
    // alguém tocou na bola (defesa, trave, lava, onda): acabou a curva
    if (bola.curva && (bola.vx !== bola.curva.vx || bola.vy !== bola.curva.vy)) bola.curva = null;
    // posse: a bola rola colada à frente do dono
    if (bola.dono) {
      const p = bola.dono;
      const naMao = nasMaos(p);
      const alvoX = p.x + p.dir * ((naMao ? 22 : 24) + gorda * 0.8), alvoY = p.y + (naMao ? 1 : 2) - gorda * 0.75;
      if (naMao) { bola.z = 34; bola.vz = 0; }
      const k = 1 - Math.exp(-18 * dt);
      bola.vx = (alvoX - bola.x) / Math.max(dt, 0.001) * k;
      bola.vy = (alvoY - bola.y) / Math.max(dt, 0.001) * k;
    } else {
      const atr = Math.exp(-piso.atrito * dt);
      bola.vx *= atr; bola.vy *= atr;
    }
    const x0 = bola.x;
    if (bola.curva && (bola.dono || bola.fora || bola.noGol || bola.super)) bola.curva = null;
    if (bola.super && (bola.dono || bola.fora || bola.noGol || Math.hypot(bola.vx, bola.vy) < 420)) bola.super = false;
    if (bola.dono || bola.fora) bola.bike = false;
    if (bola.dono || bola.fora || bola.noGol) bola.cai = null;
    bola.x += bola.vx * dt; bola.y += bola.vy * dt;
    bola.giro += bola.vx * dt / (RAIO_BOLA + gorda);
    if (bola.curva) seguirCurva();
    // altura (só visual + passa por cima do goleiro se estiver alta)
    bola.vz -= 900 * dt; bola.z += bola.vz * dt;
    if (bola.z < 0) {
      bola.z = 0; bola.vz = Math.abs(bola.vz) > 60 ? -bola.vz * piso.quique : 0;
      if (bola.cai) { bola.vx *= LANCE.amortece; bola.vy *= LANCE.amortece; bola.vz = Math.min(bola.vz, LANCE.quique); bola.cai = null; }
    }

    // saiu pela linha de fundo: segue até parar e o goleiro daquele lado repõe
    if (bola.fora) {
      bola.x = limitar(bola.x, -60, L + 60);
      bola.foraT -= dt;
      if (bola.foraT <= 0 && estado.tela === "jogo") {
        const g = bola.fora === "esq" ? gAzul : gVermelho;
        bola.fora = null;
        bola.x = g.x; bola.y = g.y; bola.vx = bola.vy = 0;
        agarrar(g); g.mergulho = 0;
      }
      return;
    }
    // já entrou: a rede segura a bola
    if (bola.noGol) {
      const esq = bola.noGol === "esq", gx = esq ? CAMPO.x1 : CAMPO.x2;
      const a = esq ? gx - FUNDO_GOL + 18 + gorda : gx + 20, b = esq ? gx - 20 : gx + FUNDO_GOL - 18 - gorda;
      if (bola.x < a || bola.x > b) { bola.x = limitar(bola.x, a, b); bola.vx *= -0.2; }
      bola.y = limitar(bola.y, GOL.y1, GOL.y2);
      return;
    }

    // laterais
    const topo = CAMPO.y1 + 4 - gorda * 0.75, baixo = CAMPO.y2 - 2 - gorda * 0.75;
    if (bola.y < topo) { bola.y = topo; bola.vy = Math.abs(bola.vy) * piso.parede; soltarDono(); }
    if (bola.y > baixo) { bola.y = baixo; bola.vy = -Math.abs(bola.vy) * piso.parede; soltarDono(); }

    // linha de fundo: vale o que se vê, a bola desenhada dentro ou fora do vão da trave
    for (const lado of ["esq", "dir"]) {
      const gx = lado === "esq" ? CAMPO.x1 : CAMPO.x2;
      const volta = lado === "esq" ? 1 : -1;
      if (lado === "esq" ? bola.x >= gx : bola.x <= gx) continue;
      const cy = bola.y - RAIO_BOLA - bola.z;
      if (noVao(cy)) {
        bola.dono = null; bola.noGol = lado;
        if (estado.tela === "jogo") marcarGol(lado === "dir" ? "azul" : "vermelho");
      } else if (cy > VAO.alto - VAO.ferro - gorda && cy < VAO.baixo + VAO.ferro + gorda) {
        bola.x = gx + volta * 2;
        bola.vx = -bola.vx * 0.6; bola.vy += (Math.random() - 0.5) * 120;
        soltarDono(); Som.tocar("trave"); bola.super = false; gAzul.levado = gVermelho.levado = false;
      } else if (bola.dono) {
        // conduzindo, a linha segura a bola em campo
        bola.x = gx + volta;
        bola.vx = -bola.vx * 0.6;
        soltarDono();
      } else {
        bola.fora = lado; bola.foraT = 0.9; gAzul.levado = gVermelho.levado = false;
      }
      break;
    }
  }

  // ---------- perigos do campo: poças de lava no vulcão, onda no mar ----------
  // a poça brilha antes de abrir (aviso), fica aberta (dura) e esfria. Quem pisa dá um pulo, solta a bola e fica tonto.
  // distrai: chance de cada jogador do computador não reparar numa poça
  const LAVA = { espera: [4, 9], aviso: 1.8, dura: 6, esfria: 0.8, rx: 64, ry: 34, tonto: 1.1, pulo: 0.55, foge: 170, livre: 1.5, distrai: 0.3, juntas: 3 };
  let pocas = [], proximaPoca = 5;
  // bolha do dragão-pato da fase da Água: avisa, ocupa o mesmo lugar e é desviada como a poça, mas prende quem encosta
  const BOLHA = { sobe: 0.3, flutua: 1.3, cai: 0.25, alto: 70, livre: 1.5 };
  // o estouro é fino, para quem estava dentro continuar visível: a película abre em arcos e as gotas saltam e caem
  const ESTALO = 0.35;
  let estalos = []; // { p (quem estava dentro) ou x e y, r, t }
  const preso = (p) => !!p.bolha && p.susto > 0; // quem zera o susto (gol, falta) também solta
  const tempoPreso = (p) => BOLHA.sobe + BOLHA.flutua + BOLHA.cai - p.susto;
  function alturaPreso(p) {
    const t = tempoPreso(p), estoura = BOLHA.sobe + BOLHA.flutua;
    if (t < BOLHA.sobe) return BOLHA.alto * Math.sin(t / BOLHA.sobe * Math.PI / 2);
    if (t < estoura) return BOLHA.alto + Math.sin((t - BOLHA.sobe) * 7) * 5;
    return BOLHA.alto * Math.max(0, 1 - ((t - estoura) / BOLHA.cai) ** 2);
  }
  const aberta = (q) => q.t > LAVA.aviso && q.t < LAVA.aviso + LAVA.dura;
  const naPoca = (q, o, k = 1) => Math.hypot((o.x - q.x) / LAVA.rx, (o.y - q.y) / LAVA.ry) < k;
  function abrirPoca(x, y, bolha = false) { pocas.push({ x, y, bolha, t: 0, forma: Math.random() * 6, distraidos: linha.filter(() => Math.random() < LAVA.distrai) }); }
  // fora das áreas e longe de quem está em campo, da bola, do raio e das outras poças
  function sortearPoca() {
    for (let i = 0; i < 14; i++) {
      const c = { x: CAMPO.x1 + AREA.larg + 90 + Math.random() * (CAMPO.x2 - CAMPO.x1 - 2 * AREA.larg - 180), y: CAMPO.y1 + 50 + Math.random() * (CAMPO.y2 - CAMPO.y1 - 95) };
      if ([...todos, bola].some((o) => dist(o, c) < 125) || (raio.ativo && dist(raio, c) < 120) || pocas.some((q) => dist(q, c) < 230)) continue;
      abrirPoca(c.x, c.y);
      return;
    }
  }
  function largarBola(p, tempo, vx, vy, vz) {
    if (bola.dono !== p) return;
    Object.assign(bola, { dono: null, livreDe: p, livreT: tempo, vx, vy, vz, recebe: null });
    if (p === eu) mira.ativa = false;
  }
  function prender(p, q) {
    p.bolha = true; p.susto = BOLHA.sobe + BOLHA.flutua + BOLHA.cai; p.imune = p.susto + BOLHA.livre;
    p.vx = p.vy = 0; p.rasteira = p.chao = p.dribla = p.mergulho = p.chuteT = 0;
    largarBola(p, p.susto, p.dir * 230, (p.y > CENTRO.y ? -1 : 1) * 90, 160);
    pocas.splice(pocas.indexOf(q), 1); // cada bolha pega um só: agora ela é a que sobe com ele
    Som.tocar("bolha");
  }
  function queimar(p, q) {
    const dx = (p.x - q.x) / LAVA.rx || p.dir * -0.1, dy = (p.y - q.y) / LAVA.ry, d = Math.hypot(dx, dy);
    p.bolha = false; p.susto = LAVA.tonto; p.imune = LAVA.tonto + LAVA.livre; p.foge = [dx / d, dy / d];
    p.rasteira = p.chao = p.dribla = p.mergulho = 0;
    largarBola(p, LAVA.tonto, dx / d * 210, dy / d * 130, 230);
    Som.tocar("queima");
  }
  function atualizarLava(dt) {
    for (const p of todos) {
      p.imune = Math.max(0, (p.imune || 0) - dt);
      if (!(p.susto > 0)) continue;
      p.susto -= dt;
      if (p.bolha) { // flutua parado; na hora de estourar, as gotas
        const antes = tempoPreso(p) - dt, estoura = BOLHA.sobe + BOLHA.flutua;
        if (antes < estoura && antes + dt >= estoura) { const c = centroBolha(p); estalos.push({ x: c.x, y: c.y, r: c.r, t: 0 }); Som.tocar("estoura"); }
        continue;
      }
      if (p.susto < LAVA.tonto - LAVA.pulo) continue;
      p.x = limitar(p.x + p.foge[0] * LAVA.foge * dt, CAMPO.x1 - 20, CAMPO.x2 + 20); // pula para fora da poça
      p.y = limitar(p.y + p.foge[1] * LAVA.foge * dt, CAMPO.y1, CAMPO.y2 + 6);
      faiscas.push({ x: p.x + (Math.random() - 0.5) * 24, y: p.y - 6, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 120, vida: 0.4, total: 0.4, r: 3 + Math.random() * 4, c: FOGO[Math.floor(Math.random() * 4)] });
    }
    if (!piso.lava && !pocas.length) return; // fora do vulcão só há o que o dragão-pato soltar
    for (const q of pocas) q.t += dt;
    pocas = pocas.filter((q) => q.t < LAVA.aviso + LAVA.dura + LAVA.esfria);
    if (piso.lava && (proximaPoca -= dt) <= 0) { proximaPoca = entre(LAVA.espera); if (pocas.length < LAVA.juntas) sortearPoca(); }
    for (const q of [...pocas]) { // cópia: a bolha que pega alguém sai da lista
      if (!aberta(q)) continue;
      const imune = q.bolha ? "agua" : "fogo"; // o Bolinha do elemento não cai no perigo dele
      const p = todos.find((o) => !o.imune && !o.levado && !nasMaos(o) && !(o.bicho && (o.bicho.elemento === imune || o.bicho.tipo === "chefe")) && naPoca(q, o));
      if (p && q.bolha) { prender(p, q); continue; }
      if (p) queimar(p, q);
      // bola parada ali dentro ninguém pegaria: a lava cospe para fora
      if (!bola.dono && !bola.fora && !bola.noGol && !bola.super && bola.z < 3 && Math.hypot(bola.vx, bola.vy) < 130 && naPoca(q, bola)) {
        const a = Math.atan2(bola.y - q.y, bola.x - q.x);
        bola.vx = Math.cos(a) * 230; bola.vy = Math.sin(a) * 150; bola.vz = 260;
      }
    }
  }
  // o computador contorna a poça que já reparou
  function desviarDaLava(p, ax, ay) {
    const perto = pocas.filter((q) => q.t > LAVA.aviso * 0.5 && q.t < LAVA.aviso + LAVA.dura && naPoca(q, p, 2) && !q.distraidos.includes(p));
    if (!perto.length) return [ax, ay];
    const m = Math.max(1, Math.hypot(ax, ay));
    ax /= m; ay /= m;
    for (const q of perto) {
      const dx = (p.x - q.x) / LAVA.rx, dy = (p.y - q.y) / LAVA.ry, d = Math.hypot(dx, dy) || 1, k = (2 - d) * 1.7;
      ax += dx / d * k; ay += dy / d * k + (dy >= 0 ? 1 : -1) * k * 0.8;
    }
    return [ax, ay];
  }

  // a onda atravessa o campo de um lado ao outro, uma vez para cada lado, e carrega quem é de linha e a bola solta no chão
  const ONDA = { espera: [7, 13], vel: 380, larg: 170, leva: 130, bola: 200, forca: 1500 };
  const onda = { ativa: false, x: 0, dir: -1, espera: 6 };
  const crista = (y) => onda.x + Math.sin(y / 70 + onda.x / 90) * 14; // a frente da onda não é reta
  const naOnda = (o) => { const d = (crista(o.y) - o.x) * onda.dir; return d > 0 && d < ONDA.larg; };
  function atualizarOnda(dt) {
    if (!piso.onda) return;
    if (!onda.ativa) {
      if ((onda.espera -= dt) > 0) return;
      onda.ativa = true; onda.dir = -onda.dir; onda.x = onda.dir > 0 ? -20 : L + 20;
      Som.tocar("onda");
    }
    onda.x += onda.dir * ONDA.vel * dt;
    if (onda.x < -ONDA.larg - 40 || onda.x > L + ONDA.larg + 40) { onda.ativa = false; onda.espera = entre(ONDA.espera); return; }
    if (estado.tela !== "jogo") return;
    for (const p of linha) if (!preso(p) && !(p.bicho && p.bicho.elemento === "agua") && naOnda(p)) p.x = limitar(p.x + onda.dir * ONDA.leva * dt, CAMPO.x1 - 20, CAMPO.x2 + 20);
    if (!bola.dono && !bola.fora && !bola.noGol && !bola.super && bola.z < 30 && naOnda(bola) && bola.vx * onda.dir < ONDA.bola) bola.vx += onda.dir * ONDA.forca * dt;
  }
  function zerarPerigos() { pocas = []; estalos = []; proximaPoca = entre(LAVA.espera); onda.ativa = false; onda.espera = entre(ONDA.espera); }

  function soltarDono() {
    if (bola.dono) { bola.livreDe = bola.dono; bola.livreT = 0.25; bola.dono = null; }
  }

  // modo goleiro: o adversário ataca mais, para chegar chute no gol da criança o tempo todo
  const PRESSAO = { rouba: 0.6, perde: 0.03, chute: 520, vel: 25, contraAtaque: 7 };
  const TOQUE = 18; // do pé ao centro da bola
  function disputa(dt) {
    bola.protegeT = Math.max(0, (bola.protegeT || 0) - dt);
    if (bola.super) { // ninguém segura: quem está no caminho fica tonto
      for (const p of linha) if (p.time !== bola.super && dist(p, bola) < SUPER.empurra) p.tonto = SUPER.tonto;
      return;
    }
    if (chapeu || bola.z > 40 || bola.fora || bola.noGol || (bola.cai && bola.vz > 0)) return; // no lançamento, subindo, ela já passa por cima
    for (const p of linha) {
      p.roubo = Math.max(0, p.roubo - dt);
      if (bola.livreDe === p || p.roubo > 0 || preso(p)) continue;
      if (bola.reposicao && bola.reposicao.time !== p.time) continue; // a entrega do goleiro chega no time dele
      const d = Math.hypot(p.x + p.dir * 14 - bola.x, p.y - bola.y);
      if (d > 30 + gorda) continue;
      // o computador só toma a bola do pé de alguém encostando nela
      if (bola.dono && !humano(p) && Math.hypot(p.x + p.dir * 14 - bola.x, (p.y - bola.y) * 1.5) > TOQUE + gorda) continue;
      if (!bola.dono && !temGente(p.time) && d > 22 + gorda) continue; // nem pega de longe a bola solta
      if (!bola.dono) {
        bola.dono = p;
      } else if (bola.dono.time !== p.time && !nasMaos(bola.dono) && !bola.protegeT) {
        // roubo: a criança rouba mais fácil que o computador
        const chance = eu.papel === "goleiro" ? (p.time === eu.time ? PRESSAO.perde : PRESSAO.rouba)
          : humano(p) ? 0.7 - APERTO.minha * aperto() : temGente(p.time) ? 0.25 : (linha.length === 2 ? SOZINHO.rouba : MARCA.rouba) + APERTO.rouba * aperto();
        if (Math.random() < chance * dt * 6) {
          const perdeu = bola.dono;
          perdeu.roubo = 1;
          bola.protegeT = 0.9; // quem roubou tem um instante para sair jogando
          bola.dono = p;
          Som.tocar("defesa");
        } else {
          p.roubo = 0.15;
          // errou o bote correndo atrás de quem tem a bola: pode derrubar
          if (bola.dono.papel !== "goleiro" && p.dir === bola.dono.dir && Math.random() < (humano(p) ? FALTA.minha : FALTA.deles)) { marcarFalta(p, bola.dono); return; }
        }
      }
    }
  }

  // falta: chance a cada bote errado por trás, tempo parado, distância que o time que fez dá e tempo de bola livre na cobrança
  const FALTA = { minha: 0.02, deles: 0.35, pausa: 2.4, longe: 170, livre: 1.6 };
  function marcarFalta(quem, vitima, vermelho = false) {
    estado.tela = "falta";
    estado.pausa = vermelho ? RASTEIRA.pausa : FALTA.pausa;
    estado.falta = { quem, vitima, vermelho, pausa: estado.pausa };
    if (vermelho) chamarJuiz(quem, vitima);
    vitima.caido = true; vitima.susto = quem.susto = 0;
    bola.dono = null; bola.vx = bola.vy = bola.vz = bola.z = 0; bola.passou = bola.cai = null;
    mira.ativa = false;
    Som.tocar("apito");
  }
  // quem sofreu a falta cobra do mesmo lugar, com os adversários afastados
  function cobrarFalta() {
    const { quem, vitima, vermelho: expulso } = estado.falta;
    vitima.caido = false; vitima.chao = quem.chao = 0;
    if (expulso) expulsar(quem);
    for (const p of linha) {
      p.vx = p.vy = 0; p.roubo = 0;
      const dx = p.x - vitima.x, dy = p.y - vitima.y, d = Math.hypot(dx, dy) || 1;
      if (p.time === vitima.time || d >= FALTA.longe) continue;
      // afasta para o lado do próprio gol, sem sair do campo
      const lado = p.time === "azul" ? -1 : 1;
      p.x = limitar(vitima.x + lado * FALTA.longe, CAMPO.x1 + 60, CAMPO.x2 - 60);
      if (Math.abs(p.x - vitima.x) < FALTA.longe * 0.6) p.y = vitima.y < CENTRO.y ? limitar(vitima.y + FALTA.longe, CAMPO.y1, CAMPO.y2) : limitar(vitima.y - FALTA.longe, CAMPO.y1, CAMPO.y2);
      p.dir = -lado;
    }
    quem.tonto = humano(quem) || expulso ? 0 : 0.6;
    vitima.dir = vitima.time === "azul" ? 1 : -1;
    bola.x = vitima.x + vitima.dir * 24; bola.y = vitima.y + 2;
    bola.dono = vitima; bola.livreDe = null; bola.livreT = 0; bola.recebe = null; bola.reposicao = null;
    bola.protegeT = FALTA.livre;
    // o que foi apertado com o jogo parado não vale
    largar();
    estado.falta = null;
    estado.tela = "jogo";
    Som.tocar("apito");
  }

  // rasteira: sem a bola, o botão do drible vira carrinho. De frente ou de lado toma a bola limpo; por trás é falta e pode
  // dar cartão vermelho. Em dupla o expulso sai da partida; quem já está sozinho fica, senão não sobraria ninguém
  const RASTEIRA = { vel: 430, tempo: 0.42, chao: 0.35, descanso: 2.2, alcance: 36, derruba: 0.7, vermelho: 0.5, pausa: 3.4, perto: 100, computador: 0.18 };
  function darRasteira(p, dx, dy) {
    const m = Math.hypot(dx, dy) || 1;
    p.vx = dx / m * RASTEIRA.vel; p.vy = dy / m * RASTEIRA.vel;
    if (Math.abs(dx / m) > 0.2) p.dir = dx > 0 ? 1 : -1;
    p.rasteira = RASTEIRA.tempo; p.cansa = RASTEIRA.descanso;
    Som.tocar("rasteira");
  }
  // deslizando ou caído: devolve true enquanto ele não pode fazer outra coisa
  function noChao(p, dt) {
    if (p.rasteira > 0) {
      p.rasteira -= dt;
      p.x = limitar(p.x + p.vx * dt, CAMPO.x1 - 20, CAMPO.x2 + 20);
      p.y = limitar(p.y + p.vy * dt, CAMPO.y1, CAMPO.y2 + 6);
      if (p.rasteira <= 0) p.chao = RASTEIRA.chao;
      const v = bola.dono;
      if (v && v.time !== p.time && v.papel !== "goleiro" && !bola.protegeT && Math.hypot(p.x + p.dir * 22 - v.x, (p.y - v.y) * 1.2) < RASTEIRA.alcance) acertar(p, v);
      return true;
    }
    if (p.chao > 0) { p.chao -= dt; mover(p, 0, 0, 0, dt); return true; }
    if (p.bici && p.golpe > 0) { mover(p, 0, 0, 0, dt); return true; } // caindo da bicicleta
    return false;
  }
  function acertar(p, v) {
    const porTras = p.vx * v.dir > 0 && (v.x - p.x) * v.dir > 0;
    p.rasteira = 0; p.chao = RASTEIRA.chao;
    if (porTras) { marcarFalta(p, v, companheiros(p).some((o) => !online || !humano(o)) && Math.random() < RASTEIRA.vermelho); return; }
    v.chao = RASTEIRA.derruba; v.roubo = 1;
    p.cansa = 0.4;
    bola.dono = p; bola.livreDe = null; bola.protegeT = 1;
    Som.tocar("defesa");
  }
  let saindo = [];       // expulsos a caminho da arquibancada
  let euEscolhido = null;  // o personagem que a criança escolheu, se foi expulso ou passou a bola: ela segue com um companheiro até o fim
  function expulsar(p) {
    linha = linha.filter((o) => o !== p); todos = todos.filter((o) => o !== p);
    if (raio.dono === p) { raio.dono = null; raio.espera = 2; }
    const h = daSala(p);
    if (h) { h.p = companheiros(p).find((o) => !humano(o)); if (h.n === online.n) eu = h.p; } // segue com um do computador
    else if (p === eu) { euEscolhido = euEscolhido || p; eu = companheiros(p)[0]; }
    saindo.push(p);
    juiz.cartao = false; juiz.indo = "lado";
    $("partida").classList.toggle("sozinho", eu.papel === "atacante" && !companheiros(eu).length);
  }

  // ---------- juiz e torcida que invade ----------
  const BORDA = 178; // o pé da arquibancada
  const juiz = Object.assign(pessoa("azul", "atacante", "azul", "", { tipo: "curto", cor: "#231a16" }), { em: false, cartao: false, indo: "", cores: ["#262626"], calcao: "#262626" });
  const TORCEDORES = [
    [["#f07a1c"], "#1657b8", 3, { tipo: "cacheado", cor: "#231a16" }], [["#7c3aed"], "#262626", 0, { tipo: "franja", cor: "#e0b04a" }],
    [["#0f9d4a"], "#ffffff", 5, { tipo: "curto", cor: "#231a16" }], [["#ffd91a"], "#d81920", 1, { tipo: "topete", cor: "#c4501f" }],
    [["#ec4899"], "#16265c", 2, { tipo: "espetado", cor: "#4a2c17" }],
  ].map(([cores, calcao, pele, cabelo], i) => Object.assign(pessoa("azul", "atacante", "azul", "", cabelo), { cores, calcao, pele, festa: i + 1 }));
  function prepararGente() { // pinta uma vez só, na primeira partida
    if (juiz.figura || !img.uniforme.naturalWidth) return;
    for (const p of [juiz, ...TORCEDORES]) {
      p.figura = pintarUniforme({ desenho: "lisa", cores: p.cores, calcao: p.calcao, meia: p === juiz ? "#262626" : "#ffffff" });
      if (p !== juiz) pintarPele(p.figura.getContext("2d"), p.pele, false);
      p.rig = montarRig(p.figura, RIG.atacante);
    }
  }
  // anda até o ponto e devolve true quando chega
  function andar(p, x, y, vel, dt) {
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), v = Math.min(vel, d / Math.max(dt, 0.001));
    p.vx = d ? dx / d * v : 0; p.vy = d ? dy / d * v : 0;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (Math.abs(p.vx) > 15) p.dir = p.vx > 0 ? 1 : -1;
    if (p.papel) animarMembros(p, dt);
    return d < 8;
  }
  // fora do cartão e da invasão ele acompanha a bola correndo rente à linha lateral, do lado de fora
  const LATERAL = { fora: 15, atras: 90, vel: 235 };
  function acompanhar(dt) {
    const alvo = limitar(bola.x + (juiz.x < bola.x ? -1 : 1) * LATERAL.atras, CAMPO.x1 + 40, CAMPO.x2 - 40);
    const longe = Math.abs(alvo - juiz.x), y = CAMPO.y1 - LATERAL.fora, volta = Math.abs(y - juiz.y) > 4;
    andar(juiz, longe > 24 ? alvo : juiz.x, y, volta ? 260 : Math.min(LATERAL.vel, longe * 2.2), dt);
    if (Math.abs(juiz.vx) < 15) juiz.dir = bola.x > juiz.x ? 1 : -1;
  }
  function chamarJuiz(quem, vitima) { // para do lado do faltoso em que não está quem caiu
    let lado = quem.x < vitima.x ? -1 : 1;
    if (quem.x + lado * 95 < CAMPO.x1 || quem.x + lado * 95 > CAMPO.x2) lado = -lado;
    Object.assign(juiz, { em: true, cartao: false, indo: "cartao", x: limitar(juiz.x, quem.x - 320, quem.x + 320), dir: -lado, alvo: { x: quem.x + lado * 95, y: Math.max(CAMPO.y1 + 4, quem.y - 4), dir: -lado } });
  }
  function atualizarJuiz(dt) {
    for (const p of saindo) p.foi = andar(p, p.x, BORDA, 150, dt);
    saindo = saindo.filter((p) => !p.foi);
    if (!juiz.em) return;
    if (juiz.indo === "cartao") {
      if (andar(juiz, juiz.alvo.x, juiz.alvo.y, 400, dt)) {
        juiz.dir = juiz.alvo.dir;
        if (!juiz.cartao && estado.falta && estado.falta.pausa - estado.pausa > 1.2) { juiz.cartao = true; estado.falta.quem.chao = 0; Som.tocar("apito"); }
      }
    } else if (juiz.indo === "lado") acompanhar(dt);
  }

  // de vez em quando a torcida pula para o campo e o Bolinha rouba a bola; o relógio para, o juiz apita, todo mundo volta
  // para a arquibancada e ele recomeça do meio
  const INVASAO = { espera: [25, 200], depois: [90, 200], juiz: 1.5, apito: 3.4, solta: 5, teto: 12 };
  const invasao = { espera: 60, t: 0, gente: [] };
  const cao = { em: false, x: 0, y: 0, vx: 0, vy: 0, dir: 1, morde: false, alvo: null };
  function zerarGente() {
    invasao.espera = entre(INVASAO.espera); invasao.gente = [];
    cao.em = cao.morde = false; saindo = [];
    Object.assign(juiz, { em: true, cartao: false, indo: "lado", x: CENTRO.x + 90, y: CAMPO.y1 - LATERAL.fora, vx: 0, vy: 0, dir: -1 });
  }
  function podeInvadir() {
    return !modoBolinha && estado.tempo > 10 && !bola.super && !bola.fora && !bola.noGol && !nasMaos(bola.dono) && !Controles.carregando()
      && (bola.dono || Math.hypot(bola.vx, bola.vy) < 400) && !gAzul.levado && !gVermelho.levado;
  }
  const naTela = (margem) => limitar(camera.x + margem + Math.random() * (VISTA - 2 * margem), CAMPO.x1 + 30, CAMPO.x2 - 30);
  const noCampo = () => CAMPO.y1 + 40 + Math.random() * (CAMPO.y2 - CAMPO.y1 - 70);
  function invadir() {
    estado.tela = "invasao";
    invasao.t = 0; invasao.apitou = invasao.latiu = false; juiz.cartao = false; juiz.indo = "lado";
    bola.dono = null; bola.recebe = bola.reposicao = null; bola.vx = bola.vy = bola.vz = bola.z = 0;
    mira.ativa = false;
    for (const p of todos) p.mergulho = p.rasteira = p.chao = p.dribla = p.susto = 0;
    pocas = [];
    invasao.gente = TORCEDORES.map((p, i) => Object.assign(p, { x: camera.x + VISTA * (0.1 + 0.2 * i), y: BORDA - 14, vel: 230 + Math.random() * 90, alvo: { x: naTela(80), y: noCampo() } }));
    Object.assign(cao, { em: true, morde: false, x: limitar(bolinha.x, camera.x + 60, camera.x + VISTA - 60), y: BORDA - 8, alvo: null });
    cao.lado = bola.x < cao.x ? -1 : 1; // de que lado ele chega na bola; fixo, senão ele hesita com ela embaixo dele
    Som.tocar("invasao");
  }
  function atualizarInvasao(dt) {
    const v = invasao, t = v.t += dt;
    for (const p of todos) mover(p, 0, 0, 0, dt);
    if (t > INVASAO.juiz && juiz.indo) juiz.indo = ""; // entra em campo atrás do Bolinha
    if (t > INVASAO.apito && !v.apitou) { v.apitou = true; Som.tocar("apito"); }
    for (const p of v.gente) {
      if (v.apitou) p.foi = andar(p, p.x, BORDA - 14, 340, dt);
      else if (andar(p, p.alvo.x, p.alvo.y, p.vel, dt)) p.alvo = { x: naTela(80), y: noCampo() };
    }
    if (v.apitou) v.gente = v.gente.filter((p) => !p.foi);
    // Bolinha: corre até a bola, morde, foge do juiz com ela e só larga no fim
    if (cao.em) {
      if (t > INVASAO.solta && (cao.morde || !v.latiu)) { cao.morde = false; v.latiu = true; bola.z = 6; Som.tocar("latido"); }
      if (t > INVASAO.solta) { if (andar(cao, limitar(bolinha.x, camera.x + 60, camera.x + VISTA - 60), BORDA - 8, 430, dt)) cao.em = false; }
      else if (!cao.morde) { if (andar(cao, bola.x - cao.lado * 30, bola.y, 460, dt)) { cao.dir = cao.lado; cao.morde = v.latiu = true; Som.tocar("latido"); } }
      else if (!cao.alvo || andar(cao, cao.alvo.x, cao.alvo.y, 400, dt)) {
        cao.alvo = { x: limitar(cao.x + (Math.random() < 0.5 ? -1 : 1) * (170 + Math.random() * 160), CAMPO.x1 + 60, CAMPO.x2 - 60), y: noCampo() };
      }
      if (cao.morde) { bola.x = cao.x + cao.dir * 34; bola.y = cao.y + 1; bola.z = 8; bola.giro += cao.vx * dt * 0.02; }
    }
    if (!juiz.indo) { if (t < INVASAO.solta) andar(juiz, cao.x - cao.dir * 70, Math.max(CAMPO.y1, cao.y - 4), 300, dt); else andar(juiz, CENTRO.x, CENTRO.y - 70, 520, dt); }
    if ((t > INVASAO.solta + 1 && !v.gente.length && !cao.em && Math.hypot(juiz.x - CENTRO.x, juiz.y - CENTRO.y + 70) < 20) || t > INVASAO.teto) recomecar();
  }
  function recomecar() {
    invasao.gente = []; cao.em = cao.morde = false; invasao.espera = entre(INVASAO.depois);
    juiz.x = CENTRO.x; juiz.y = CENTRO.y - 70; juiz.indo = "lado";
    posicionar(null);
    largar();
    estado.tela = "jogo";
    Som.tocar("apito");
  }

  // na competição o computador aperta para quem está goleando: conta a maior goleada nesta copa, as taças já ganhas e a
  // vantagem no placar, do segundo gol em diante. Quem passa raspando continua no jogo de sempre, quem está perdendo ganha
  // um alívio, e fora da competição nada muda. 0 é o jogo de sempre, 1 é o mais difícil
  const APERTO = { normal: 2.5, folga: 0.4, teto: 0.85, taca: 0.07, tacas: 4, gol: 0.2, gols: 3, vel: 70, bote: 1.4, rouba: 1.4, chute: 200, boa: 0.2, minha: 0.35, goleiro: 1, tonto: 0.6 };
  // nos torneios de 8 grupos o computador já começa mais forte e aperta um pouco a cada fase, até a final
  const DURO = { base: 0.15, fase: 0.05 };
  function aperto() {
    if (!naCopa || !copa) return 0;
    const duro = copa.grupos.length > 2 ? DURO.base + DURO.fase * copa.fase : 0;
    const vantagem = estado.gols[eu.time] - estado.gols[eu.time === "azul" ? "vermelho" : "azul"];
    const goleada = Math.max(0, ...copa.jogos.filter((g) => g[0] < copa.fase).map(([, a, b, ga, gb]) => a === copa.meu ? ga - gb : b === copa.meu ? gb - ga : 0));
    const tacas = Object.values(trofeus).reduce((s, n) => s + n, 0);
    return limitar(limitar((goleada - APERTO.normal) * APERTO.folga, 0, APERTO.teto) + Math.min(tacas, APERTO.tacas) * APERTO.taca
      + (vantagem > 0 ? Math.min(vantagem - 1, APERTO.gols) : vantagem) * APERTO.gol + duro, 0, 1);
  }
  const NIVEL = {
    rival: { vel: 80, salto: 130, reflexo: 0.2, erro: 80 },
    nosso: { vel: 120, salto: 210, reflexo: 0.27, erro: 60 },
  };
  // no modo goleiro quem chuta a gol é o companheiro do computador: o goleiro de lá precisa deixar passar mais
  NIVEL.esperto = { vel: 220, salto: 400, reflexo: 0.42, erro: 15 }; // o rival com aperto 1
  const misturar = (a, b, k) => Object.fromEntries(Object.keys(a).map((c) => [c, a[c] + (b[c] - a[c]) * k]));
  NIVEL.distraido = { vel: 45, salto: 70, reflexo: 0.12, erro: 130 };
  // goleiro: lê a trajetória, sai um pouco para fechar o ângulo, mergulha e agarra tudo que encosta nele
  NIVEL.pesado = { vel: 66, salto: 105, reflexo: 0.18, erro: 95 }; // o chefe robô tapa mais gol e se mexe menos
  function goleiro(g, dt, gx) {
    const lado = g === gAzul ? 1 : -1;          // para onde o goleiro olha
    const nivel = eu.papel === "goleiro" ? NIVEL.distraido : g.bicho && g.bicho.tipo === "chefe" ? NIVEL.pesado : !temGente(g.time) ? misturar(NIVEL.rival, NIVEL.esperto, aperto()) : misturar(NIVEL.nosso, NIVEL.rival, APERTO.goleiro * aperto()); // o goleiro contra a criança é mais fácil
    g.dir = lado;
    g.mergulho = Math.max(0, (g.mergulho || 0) - dt);
    g.jaViu = Math.max(0, (g.jaViu || 0) - dt);

    if (g.levado) { levar(g, dt); return; }
    if (preso(g)) { g.vx = g.vy = 0; return; }
    if (g === eu) { goleiroEu(g, dt, lado); if (!foraDaArea(g) || podeTomar(g, dt)) defender(g); return; }
    if (g.enganado > 0) { // caiu na cavadinha ou no chute falso: fica no chão até a bola chegar; se ela passar nele, ainda é dele
      g.enganado -= dt; g.vx = 0;
      if (g.jaViu > FINTA.lembra - FINTA.tempo) g.mergulho = Math.max(g.mergulho, 0.02); // no chute falso, só levanta no fim
      g.y = limitar(g.y + g.vy * dt, GOL.y1 + 40, GOL.y2 + 8); g.vy *= Math.exp(-3 * dt);
      defender(g); return;
    }
    // no super chute ele se joga na frente da bola com toda a coragem, e vai junto
    if (bola.super && bola.vx * lado < 0 && vaiEntrar(gx - lado * 44)) {
      const y = bola.y + bola.vy / bola.vx * (g.x - bola.x) + 24;
      g.mergulho = 0; mover(g, 0, limitar((y - g.y) / 12, -1, 1), 430, dt); g.dir = lado;
      defender(g); return;
    }

    if (!(g.turbo > 0) && voaNoChute(g, gx - lado * 44)) g.turbo = 0.5;
    if (g.turbo > 0) { g.mergulho = 0; voarNaBola(g, dt); g.y = limitar(g.y, GOL.y1 + 20, GOL.y2 + 26); defender(g); return; }

    // segurando a bola: espera os adversários recuarem e entrega para alguém do time
    if (bola.dono === g) {
      g.segura += dt;
      mover(g, 0, 0, 0, dt);
      if (g.salva > 0) return;
      const rivais = linha.filter((p) => p.time !== g.time);
      if (g.segura > 1 && (!rivais.some(devolveEspaco) || g.segura > 3)) repor(g);
      return;
    }

    const indoPraGol = !bola.fora && (lado === 1 ? bola.vx < -60 : bola.vx > 60);
    const distGol = Math.abs(bola.x - gx);
    g.pensa -= dt;
    if (g.pensa <= 0) {
      g.pensa = 0.1;
      let alvoY = MEIO_GOL + (bola.y - MEIO_GOL) * 0.35;
      let saida = 0;
      if (indoPraGol && Math.abs(bola.vx) > 1) {
        // onde a bola cruza a linha do goleiro
        const t = (g.x - bola.x) / bola.vx;
        if (t > 0) alvoY = bola.y + bola.vy * t + g.erro;
        g.tChega = t;
      } else {
        g.tChega = 99;
        g.erro = (Math.random() - 0.5) * 2 * nivel.erro; // cada chute ele lê com um erro diferente
        if (distGol < 420) {
          alvoY = bola.y;
          // sai do gol para fechar o ângulo quando o atacante vem com a bola
          if (bola.dono && bola.dono.time !== g.time) saida = limitar((420 - distGol) * 0.2, 0, 70);
        }
      }
      g.alvoY = limitar(alvoY + 28, GOL.y1 + 40, GOL.y2 + 4); // o meio do corpo na altura da bola
      g.alvoX = gx + lado * saida;
    }

    if (g.mergulho > 0) {
      // durante o mergulho o corpo vai no embalo
      g.y += g.vy * dt; g.vy *= Math.exp(-3 * dt);
      g.y = limitar(g.y, GOL.y1 + 40, GOL.y2 + 8);
    } else {
      const dy = g.alvoY - g.y;
      mover(g, 0, limitar(dy / 18, -1, 1), nivel.vel, dt);
      // mergulha quando a bola vai chegar logo e longe do corpo
      if (indoPraGol && g.tChega < nivel.reflexo && Math.abs(dy) > 16) {
        g.mergulho = 0.5;
        g.vy = limitar(dy / 0.3, -nivel.salto, nivel.salto);
      }
    }
    g.x += ((g.alvoX ?? gx) - g.x) * Math.min(1, dt * 5);
    g.dir = lado;
    defender(g);
  }

  // o companheiro mais livre recebe
  function repor(g) {
    const rivais = linha.filter((p) => p.time !== g.time);
    const folga = (p) => Math.min(...rivais.map((o) => dist(o, p)));
    passar(g, linha.filter((p) => p.time === g.time).reduce((a, b) => folga(a) >= folga(b) ? a : b));
    bola.reposicaoT = 1.8; // o recuo vale até a bola chegar
  }

  // goleiro controlado pela criança: anda dentro da área, pula no botão e repõe com passe ou chute
  const PULO = { vel: 520, tempo: 0.5, cansa: 0.3 };
  // fora da área: até onde vai (o meio do campo), velocidade com a bola no pé, instante sem ser roubado, chance de tomar a bola
  // de alguém encostando e a distância de que o rival arrisca com o gol vazio
  const SAIDA = { longe: CENTRO.x - CAMPO.x1, vel: 190, protege: 0.9, toma: 0.7, chute: 620 };
  const podeTomar = (g, dt) => !bola.dono || (bola.dono.time !== g.time && !bola.protegeT && (g.mergulho > 0 || Math.random() < SAIDA.toma * dt * 6));
  function voarNaBola(g, dt) {
    g.turbo -= dt;
    const dy = bola.y - bola.z + 34 - g.y;
    g.vx = 0; g.vy = limitar(dy / Math.max(dt, 0.001), -DEFESA.pulo, DEFESA.pulo);
    g.y += g.vy * dt; g.vy *= 0.2;
    if (g.turbo <= 0) g.vy = 0;
  }
  // com a luva acesa, o goleiro adversário voa em chute comum que vai entrar, na hora em que a bola está chegando
  function voaNoChute(g, gx) {
    if (!(g.brilho > 0) || !doRival(g) || bola.super || bola.dono || bola.fora || bola.noGol || bola.vx * g.dir > -300) return false;
    const falta = (Math.abs(bola.x - g.x) - DEFESA.alcance) / Math.abs(bola.vx), t = (gx - bola.x) / bola.vx;
    const cy = bola.y + bola.vy * t - RAIO_BOLA - Math.max(0, bola.z + bola.vz * t - 450 * t * t);
    return falta > 0 && falta < 0.3 && noVao(cy);
  }
  function goleiroEu(g, dt, lado) {
    if (g.salva > DEFESA.cena - DEFESA.preso) { g.vx = g.vy = 0; return; } // ainda no chão com a bola: o botão apertado agora vale quando levantar
    const e = g.susto > 0 ? { x: 0, y: 0 } : Controles.eixo();
    const aperto = Controles.pegarAperto() && !(g.susto > 0), forca = Controles.pegarChute(), passe = Controles.pegarPasse();
    const comBola = bola.dono === g, dentro = !foraDaArea(g);
    if (aperto) g.armou = comBola; // apertou para pular e agarrou no meio: soltar o botão não chuta
    g.cansa = Math.max(0, (g.cansa || 0) - dt);
    if (g.turbo > 0) { // pulo da super defesa: acompanha a bola
      voarNaBola(g, dt);
    } else if (g.mergulho > 0) {
      g.x += g.vx * dt; g.y += g.vy * dt;
      const k = Math.exp(-3 * dt);
      g.vx *= k; g.vy *= k;
    } else {
      mover(g, e.x, e.y, comBola ? (g.comPes ? SAIDA.vel : 130) : g.cansa > 0 ? 70 : foraDaArea(g) ? 215 : 180, dt);
      if (aperto && !comBola && !g.cansa) {
        // pula para onde está apontando; sem apontar, para o lado da bola
        let dx = e.x, dy = e.y;
        if (Math.hypot(dx, dy) < 0.25) { dx = 0; dy = bola.y + 28 < g.y ? -1 : 1; }
        const m = Math.hypot(dx, dy);
        g.vx = dx / m * PULO.vel; g.vy = dy / m * PULO.vel;
        g.mergulho = PULO.tempo; g.cansa = PULO.tempo + PULO.cansa;
        if (g.brilho > 0) { g.turbo = PULO.tempo; apagarLuva(g); respingo(g.x, g.y - 45); }
      }
    }
    // vai até o meio do campo
    const linhaGol = lado === 1 ? CAMPO.x1 : CAMPO.x2;
    let longe = limitar((g.x - linhaGol) * lado, 30, SAIDA.longe);
    g.y = limitar(g.y, CAMPO.y1, CAMPO.y2 + 6);
    // só sai e entra pela frente da área: seguindo a bola para os lados ele continua no gol
    if (longe <= AREA.larg && dentro) g.y = limitar(g.y, AREA.y1 + 40, AREA.y2);
    else if (longe <= AREA.larg && (g.y < AREA.y1 + 40 || g.y > AREA.y2)) {
      longe = AREA.larg + 1; g.y += limitar(MEIO_GOL + 28 - g.y, -1, 1) * 150 * dt; // voltando por fora, contorna até a frente
    }
    g.x = linhaGol + lado * longe;
    if (!foraDaArea(g)) g.dir = lado;
    if (!comBola) return;
    const fora = foraDaArea(g);
    if (fora && !g.comPes) { g.comPes = true; bola.reposicao = null; bola.protegeT = SAIDA.protege; } // pôs a bola no chão
    else if (!fora && g.comPes) { g.comPes = false; bola.reposicao = g; bola.reposicaoT = 0; }
    if (!g.comPes) g.segura += dt;
    const protege = g.comPes ? SAIDA.protege : PRESSAO.contraAtaque;
    if (passe || g.segura > 6) { repor(g); bola.protegeT = protege; } // defendeu, o time sai jogando sem perder a bola
    else if (forca !== null && g.armou) {
      const mirou = Math.hypot(e.x, e.y) > 0.2 && e.x * lado > -0.2; // nunca para o próprio gol
      chutar(g, mirou ? Math.max(e.x * lado, 0.3) * lado : lado, mirou ? e.y : 0, forca);
      bola.reposicaoT = 1.2;
      bola.protegeT = protege;
    }
  }

  // defesa: a bola desenhada encostou no goleiro, é dele
  function defender(g) {
    // do pé de um companheiro ele não toma: colado nele, a bola ia e voltava sem fim, com os adversários recuados
    if (bola.dono && bola.dono !== g && bola.dono.time === g.time) return;
    const cy = bola.y - RAIO_BOLA - bola.z;
    if (bola.dono !== g && bola.livreDe !== g && !bola.fora && !bola.noGol &&
        Math.abs(bola.x - g.x) < (g.turbo > 0 || (g.brilho > 0 && bola.super && bola.super !== g.time) ? DEFESA.alcance : corpoDe(g).largo + gorda) && cy > g.y - corpoDe(g).alto - gorda && cy < g.y + 6 + gorda) {
      if (g.turbo > 0 || (g.brilho > 0 && bola.super && bola.super !== g.time && !g.levado)) { superDefesa(g); return; }
      if ((bola.super ? bola.super !== g.time : gorda && !bola.dono && bola.vx * (g === gAzul ? -1 : 1) > (temGente(g.time) ? GIGANTE.firme : GIGANTE.leva)) && vaiEntrar(g === gAzul ? CAMPO.x1 : CAMPO.x2)) {
        if (!g.levado) {
          g.levado = true; g.voo = 0; g.mergulho = 0;
          estouro(bola.x, cy, 34, 560);
          if (!CALMO) { show.lento = 0.35; show.treme = 1; }
          Som.tocar("pancada");
        }
        return;
      }
      agarrar(g);
      Som.tocar("defesa");
    }
  }

  // marcação: cerca a esta distância, entre a bola e o gol, e de tempos em tempos dá o bote para roubar
  const MARCA = { longe: 110, espera: 1.7, bote: 0.6, rouba: 0.4 };
  // no 1 x 1 não há companheiro para ajudar a criança: o rival conduz mais devagar e erra mais o gol
  const SOZINHO = { vel: 135, boa: 0.4, rouba: 0.6 };
  // para quem passar: quem está livre, com o caminho limpo e mais à frente. Apontando, a criança escolhe
  const TOQUE_DE_BOLA = { nosso: 1.1, deles: 1.6, caminho: 34 };
  function paraQuem(p, aponta = null, alto = false) {
    const frente = p.time === "azul" ? 1 : -1, rivais = linha.filter((o) => o.time !== p.time);
    let melhor = null, nota = -Infinity;
    for (const o of companheiros(p)) {
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1;
      let n = Math.min(160, ...rivais.map((v) => dist(v, o))) + limitar(dx * frente, -200, 200) * 0.3;
      if (!alto && rivais.some((v) => { const k = ((v.x - p.x) * dx + (v.y - p.y) * dy) / (d * d); return k > 0.1 && k < 0.95 && Math.hypot(p.x + dx * k - v.x, p.y + dy * k - v.y) < TOQUE_DE_BOLA.caminho; })) n -= 150;
      if (p.lugar || alto) n -= Math.max(0, d - (alto ? LANCE.longe : 480)); // passe comprido demais não chega
      if (aponta && Math.hypot(aponta.x, aponta.y) > 0.25) n = (dx * aponta.x + dy * aponta.y) / d;
      else if (preso(o)) n -= 400; // na bolha ele não recebe
      if (alto && d < LANCE.perto) n -= 300; // lançamento é para quem está longe
      if (n > nota) { nota = n; melhor = o; }
    }
    return melhor;
  }
  // todos os de linha que a criança não controla
  function ia(p, dt) {
    const frente = p.time === "azul" ? 1 : -1;
    const gx = frente === 1 ? CAMPO.x2 : CAMPO.x1;
    if (noChao(p, dt)) return;
    p.cansa = Math.max(0, (p.cansa || 0) - dt);
    if (p.susto > 0) { p.comBola = 0; mover(p, 0, 0, 0, dt); return; } // pisou na lava ou está na bolha
    if (p.tonto > 0) { p.tonto -= dt; mover(p, 0, 0, 0, dt); return; } // levou o drible
    const time = companheiros(p), par = paraQuem(p); // no 1 x 1 não tem
    const rivais = linha.filter((o) => o.time !== p.time);
    const falta = Math.abs(gx - p.x);              // distância até a linha do gol
    const pressiona = eu.papel === "goleiro" && p.time !== eu.time;
    const forte = !temGente(p.time) ? aperto() : 0;
    let ax = 0, ay = 0, vel = (!temGente(p.time) && p !== tharcisio ? 205 : 195) + APERTO.vel * forte;

    if (devolveEspaco(p)) {
      // goleiro adversário com a bola na mão: volta para trás
      p.comBola = 0;
      mover(p, -frente, (p.y < CENTRO.y ? CENTRO.y - 90 - p.y : CENTRO.y + 90 - p.y) / 60, 230, dt);
      return;
    }
    if (!bola.dono && bola.recebe === p) {
      // o passe é para ele: vai ao encontro da bola
      p.comBola = 0;
      if (bola.cai) mover(p, segurar(p, (bola.cai.x - p.x) / 25, SEGURA.meio), (bola.cai.y - p.y) / 25, 240, dt); // na bola alta, espera onde ela vai cair
      else mover(p, segurar(p, (bola.x - p.x) / 40, SEGURA.meio), (bola.y + bola.vy * 0.15 - p.y) / 14, 225, dt);
      return;
    }
    if (bola.dono === p) {
      p.comBola = (p.comBola || 0) + dt;
      // conduz para o gol, desviando de quem está no caminho
      ax = frente;
      ay = (MEIO_GOL - p.y) / 120;
      const perto = rivais.find((o) => Math.abs(o.y - p.y) < 40 && (o.x - p.x) * frente > 0 && Math.abs(o.x - p.x) < 110);
      if (perto) ay += p.y > perto.y ? 1.2 : -1.2;
      vel = (par ? 175 : SOZINHO.vel) + (pressiona ? PRESSAO.vel : 0) + APERTO.vel * forte;
      p.pensa -= dt;
      if (p.pensa <= 0) {
        p.pensa = 0.4;
        if (falta < (raio.dono === p ? 560 : pressiona ? (foraDaArea(eu) ? SAIDA.chute : PRESSAO.chute) : 380 + APERTO.chute * forte) && (Math.random() < 0.45 || falta < 230)) {
          // a maioria vai no gol, rasteira; algumas saem altas ou para fora
          const boa = Math.random() < (par ? 0.75 : SOZINHO.boa) + APERTO.boa * forte;
          const mira = boa ? (Math.random() < 0.5 ? GOL.y1 + 18 + Math.random() * 40 : GOL.y2 - 18 - Math.random() * 40) : GOL.y1 - 40 + Math.random() * (GOL.y2 - GOL.y1 + 80);
          if (raio.dono === p && boa) armarSuper(p, gx - bola.x, mira - bola.y);
          else chutar(p, gx - p.x, mira - p.y, 0.45 + Math.random() * 0.4, boa);
          return;
        }
        // passa quando está marcado; o companheiro da criança devolve logo a bola para ela
        const livre = par && !rivais.some((o) => dist(o, par) < 55);
        const solta = par && linhaDe(p) ? avanco(p, p.x) : 0; // quem segura a posição não leva a bola para o ataque: toca, ou lança se chegou à linha sem ninguém livre
        if (solta > SEGURA.solta && livre && dist(p, par) > 90 && dist(p, par) < 620) { passar(p, par); return; }
        if (solta > SEGURA.lanca) { const longe = paraQuem(p, null, true); if (dist(p, longe) > LANCE.perto) lancar(p, longe); else passar(p, longe); return; }
        const marcado = rivais.some((o) => dist(o, p) < 75);
        const nosso = temGente(p.time), demora = p.comBola > (nosso ? TOQUE_DE_BOLA.nosso : TOQUE_DE_BOLA.deles) && (nosso || time.length > 1) && falta > 520; // perto do gol, em vez de tocar, chuta
        const quer = !par ? false : humano(par) ? (marcado || p.comBola > 0.9) : ((marcado || demora) && (par.x - p.x) * frente > (nosso && marcado && falta > 520 ? -160 : -60));
        if (livre && quer && dist(p, par) > 90 && dist(p, par) < 620 && Math.random() < 0.7) { passar(p, par); return; }
      }
    } else {
      p.comBola = 0;
      const nossa = bola.dono ? bola.dono.time === p.time : !!bola.reposicao && bola.reposicao.time === p.time;
      const espera = bola.reposicao && bola.reposicao.time !== p.time; // não corta a reposição
      if (!nasMaos(bola.dono) && !espera && !bola.fora && !(bola.dono && nossa) && alcanca(p, bola.x) && time.every((o) => (p.lugar && humano(o)) || !alcanca(o, bola.x) || dist(p, bola) <= dist(o, bola))) { // em time grande não se espera pela criança
        // o mais perto do time vai na bola, prevendo um pouco o movimento dela
        ax = bola.x + bola.vx * 0.25 - frente * 18 - p.x;
        ay = bola.y + bola.vy * 0.25 - p.y;
        if (bola.dono) {
          vel -= 15;
          p.boteT = (p.boteT ?? MARCA.espera) - dt;
          if (p.boteT < -MARCA.bote) p.boteT = (MARCA.espera - APERTO.bote * forte) * (0.7 + Math.random() * 0.6);
          if (p.boteT > 0) {
            ax = (bola.x - frente * MARCA.longe - p.x) / 25;
            ay = (bola.y - p.y) / 25;
          } else if (!p.cansa && !bola.protegeT && bola.dono.papel !== "goleiro" && dist(p, bola.dono) < RASTEIRA.perto && !(eu.papel === "goleiro" && p.time === eu.time) && Math.random() < RASTEIRA.computador * dt) {
            const v = bola.dono;
            darRasteira(p, v.x + v.vx * 0.2 - p.x, v.y + v.vy * 0.2 - p.y);
            return;
          }
        }
      } else {
        if (p.lugar) {
          // de 4 em diante o time anda em bloco com a bola, cada um no seu lugar
          const larg = CAMPO.x2 - CAMPO.x1, dela = ((bola.x - CENTRO.x) * frente) / larg + 0.5;
          let d = dela * 0.62 + p.lugar[1] * 0.56 - 0.12 + (espera ? -0.12 : !nossa ? -0.06 : grande && !linhaDe(p) ? SEGURA.sobe : 0.06);
          d = limitar(d, p.posicao === Z ? 0.08 : p.posicao === V ? 0.12 : 0.16, linhaDe(p) || (p.posicao === M ? 0.78 : 0.88) + (grande ? 0.04 : 0));
          ax = (CENTRO.x + (d - 0.5) * larg * frente - p.x) / 40;
          ay = (limitar(CENTRO.y + p.lugar[2] * (CAMPO.y2 - CAMPO.y1) * 0.44 + (bola.y - CENTRO.y) * 0.3, CAMPO.y1 + 30, CAMPO.y2 - 24) - p.y) / 40;
          vel = 190;
          if (raio.ativo && !espera && dist(p, raio) < SUPER.busca && alcanca(p, raio.x)) { ax = raio.x - p.x; ay = raio.y - p.y; }
          [ax, ay] = desviarDaLava(p, ax, ay);
          mover(p, ax, ay, vel, dt);
          return;
        }
        // o outro abre do lado oposto: na frente se a bola é nossa, atrás se não é
        const x = limitar(bola.x + frente * (espera ? -RECUO - 60 : nossa ? 230 : -210), CAMPO.x1 + 120, CAMPO.x2 - 120);
        // no 3 x 3 os dois sem a bola se dividem: um por cima, mais adiantado, e outro por baixo
        const perto = time.length > 1 ? [p, ...time].reduce((a, b) => dist(a, bola) <= dist(b, bola) ? a : b) : time[0];
        const outro = time.find((o) => o !== perto), cima = outro && (p.y === outro.y ? linha.indexOf(p) < linha.indexOf(outro) : p.y < outro.y);
        const y = !par ? CENTRO.y : outro ? CENTRO.y + (cima ? -130 : 130) : perto.y < CENTRO.y ? CENTRO.y + 115 : CENTRO.y - 105;
        ax = ((outro && !cima ? limitar(x - frente * 150, CAMPO.x1 + 120, CAMPO.x2 - 120) : x) - p.x) / 40; ay = (y - p.y) / 40;
        vel = 180;
        // quem não está na bola vai buscar o raio que caiu perto
        if (raio.ativo && !espera && dist(p, raio) < SUPER.busca) { ax = raio.x - p.x; ay = raio.y - p.y; }
      }
    }
    [ax, ay] = desviarDaLava(p, ax, ay);
    if (par) ax = segurar(p, ax, SEGURA.meio);
    if (modoBolinha && p.time !== eu.time) vel *= faseDaVez.ritmo;
    mover(p, ax, ay, vel, dt);
    // perto da bola, vira de frente para ela
    if (bola.dono !== p && dist(p, bola) < 44 && Math.abs(bola.x - p.x) > 4) p.dir = bola.x > p.x ? 1 : -1;
  }

  // os bonecos controlados pelo computador não ficam em cima dos outros
  function separar(p, dt) {
    if (preso(p)) return;
    for (const o of linha) {
      if (o === p || dist(p, o) > (o.time === p.time ? 70 : 48)) continue;
      if (o === bola.dono && o.time !== p.time && p.boteT <= 0) continue; // no bote chega junto
      p.y = limitar(p.y + (p.y >= o.y ? 1 : -1) * 90 * dt, CAMPO.y1, CAMPO.y2 + 6);
    }
  }

  // mira do chute: aparece perto do gol, com a bola no pé e de frente para ele.
  // Correndo, acompanha a direção; segurando o chute, cima e baixo movem a mira, inclusive para fora.
  let mira = { ativa: false, y: MEIO_GOL };
  const ALCANCE_MIRA = 760;
  function atualizarMira(e, frente, dt) {
    const gx = frente === 1 ? CAMPO.x2 : CAMPO.x1;
    const antes = mira.ativa;
    mira.ativa = bola.dono === eu && Math.abs(gx - bola.x) < (raio.meu ? SUPER.alcance : ALCANCE_MIRA) && eu.dir === frente && e.x * frente > -0.3;
    if (!mira.ativa) return;
    if (antes && Cmd.carregando()) {
      mira.y = limitar(mira.y + e.y * 270 * dt, GOL.y1 - 50, GOL.y2 + 50);
      return;
    }
    const alvo = Math.abs(e.y) > 0.25 ? (e.y < 0 ? GOL.y1 + 20 : GOL.y2 - 16) : limitar(bola.y, GOL.y1 + 16, GOL.y2 - 12);
    mira.y = antes ? mira.y + (alvo - mira.y) * (1 - Math.exp(-12 * dt)) : alvo;
  }
  function desenharMira() {
    const x = eu.time === "azul" ? CAMPO.x2 : CAMPO.x1, y = mira.y - RAIO_BOLA;
    const dentro = noVao(y);
    const cor = dentro ? "#f5c518" : "#ffffff";
    ctx.save();
    ctx.globalAlpha = dentro ? 1 : 0.7;
    ctx.lineCap = "round";
    ctx.setLineDash([2, 14]); ctx.lineWidth = 5; ctx.strokeStyle = piso.marca || "rgba(255,255,255,0.75)";
    const abre = raio.meu ? 0 : aberturaDaCurva(Controles.eixo(), x - bola.x, mira.y - bola.y); // a linha já mostra a curva
    ctx.beginPath(); ctx.moveTo(bola.x, bola.y - RAIO_BOLA); ctx.quadraticCurveTo((bola.x + x) / 2, (bola.y - RAIO_BOLA + y) / 2 + abre * 2, x, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(x, y);
    for (const [c, l] of [[TINTA, 9], [cor, 4.5]]) {
      ctx.strokeStyle = c; ctx.lineWidth = l;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(a * 11, b * 11); ctx.lineTo(a * 25, b * 25); }
      ctx.stroke();
    }
    ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // drible: arrancada curta com a bola saltando no pé; quem marca de perto fica parado um instante. Dá para emendar até três, cada um
  // para um lado: o seguinte vale até "emenda" depois do começo do anterior. O descanso conta do último, e cresce com quantos foram
  const DRIBLE = { vel: 470, tempo: 0.26, descanso: [1.8, 2.6, 3.6], emenda: 0.85, perto: 125, tonto: 0.55 };
  function contarDribles(p, dt) {
    if (!p.serie) return;
    p.serieT += dt;
    if (p.serie < DRIBLE.descanso.length && bola.dono === p && p.serieT < DRIBLE.emenda) return;
    p.cansa = Math.max(p.cansa, DRIBLE.descanso[p.serie - 1] - p.serieT); p.serie = 0; p.emenda = false;
  }
  function driblar(e) {
    let dx = e.x, dy = e.y;
    if (Math.hypot(dx, dy) < 0.25) { dx = eu.dir; dy = 0; }
    const m = Math.hypot(dx, dy);
    eu.vx = dx / m * DRIBLE.vel; eu.vy = dy / m * DRIBLE.vel;
    if (Math.abs(dx / m) > 0.2) eu.dir = dx > 0 ? 1 : -1;
    eu.dribla = eu.cansa = DRIBLE.tempo; eu.serie = (eu.serie || 0) + 1; eu.serieT = 0; eu.emenda = false;
    bola.vz = 180 + 30 * eu.serie; bola.protegeT = Math.max(bola.protegeT || 0, DRIBLE.tempo + 0.25);
    for (const o of linha) if (o.time !== eu.time && dist(o, eu) < DRIBLE.perto) o.tonto = DRIBLE.tonto * (1 - APERTO.tonto * aperto());
    if (eu.serie > 1) respingo(eu.x - eu.dir * 14, eu.y - 12, VENTO, eu.serie * 5); // o segundo e o terceiro levantam vento
    Som.tocar("chute");
  }

  // correr: segurando o botão ele vai mais rápido e a barra verde desce; soltando, ela sobe. Zerou, só corre de novo depois de recuperar um pouco
  const FOLEGO = { vel: 325, comBola: 290, gasta: 2.6, volta: 5, minimo: 0.3 };
  function correr(e, dt) { // devolve a velocidade da vez
    const quer = Cmd.correndo() && !eu.esgotado && !Cmd.carregando() && Math.hypot(e.x, e.y) > 0.3;
    eu.folego = limitar((eu.folego ?? 1) + (quer ? -dt / FOLEGO.gasta : dt / FOLEGO.volta), 0, 1);
    if (eu.folego <= 0) eu.esgotado = true; else if (eu.folego >= FOLEGO.minimo) eu.esgotado = false;
    return !quer ? 240 : bola.dono === eu ? FOLEGO.comBola : FOLEGO.vel;
  }

  // chapéu: toque rápido no correr com um marcador na frente. Na distância certa (de perto a longe) a bola passa por cima e
  // ele pega do outro lado; colado demais ou cedo demais, o marcador fica com ela
  const CHAPEU = { perto: 55, longe: 115, ve: 190, lado: 50, depois: 60, alto: 130, voo: 0.5, cedo: 0.45, colado: 0.2, desvio: 42 };
  function tentarChapeu(e) {
    let dx = e.x, dy = e.y;
    if (Math.hypot(dx, dy) < 0.25) { dx = eu.dir; dy = 0; }
    const m = Math.hypot(dx, dy); dx /= m; dy /= m;
    // o marcador mais próximo na direção em que estou indo
    let marcador = null, d = CHAPEU.ve;
    for (const o of linha) {
      const frente = (o.x - eu.x) * dx + (o.y - eu.y) * dy, lado = Math.abs((o.y - eu.y) * dx - (o.x - eu.x) * dy);
      if (o.time !== eu.time && frente > 0 && frente < d && lado < CHAPEU.lado) { marcador = o; d = frente; }
    }
    if (!marcador) return false;
    const certo = d >= CHAPEU.perto && d <= CHAPEU.longe;
    const tempo = certo ? CHAPEU.voo : d < CHAPEU.perto ? CHAPEU.colado : CHAPEU.cedo;
    // onde a bola cai: atrás dele se deu certo, no pé dele se errou
    const ate = certo ? d + CHAPEU.depois : d - 14;
    chapeu = {
      quem: eu, marcador, certo, tempo, t: 0, dx, dy,
      alto: certo ? CHAPEU.alto : d < CHAPEU.perto ? 30 : 90,
      bx: bola.x, by: bola.y, ex: eu.x, ey: eu.y,
      x: limitar(eu.x + dx * ate, CAMPO.x1 + 30, CAMPO.x2 - 30), y: limitar(eu.y + dy * ate, CAMPO.y1 + 8, CAMPO.y2 - 6),
    };
    bola.dono = null; bola.livreDe = null; bola.livreT = 0; bola.recebe = null; bola.curva = null;
    if (Math.abs(dx) > 0.2) eu.dir = dx > 0 ? 1 : -1;
    eu.chuteT = 0.32; eu.vx = eu.vy = 0;
    marcador.tonto = tempo; // fica olhando a bola passar
    Som.tocar("chute");
    return true;
  }
  // roda depois da física da bola: enquanto dura o chapéu, a posição dela é a do arco
  function atualizarChapeu(dt) {
    const c = chapeu, eu = c.quem;
    // o goleiro pegou, a lava queimou ou a bola saiu: o lance acabou
    if (bola.dono || bola.fora || bola.noGol || eu.susto > 0 || (!c.certo && preso(c.marcador))) { chapeu = null; return; }
    c.t += dt;
    const s = Math.min(1, c.t / c.tempo);
    bola.x = c.bx + (c.x - c.bx) * s; bola.y = c.by + (c.y - c.by) * s;
    bola.z = c.alto * Math.sin(s * Math.PI);
    bola.vx = bola.vy = bola.vz = 0;
    bola.giro += 0.2;
    if (c.certo) { // dá a volta nele por um lado enquanto a bola passa por cima
      const lado = (c.marcador.y > CENTRO.y ? -1 : 1) * (c.dx < 0 ? -1 : 1), volta = Math.sin(s * Math.PI) * CHAPEU.desvio * lado;
      const x = limitar(c.ex + (c.x - c.dx * 24 - c.ex) * s - c.dy * volta, CAMPO.x1 - 20, CAMPO.x2 + 20);
      const y = limitar(c.ey + (c.y - c.dy * 24 - c.ey) * s + c.dx * volta, CAMPO.y1, CAMPO.y2 + 6);
      eu.vx = (x - eu.x) / Math.max(dt, 0.001); eu.vy = (y - eu.y) / Math.max(dt, 0.001);
      eu.x = x; eu.y = y;
    }
    if (s < 1) return;
    chapeu = null;
    bola.z = 0;
    bola.dono = c.certo ? eu : c.marcador;
    bola.protegeT = 0.9;
    if (c.certo) c.marcador.tonto = 0.5;
    else { c.marcador.tonto = 0; eu.roubo = 1; Som.tocar("defesa"); }
  }

  Controles.podeFingir = () => mira.ativa && bola.dono === eu;
  const podeRasteira = () => bola.dono !== eu && bola.dono?.time !== eu.time && !devolveEspaco(eu);
  function jogador(dt) {
    const e = Cmd.eixo();
    const drible = Cmd.pegarDrible(), toque = Cmd.pegarChapeu();
    if (chapeu && chapeu.quem === eu) { Cmd.pegarChute(); Cmd.pegarPasse(); mira.ativa = false; return; } // no meio do chapéu
    eu.cansa = Math.max(0, (eu.cansa || 0) - dt);
    contarDribles(eu, dt);
    if (drible === true && eu.serie && eu.cansa) eu.emenda = true; // apertou no meio do drible: o próximo sai assim que este acabar
    if (eu.susto > 0) { mover(eu, 0, 0, 0, dt); Cmd.pegarChute(); Cmd.pegarPasse(); mira.ativa = false; return; }
    if (noChao(eu, dt)) { Cmd.pegarChute(); Cmd.pegarPasse(); mira.ativa = false; return; }
    if (toque && bola.dono === eu && !(eu.dribla > 0) && !devolveEspaco(eu) && tentarChapeu(e)) { mira.ativa = false; return; }
    if (drible === "finta") {
      if (Cmd.remoto) Object.assign(mira, Cmd.mira(eu));
      if (bola.dono === eu && mira.ativa && !(eu.dribla > 0) && !devolveEspaco(eu)) fingir(eu);
    } else if ((drible || eu.emenda) && !eu.cansa) {
      if (bola.dono === eu) driblar(e);
      else if (podeRasteira()) { // sem apontar, vai na direção da bola
        const parado = Math.hypot(e.x, e.y) < 0.25;
        darRasteira(eu, parado ? bola.x - eu.x : e.x, parado ? bola.y - eu.y : e.y);
        return;
      }
    }
    if (eu.dribla > 0) {
      eu.dribla = bola.dono === eu ? eu.dribla - dt : 0;
      eu.x = limitar(eu.x + eu.vx * dt, CAMPO.x1 - 20, CAMPO.x2 + 20);
      eu.y = limitar(eu.y + eu.vy * dt, CAMPO.y1, CAMPO.y2 + 6);
      return;
    }
    const frente = eu.time === "azul" ? 1 : -1;
    if (devolveEspaco(eu)) { // na bola do goleiro não se mexe: volta para trás
      mover(eu, -frente, e.y * 0.6, 240, dt);
      Cmd.pegarChute(); Cmd.pegarPasse();
      mira.ativa = false;
      return;
    }
    // mirando, cima e baixo vão para a mira e o boneco quase não sai do lugar
    mover(eu, e.x, mira.ativa && Cmd.carregando() ? e.y * 0.2 : e.y, correr(e, dt), dt);
    const forca = Cmd.pegarChute(), passe = Cmd.pegarPasse();
    if (Cmd.remoto) Object.assign(mira, Cmd.mira(eu)); // a mira vale como estava na tela do amigo
    else if (forca === null) atualizarMira(e, frente, dt); // no chute vale a mira que estava na tela
    if (forca !== null || passe) {
      const perto = !bola.fora && (bola.dono === eu || (!(bola.dono && bola.dono.papel === "goleiro") && dist(eu, bola) < 44 + gorda && bola.z < 30));
      if (perto && passe && companheiros(eu).length) {
        if (passe === "alto") lancar(eu, paraQuem(eu, e, true)); else passar(eu, paraQuem(eu, e));
        esperarTroca(eu);
      } else if (perto && forca !== null) {
        let dx = e.x, dy = e.y;
        if (Math.hypot(dx, dy) < 0.2) { dx = eu.dir; dy = 0; }
        // com a mira na tela a bola vai nela; sem mira, vai na direção apontada
        const comMira = mira.ativa && bola.dono === eu;
        if (comMira) { dx = (frente === 1 ? CAMPO.x2 : CAMPO.x1) - bola.x; dy = mira.y - bola.y; }
        mira.ativa = false;
        if (comMira && raio.meu && forca >= SUPER.vermelho) armarSuper(eu, dx, dy);
        else if (comMira && forca < CAVADINHA.toque && Math.abs(dx) < CAVADINHA.longe) cavar(eu, dx, dy);
        else {
          chutar(eu, dx, dy, forca, comMira);
          const abre = comMira ? aberturaDaCurva(e, dx, dy) : 0;
          if (abre) darCurva(dx, dy, abre);
        }
      }
    }
  }

  function marcarGol(time) {
    estado.gols[time]++;
    estado.tela = "gol";
    estado.pausa = 1.6;
    estado.ultimoGol = time;
    replay.pede = !!bola.super || !!bola.bike || golDecide(time);
    $("gols-azul").textContent = estado.gols.azul;
    $("gols-vermelho").textContent = estado.gols.vermelho;
    festejar(time, bola.bike);
  }
  function festejar(time, bike) {
    anotar("g", time, bike ? 1 : 0);
    if (online) online.calado = true; // os sons e as faíscas da festa já vão no gol
    soltarFesta(time, bike);
    if (online) online.calado = false;
  }
  function soltarFesta(time, bike) {
    Som.tocar("gol");
    if (modoBolinha && time === "azul") Som.tocar("latido");
    if (bike) { explodirBicicletas(time); return; }
    const gx = time === "azul" ? CAMPO.x2 : CAMPO.x1;
    const cores = ["#f5c518", "#ffffff", "#2563eb", "#dc2626", "#3dae4a"];
    for (let i = 0; i < 90; i++) {
      confete.push({
        x: gx + (Math.random() - 0.5) * 80, y: CENTRO.y - 60,
        vx: (Math.random() - 0.5) * 520, vy: -200 - Math.random() * 380,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
        c: cores[i % cores.length], vida: 1.6 + Math.random(),
      });
    }
  }

  // gol de bicicleta: no lugar do confete, voa bicicleta para todo lado
  const CORES_BICI = ["#f5c518", "#ffffff", "#2563eb", "#dc2626", "#3dae4a"], bicicletas = {};
  function explodirBicicletas(time) {
    estado.pausa = 2.4;
    Som.tocar("campainha");
    const x = time === "azul" ? CAMPO.x2 : CAMPO.x1, y = CENTRO.y - 20;
    if (!CALMO) show.treme = 0.5;
    estouro(x, y, 24, 520, VENTO);
    for (let i = 0; i < 46; i++) {
      const a = -Math.PI * (0.04 + 0.92 * Math.random()), v = 260 + Math.random() * 560;
      confete.push({ bici: 0.7 + Math.random() * 0.9, x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 60, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 11, c: CORES_BICI[i % 5], vida: 1.9 + Math.random() });
    }
  }
  // pintada uma vez por cor, com 64 x 44 no mundo
  function desenharBicicleta(x, y, k, cor, giro = 0) {
    let b = bicicletas[cor];
    if (!b) {
      b = bicicletas[cor] = tela(192, 132);
      const f = b.getContext("2d");
      f.scale(3, 3); f.lineCap = f.lineJoin = "round";
      const risca = (l, c, d) => { f.beginPath(); d(); f.lineWidth = l; f.strokeStyle = c; f.stroke(); };
      const rodas = () => { for (const rx of [15, 49]) { f.moveTo(rx + 10, 30); f.arc(rx, 30, 10, 0, Math.PI * 2); } };
      const quadroDela = () => { f.moveTo(15, 30); f.lineTo(24, 15); f.lineTo(43, 15); f.lineTo(30, 30); f.closePath(); f.moveTo(30, 30); f.lineTo(22.5, 10); f.moveTo(49, 30); f.lineTo(42, 9); };
      const pontas = () => { f.moveTo(18, 9.5); f.lineTo(27, 9.5); f.moveTo(42, 9); f.lineTo(48, 7); };
      risca(7, TINTA, rodas); risca(7.5, TINTA, quadroDela); risca(7, TINTA, pontas);
      risca(2.6, "#f7f4ef", rodas); risca(3.6, cor, quadroDela); risca(3, "#6b3f1d", pontas);
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(giro); ctx.drawImage(b, -32 * k, -22 * k, 64 * k, 44 * k); ctx.restore();
  }

  // ---------- replay do gol ----------
  // Cada aparelho guarda os últimos segundos do que desenhou e, no gol que merece, mostra de novo em câmera lenta. Na hora de pintar
  // o quadro o estado guardado entra no lugar do de verdade e sai logo depois: a partida, parada na comemoração, não é tocada.
  // Merece: bicicleta, super chute e o gol que decide, que é o de ouro ou o que desempata nos segundos finais (reta).
  // cena: folga antes da cena do super chute; antes: idem, antes de a bola sair num chute comum; maximo: o mais cedo que começa, contado do gol
  const REPLAY = { reta: 15, guarda: 4.2, passo: 1 / 30, cena: 0.2, antes: 0.9, maximo: 2.4, depois: 0.55, rapido: 0.75, lento: 0.4, teto: 5, trava: 0.5, folga: 0.3 };
  const replay = { pede: false, passa: false, t: 0, de: 0, ate: 0, visto: 0, resta: 0, acelera: 1 };
  let fita = { t: 0, tela: "", quadros: [] }; // armou, saiu e gol: quando começou a cena do super chute, a bola saiu do pé e entrou
  const outroTime = (time) => time === "azul" ? "vermelho" : "azul";
  const golDecide = (time) => estado.tempo <= REPLAY.reta && estado.gols[time] === estado.gols[outroTime(time)] + 1;
  const replayNaTela = () => replay.passa && estado.tela === "replay";
  function zerarReplay() { fita = { t: 0, tela: "", quadros: [] }; replay.pede = replay.passa = false; }
  function copiar(p) {
    const c = { ...p };
    if (p.m) c.m = { fase: p.m.fase, corpo: { ...p.m.corpo }, pernas: p.m.pernas.map((o) => ({ ...o })), bracos: p.m.bracos.map((o) => ({ ...o })) };
    if (p.cena) c.cena = { ...p.cena };
    return c;
  }
  const copiarLista = (l) => l.map((o) => ({ ...o }));
  function gravar(dt) {
    const tela = estado.tela, f = fita;
    if (tela !== f.tela) {
      if (tela === "jogo") { f.quadros = []; f.armou = f.saiu = f.gol = undefined; } // saída de bola, falta: o que veio antes é outro lance
      if (tela === "gol") f.gol = f.t;
      f.tela = tela;
    }
    if (tela !== "jogo" && tela !== "gol") return;
    f.t += dt;
    if (arma.p && !f.arma) f.armou = f.t;
    if (!bola.dono && f.dono && tela === "jogo") f.saiu = f.t;
    f.arma = arma.p; f.dono = bola.dono;
    const q = f.quadros, ultimo = q[q.length - 1];
    if (ultimo && f.t - ultimo.t < REPLAY.passo - 0.002) return;
    if (f.gol !== undefined && f.t > f.gol + REPLAY.depois + 0.1) return; // já tem o lance inteiro
    q.push({
      t: f.t, te: estado.t, eu, linha, todos: todos.slice(), saindo: saindo.slice(), gente: [...todos, ...saindo, juiz].map((p) => [p, copiar(p)]), cx: camera.x, cy: camera.y,
      bola: { ...bola }, arma: { p: arma.p, t: arma.t }, raio: { tipo: raio.tipo, ativo: raio.ativo, x: raio.x, y: raio.y, dono: raio.dono, prazo: raio.prazo },
      onda: { ...onda }, pato: { ...pato, fogo: pato.fogo && { ...pato.fogo } },
      pocas: copiarLista(pocas), estalos: copiarLista(estalos), rastro: copiarLista(rastro), faiscas: copiarLista(faiscas), ondas: copiarLista(ondas), confete: copiarLista(confete),
    });
    while (q[0].t < f.t - REPLAY.guarda) q.shift();
  }
  function comecarReplay() {
    const f = fita, q = f.quadros;
    replay.pede = replay.passa = false; replay.resta = replay.visto = 0;
    if (f.gol === undefined || !q.length) return; // entrou na sala agora: não viu o lance
    const cena = f.armou > f.gol - 3 ? f.armou - REPLAY.cena : Infinity, saiu = f.saiu === undefined ? f.gol : f.saiu;
    replay.saiu = saiu;
    replay.de = replay.t = Math.max(q[0].t, Math.min(cena, Math.max(saiu - REPLAY.antes, f.gol - REPLAY.maximo)));
    replay.ate = Math.min(q[q.length - 1].t, f.gol + REPLAY.depois);
    const dura = Math.max(0, saiu - replay.de) / REPLAY.rapido + Math.max(0, replay.ate - Math.max(saiu, replay.de)) / REPLAY.lento;
    replay.acelera = Math.max(1, dura / REPLAY.teto);
    replay.resta = dura / replay.acelera + (online ? REPLAY.folga : 0); // na sala o lance chega um pouco depois aos amigos
    replay.passa = dura > 0;
    if (online) for (const h of online.gente) h.pronto = false;
  }
  function andarReplay(dt) {
    replay.resta -= dt; replay.visto += dt;
    replay.t += dt * replay.acelera * (replay.t < replay.saiu ? REPLAY.rapido : REPLAY.lento);
    if (replay.t >= replay.ate) replay.passa = false;
  }
  const acabouReplay = () => replay.resta <= 0 || (online ? online.gente.every((h) => h.pronto || !h.p) : !replay.passa);
  function pularReplay() {
    if (!replayNaTela() || replay.visto < REPLAY.trava) return; // o toque que vinha da jogada não pula
    Som.tocar("toque");
    replay.passa = false;
    if (!online) return;
    if (online.dono) { const h = online.gente.find((o) => o.n === 0); if (h) h.pronto = true; } // a partida espera os outros
    else online.rede.mandar("m" + JSON.stringify({ t: "pronto" }));
  }
  if ($("replay")) { // a página antiga guardada no aparelho não tem
    $("replay").addEventListener("pointerdown", (e) => e.stopPropagation()); // não vira direcional
    $("replay").addEventListener("click", pularReplay);
  }
  // o quadro da vez, no meio do caminho entre dois guardados
  const ANDA = ["x", "y", "vx", "vy", "voo"], RELOGIOS = ["chuteT", "golpe", "rasteira", "chao", "susto", "mergulho", "salva", "turbo"];
  function comReplay(pintar) {
    const q = fita.quadros;
    let i = 0;
    while (i < q.length - 1 && q[i + 1].t <= replay.t) i++;
    const a = q[i], b = q[i + 1] || a, d = limitar(replay.t - a.t, 0, Math.max(0, b.t - a.t)), k = b === a ? 0 : d / (b.t - a.t);
    const meio = (de, para) => Math.abs(para - de) > 200 ? de : de + (para - de) * k, desce = (de, para) => para < de ? de + (para - de) * k : de; // relógio que subiu recomeçou
    const giros = (de, para) => de.map((o, j) => ({ a: meio(o.a, para[j].a), v: 0 }));
    const depois = new Map(b.gente), guardado = [], poe = (o, v) => { guardado.push([o, Object.fromEntries(Object.keys(v).map((c) => [c, o[c]]))]); Object.assign(o, v); };
    const antes = [eu, linha, todos, saindo, rastro, faiscas, ondas, confete, estalos, pocas];
    for (const [p, de] of a.gente) {
      const para = depois.get(p) || de, v = { ...de };
      for (const c of ANDA) if (de[c] !== undefined && para[c] !== undefined) v[c] = meio(de[c], para[c]);
      for (const c of RELOGIOS) if (de[c] > 0 && para[c] !== undefined) v[c] = desce(de[c], para[c]);
      if (de.m && para.m) v.m = { fase: meio(de.m.fase, para.m.fase), corpo: giros([de.m.corpo], [para.m.corpo])[0], pernas: giros(de.m.pernas, para.m.pernas), bracos: giros(de.m.bracos, para.m.bracos) };
      if (de.cena && para.cena) { v.cena = { ...de.cena }; for (const c in PARADO) v.cena[c] = meio(de.cena[c], para.cena[c]); }
      poe(p, v);
    }
    poe(bola, { ...a.bola, x: meio(a.bola.x, b.bola.x), y: meio(a.bola.y, b.bola.y), z: meio(a.bola.z, b.bola.z), giro: meio(a.bola.giro, b.bola.giro) });
    poe(arma, { p: a.arma.p, t: a.arma.p ? a.arma.t + d : a.arma.t }); poe(raio, a.raio); poe(pato, { ...a.pato, x: meio(a.pato.x, b.pato.x) }); poe(onda, { ...a.onda, x: meio(a.onda.x, b.onda.x) });
    poe(camera, { x: limitar(meio(a.cx, b.cx), 0, L - VISTA + folga), y: limitar(meio(a.cy, b.cy), 0, ALT - A) });
    poe(estado, { t: a.te + d }); poe(show, { treme: 0 }); poe(flash, { ativo: false }); // o clarão não pisca de novo
    const vivos = (l) => l.map((o) => ({ ...o, vida: o.vida - d })).filter((o) => o.vida > 0), voam = (l) => vivos(l).map((o) => Object.assign(o, { x: o.x + o.vx * d, y: o.y + o.vy * d })), passam = (l) => l.map((o) => ({ ...o, t: o.t + d }));
    ({ eu, linha, todos, saindo } = a);
    rastro = vivos(a.rastro); faiscas = voam(a.faiscas); ondas = passam(a.ondas).filter((o) => o.t < 0.5); estalos = passam(a.estalos); pocas = passam(a.pocas);
    confete = voam(a.confete); for (const c of confete) c.r += c.vr * d;
    if (a.bola.super && b.bola.super) for (const j of [0.5, 1]) rastro.push({ x: a.bola.x + (bola.x - a.bola.x) * j, y: a.bola.y - RAIO_BOLA - a.bola.z + (bola.y - bola.z - a.bola.y + a.bola.z) * j, vida: 0.45, bike: a.bola.bike }); // o fogo alcança a bola
    try { pintar(); } finally {
      for (const [o, v] of guardado.reverse()) Object.assign(o, v);
      [eu, linha, todos, saindo, rastro, faiscas, ondas, confete, estalos, pocas] = antes;
    }
  }

  // ---------- laço ----------
  // ---------- modo Bolinha: cachorros contra robôs ----------
  // um elemento por fase (ritmo é a velocidade dos robôs; pato, quando o dragão-pato vem e a que distância da jogada ele mira, se não for como o de sempre): o campo dela, o chefe no gol e a bola especial, que libera o Bolinha daquele elemento. Fase nova: "pronta"
  const FASES = [
    { id: "fogo", nome: "Fogo", campo: "vulcao", pronta: true, ritmo: 0.88 },
    { id: "agua", nome: "Água", campo: "mar", pronta: true, ritmo: 1.02, pato: { primeira: [3, 5], espera: [4.5, 7.5], naJogada: [80, 190] } },
    { id: "gelo", nome: "Gelo", campo: "gelo" },
    { id: "raio", nome: "Raio", campo: "estadio" },
    { id: "pedra", nome: "Pedra", campo: "rua" },
  ];
  const MEMORIA_BOLINHA = "futebol-bolinha", NOMES_CAES = ["Paçoca", "Pipoca", "Farofa", "Thor", "Mel", "Luna", "Nina", "Tufão", "Biscoito", "Amora", "Fubá", "Zeca"];
  let modoBolinha = false, faseDaVez = FASES[0], bolinhaNova = false, elementoDoBolinha = null; // null é o Bolinha de sempre
  let bolasGanhas = (() => { try { const l = JSON.parse(localStorage.getItem(MEMORIA_BOLINHA)); return Array.isArray(l) ? FASES.map((f) => f.id).filter((id) => l.includes(id)) : []; } catch (e) { return []; } })();
  const faseLiberada = (f) => { const i = FASES.indexOf(f); return !!f.pronta && (!i || bolasGanhas.includes(FASES[i - 1].id)); };
  function soltarBichos() {
    const racas = sortear(Object.keys(Bichos.RACAS).filter((r) => r !== "bolinha")), apelidos = sortear(NOMES_CAES);
    const agua = faseDaVez.id === "agua"; // o chefe e os robôs se vestem para a fase
    let robos = 0;
    todos.forEach((p, i) => {
      p.bicho = p === eu ? { tipo: "cao", raca: "bolinha", elemento: elementoDoBolinha, nome: "Bolinha" }
        : p.time === eu.time ? { tipo: "cao", raca: racas.pop(), nome: apelidos.pop() }
        : p.papel === "goleiro" ? { tipo: "chefe", agua } : { tipo: "robo", n: robos++, agua };
      p.bicho.t = i * 0.9;
    });
  }
  function recolherBichos() { for (const p of [...elenco, ...reforcos]) p.bicho = null; }
  // caixa da defesa, no tamanho do desenho: o chefe é mais largo e mais alto, o cachorro é mais baixo
  const corpoDe = (g) => !g.bicho ? { largo: 32, alto: PES + 8 } : g.bicho.tipo === "chefe" ? { largo: 42, alto: 126 } : { largo: 36, alto: 98 };
  function vencerFase() {
    bolinhaNova = !bolasGanhas.includes(faseDaVez.id);
    if (!bolinhaNova) return;
    bolasGanhas.push(faseDaVez.id); elementoDoBolinha = faseDaVez.id;
    try { localStorage.setItem(MEMORIA_BOLINHA, JSON.stringify(bolasGanhas)); } catch (e) { /* vale só até fechar */ }
  }

  function desenharBicho(p) {
    const b = p.bicho, c = p.papel === "atacante" ? poseDaBomba(p) : null, t = estado.t + b.t, cao = b.tipo === "cao", chefe = b.tipo === "chefe";
    const corre = Math.min(1, Math.hypot(p.vx, p.vy) / 190), pula = p.mergulho > 0 ? Math.sin((1 - p.mergulho / 0.5) * Math.PI) : 0;
    const tombado = p.caido || p.rasteira > 0 || p.chao > 0, k = cao ? (p.papel === "goleiro" ? 1.35 : 1.15) : chefe ? 0.95 : 1.12;
    const o = {
      raca: b.raca, elemento: b.elemento, agua: b.agua, tipo: b.n, t, fase: p.m ? p.m.fase : 0, corre: tombado || c ? 0 : corre, abre: pula, bandana: natal ? "#dc2626" : null,
      chute: p.chuteT > 0 ? 1 - p.chuteT / 0.32 : 0, pata: c ? c.perna : null, gorro: natal ? gorro : null, pisca: b.t,
      humor: p.susto > 0 || p.tonto > 0 || p.levado || p.caido ? "tonto" : (estado.tela === "gol" || estado.tela === "fim") && (estado.tela === "gol" ? estado.ultimoGol === p.time : estado.gols[p.time] > estado.gols[p.time === "azul" ? "vermelho" : "azul"]) ? "festa" : c ? "bravo" : "normal",
    };
    const festa = o.humor === "festa" ? Math.abs(Math.sin(t * 9)) * 13 : 0, alto = (c ? c.alto : 0) + pulinho(p) + festa + pula * (chefe ? 8 : 20), x = p.x + (c ? p.dir * c.x : 0);
    if (cima()) {
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(x + 4, p.y - 8, chefe ? 34 : 28, chefe ? 50 : 18, 0, 0, Math.PI * 2); ctx.fill();
      if (p === eu) { ctx.strokeStyle = piso.marca || "rgba(255,247,232,0.85)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, p.y - 12, 40, 0, Math.PI * 2); ctx.stroke(); }
      ctx.save(); ctx.translate(x, p.y - (chefe ? 42 : 12)); ctx.scale(p.dir, 1);
      if (!chefe) ctx.rotate(limitar(Math.atan2(p.vy, Math.max(90, Math.abs(p.vx))), -0.8, 0.8));
      if (p.levado) ctx.rotate(-p.voo);
      if (preso(p)) ctx.translate(0, -alto * 0.4);
      const q = k * (1 + alto / 220); ctx.scale(q, q);
      (cao ? Bichos.cachorroDeCima : chefe ? Bichos.chefeDeCima : Bichos.roboDeCima)(ctx, o);
      ctx.restore();
      if (preso(p)) bolhaEmVolta(p);
      if (b.nome) rotulo(b.nome, p.x, p.y - 38 - (preso(p) ? alto * 0.4 + 34 : 0), "#bcd3ff", 19);
      return;
    }
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(x - (cao ? p.dir * 8 : 0), p.y, Math.max(14, (chefe ? 44 : cao ? 32 : 25) - alto * 0.3), chefe ? 11 : 7.5, 0, 0, Math.PI * 2); ctx.fill();
    if (p === eu && estado.tela !== "inicio") { ctx.strokeStyle = piso.marca || "rgba(255,247,232,0.75)"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x - p.dir * 6, p.y, 36, 10, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.save();
    ctx.translate(x + (c && arma.p === p && !CALMO ? Math.sin(estado.t * 90) * 1.3 * c.fogo : 0), p.y - alto); ctx.scale(p.dir * k, k);
    const meio = chefe ? 66 : 36; // gira pelo meio do corpo
    if (p.levado) { ctx.translate(0, -meio - Math.sin(p.voo / VOLTA * Math.PI) * 70); ctx.rotate(-p.voo); ctx.translate(0, meio); }
    else if (tombado) { ctx.translate(0, -(chefe ? 34 : 18)); ctx.rotate(p.caido ? -1.5 : -0.5); ctx.translate(0, meio * (p.caido ? 0.9 : 0.6)); }
    else if (pula && cao) { ctx.translate(0, -meio); ctx.rotate((p.vy < 0 ? -0.55 : 0.4) * pula); ctx.translate(0, meio); }
    else if (c) { ctx.rotate(c.giro * 0.6); }
    (cao ? Bichos.cachorro : chefe ? Bichos.chefe : Bichos.robo)(ctx, o);
    if (c && c.fogo > 0.05) for (const [dx, i] of [[6, 1], [-4, 2], [14, 3]]) Bichos.chama(ctx, dx - 2, 2, 26 * c.fogo, 13, t, i, 0.3 * (i - 2));
    ctx.restore();
    if (preso(p)) bolhaEmVolta(p);
    if (b.nome && estado.tela !== "inicio") rotulo(b.nome, p.x, p.y - alto - (natal ? 96 : 80) * k - 2, p.time === "azul" ? "#bcd3ff" : "#ffc4c4", 19);
  }

  // dragão-pato: atravessa a tela voando e cospe uma bola de fogo, que abre uma poça de lava onde cai. Na fase da Água é uma bolha
  const PATO = { primeira: [7, 11], espera: [13, 22], vel: 340, alto: 185, cai: 0.6 };
  const pato = { em: false, x: 0, y: 0, dir: 1, espera: 8, alvo: null, sopra: 0, fogo: null };
  function zerarPato() { pato.em = false; pato.fogo = pato.alvo = null; pato.sopra = 0; pato.espera = entre(faseDaVez.pato ? faseDaVez.pato.primeira : PATO.primeira); }
  // um ponto à frente ou ao lado de quem tem a bola; null quando não há lugar: dentro do campo, fora das áreas e nunca em cima de quem tem a bola
  function pontoNaJogada([perto, longe]) {
    const p = bola.dono;
    if (!p || nasMaos(p)) return null;
    const frente = p.time === "azul" ? 0 : Math.PI;
    for (let i = 0; i < 12; i++) {
      const a = frente + (Math.random() - 0.5) * Math.PI, d = perto + Math.random() * (longe - perto);
      const c = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
      const naArea = c.y > AREA.y1 && c.y < AREA.y2 && (c.x < CAMPO.x1 + AREA.larg || c.x > CAMPO.x2 - AREA.larg);
      if (naArea || c.x < CAMPO.x1 + 40 || c.x > CAMPO.x2 - 40 || c.y < CAMPO.y1 + 30 || c.y > CAMPO.y2 - 20 || pocas.some((q) => dist(q, c) < 100)) continue;
      return c;
    }
    return null;
  }
  function chamarPato() {
    if (faseDaVez.pato) { // o ponto se escolhe na hora de soltar, quando ele chega perto da bola
      const dir = Math.random() < 0.5 ? -1 : 1;
      Object.assign(pato, { em: true, dir, alvo: { naJogada: faseDaVez.pato.naJogada }, y: limitar(bola.y, CAMPO.y1 + 60, CAMPO.y2 - 45), x: dir > 0 ? camera.x - 130 : camera.x + VISTA + 130, sopra: 0 });
      Som.tocar("quack");
      return;
    }
    const x1 = Math.max(CAMPO.x1 + AREA.larg + 90, camera.x + VISTA * 0.3), x2 = Math.min(CAMPO.x2 - AREA.larg - 90, camera.x + VISTA * 0.7);
    if (x2 < x1) { pato.espera = 1.5; return; } // a câmera está em cima de um gol: volta daqui a pouco
    const alvo = { x: x1 + Math.random() * (x2 - x1), y: CAMPO.y1 + 60 + Math.random() * (CAMPO.y2 - CAMPO.y1 - 105) };
    if (pocas.some((q) => dist(q, alvo) < 200)) { pato.espera = 1.5; return; }
    const dir = Math.random() < 0.5 ? -1 : 1;
    Object.assign(pato, { em: true, dir, alvo, y: alvo.y, x: dir > 0 ? camera.x - 130 : camera.x + VISTA + 130, sopra: 0 });
    Som.tocar("quack");
  }
  function atualizarPato(dt) {
    if (pato.fogo && (pato.fogo.t += dt / PATO.cai) >= 1) { // a poça já nasce na metade do aviso: a bola de fogo avisou antes
      const agua = faseDaVez.id === "agua";
      abrirPoca(pato.fogo.x, pato.fogo.y, agua); pocas[pocas.length - 1].t = LAVA.aviso * 0.5;
      if (agua) estalos.push({ x: pato.fogo.x, y: pato.fogo.y - 34, r: 40, t: 0 }); else estouro(pato.fogo.x, pato.fogo.y, 14, 260);
      Som.tocar(agua ? "bolha" : "queima"); pato.fogo = null;
    }
    if (!pato.em) { if ((pato.espera -= dt) <= 0) chamarPato(); return; }
    pato.x += pato.dir * PATO.vel * dt;
    pato.sopra = pato.fogo ? 1 : Math.max(0, pato.sopra - dt * 4);
    const naJogada = pato.alvo && pato.alvo.naJogada;
    if (pato.alvo && ((naJogada ? bola.x : pato.alvo.x) - pato.x) * pato.dir < 60 && pato.x > camera.x - 60 && pato.x < camera.x + VISTA + 60) {
      const alvo = naJogada ? pontoNaJogada(naJogada) : pato.alvo;
      if (alvo) { pato.fogo = { ...alvo, de: pato.x + pato.dir * 72, t: 0 }; pato.alvo = null; Som.tocar("quack"); }
    }
    const saiu = pato.dir > 0 ? pato.x > camera.x + VISTA + 160 : pato.x < camera.x - 160;
    if (saiu && pato.alvo) { pato.em = false; pato.alvo = null; pato.espera = 1; } // não achou onde soltar: volta logo
    else if (!pato.alvo && (pato.x < camera.x - 160 || pato.x > camera.x + VISTA + 160)) { pato.em = false; pato.espera = entre(faseDaVez.pato ? faseDaVez.pato.espera : PATO.espera); }
  }
  function desenharPato() {
    if (pato.fogo) {
      const { x, y, de, t } = pato.fogo, fx = de + (x - de) * t, fy = y - PATO.alto * (cima() ? 0.4 : 1) * (1 - t * t) - 26 * (1 - t);
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(x, y, 10 + 16 * t, 5 + 7 * t, 0, 0, Math.PI * 2); ctx.fill();
      if (faseDaVez.id === "agua") bolha(fx, fy - 6, 20 + 14 * t, 0); // cresce enquanto cai
      else { ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.atan2(PATO.alto * 2 * t, x - de) - Math.PI / 2 + Math.PI); Bichos.chama(ctx, 0, 10, 58, 36, estado.t, 1); ctx.restore(); }
    }
    if (!pato.em) return;
    ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.ellipse(pato.x, pato.y, 50, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(pato.x, pato.y - PATO.alto * (cima() ? 0.4 : 1)); ctx.scale(pato.dir * 1.15, 1.15); Bichos.dragao(ctx, { t: estado.t, sopra: pato.sopra, agua: faseDaVez.id === "agua" }); ctx.restore();
  }

  let ultimo = 0;
  function quadro(ts) {
    const dt = Math.min(0.033, (ts - ultimo) / 1000 || 0);
    ultimo = ts;
    if (visitante()) acompanharPartida(ritmo(dt));
    else if (!pausadoRetrato()) atualizar(ritmo(dt));
    if (online) mandarRetrato(ts);
    desenhar();
    if (estilo.n && !leve) { lento += (dt - lento) * 0.02; if (lento > 0.026) { leve = true; redimensionar(); } }
    requestAnimationFrame(quadro);
  }

  function atualizar(dt) { andarPartida(dt); gravar(dt); }
  function depoisDoGol() {
    if (estado.tempo <= 0 && !desempate()) { terminar(); return; }
    posicionar(outroTime(estado.ultimoGol));
    estado.tela = "jogo";
    Som.tocar("apito");
  }
  function andarPartida(dt) {
    estado.t += dt;
    for (const p of todos) animarMembros(p, arma.p && p !== arma.p ? dt * 0.06 : dt); // na cena do super chute os outros quase param
    for (const c of confete) {
      c.vy += 700 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.99; c.r += c.vr * dt; c.vida -= dt;
    }
    confete = confete.filter((c) => c.vida > 0);
    atualizarLuzia(dt);
    atualizarCamera(dt);
    if (!online) atualizarFlash(dt);
    atualizarSuper(dt);
    atualizarLuva(gAzul, dt); atualizarLuva(gVermelho, dt);
    atualizarJuiz(dt);

    if (estado.tela === "jogo" && arma.p) { atualizarArma(dt); return; }
    if (modoBolinha && estado.tela === "jogo") atualizarPato(dt);
    if (estado.tela === "jogo") {
      estado.tempo -= dt;
      if (!online && (invasao.espera -= dt) <= 0 && podeInvadir()) { invadir(); return; }
      if (eu.papel === "atacante") jogador(dt);
      if (online) for (const h of online.gente) if (h.cmd && h.p && estado.tela === "jogo") vezDe(h, dt);
      for (const p of linha) if (!humano(p)) { ia(p, dt); separar(p, dt); if (p.folego < 1) { p.folego = Math.min(1, p.folego + dt / FOLEGO.volta); p.esgotado = p.esgotado && p.folego < FOLEGO.minimo; } } // quem a pessoa largou cansado descansa
      goleiro(gAzul, dt, CAMPO.x1 + 44);
      goleiro(gVermelho, dt, CAMPO.x2 - 44);
      if (estado.tela === "jogo") disputa(dt); // uma rasteira pode ter parado o jogo
      if (bola.reposicao && bola.dono !== bola.reposicao) {
        bola.reposicaoT -= dt;
        if (bola.dono || bola.reposicaoT <= 0) bola.reposicao = null;
      }
      atualizarLava(dt); atualizarOnda(dt);
      atualizarBola(dt);
      if (chapeu) atualizarChapeu(dt);
      conferirTroca(dt);
      if (estado.tempo <= 0 && estado.tela !== "gol" && !desempate()) terminar(); // no gol de ouro, primeiro a comemoração
    } else if (estado.tela === "legenda") {
      estado.lida += dt;
      if (online && (estado.lida > LEGENDA.sala || online.gente.every((h) => h.pronto || !h.p))) rolar();
    } else if (estado.tela === "gol") {
      atualizarOnda(dt);
      atualizarBola(dt);
      for (const p of todos) if (p.levado) levar(p, dt); else mover(p, 0, 0, 0, dt);
      estado.pausa -= dt;
      if (estado.pausa <= 0) {
        if (replay.pede) { comecarReplay(); estado.tela = "replay"; } else depoisDoGol();
      }
    } else if (estado.tela === "replay") {
      for (const p of todos) if (p.levado) levar(p, dt); else mover(p, 0, 0, 0, dt);
      andarReplay(dt);
      if (acabouReplay()) { largar(); replay.passa = false; depoisDoGol(); } // o que foi apertado durante o replay não vira jogada
    } else if (estado.tela === "falta") {
      for (const p of todos) mover(p, 0, 0, 0, dt);
      estado.pausa -= dt;
      if (estado.pausa <= 0) cobrarFalta();
    } else if (estado.tela === "invasao") {
      atualizarInvasao(dt);
    } else if (estado.tela === "inicio" || estado.tela === "fim") {
      if (festaDaTaca() && confete.length < 160) {
        confete.push({ x: camera.x + Math.random() * VISTA, y: camera.y - 20, vx: (Math.random() - 0.5) * 160, vy: Math.random() * 60, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
          c: ["#f5c518", "#ffffff", "#2563eb", "#dc2626", "#3dae4a"][Math.floor(Math.random() * 5)], vida: 1.6 });
      }
      // os goleiros se mexem devagar no fundo
      gAzul.y = MEIO_GOL + 28 + Math.sin(estado.t * 0.8) * 30;
      gVermelho.y = MEIO_GOL + 28 + Math.sin(estado.t * 0.7 + 1) * 30;
    }
  }


  // ---------- personagens da arquibancada e do céu ----------
  const TINTA = "#1a1a1a";
  function rotulo(texto, x, y, cor, tam = 16) {
    if (estilo.n && ctx === principal && !Estilos.quebrado) { rotulos.push([texto, x, y, cor, tam, ctx.getTransform()]); return; }
    ctx.font = '700 ' + tam + 'px "Fredoka", "Trebuchet MS", sans-serif';
    ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    ctx.lineJoin = "round"; ctx.lineWidth = 5; ctx.strokeStyle = TINTA;
    ctx.strokeText(texto, x, y);
    ctx.fillStyle = cor; ctx.fillText(texto, x, y);
  }
  function forma(desenho, cor, linha = 3) {
    ctx.beginPath(); desenho();
    if (cor) { ctx.fillStyle = cor; ctx.fill(); }
    ctx.lineWidth = linha; ctx.strokeStyle = TINTA; ctx.stroke();
  }

  // frase grande no meio da tela, que entra crescendo; t é o tempo desde que apareceu
  function frase(linhas, t, cor, tam, y) {
    const e = Math.min(1, t / 0.18), k = e * (1 + Math.sin(e * Math.PI) * 0.25);
    if (k <= 0) return;
    ctx.save();
    ctx.translate(VISTA / 2, y); ctx.scale(k, k); ctx.rotate(-0.03);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.font = "700 " + tam + 'px "Fredoka", "Trebuchet MS", sans-serif';
    linhas.forEach((l, i) => {
      const ly = (i - (linhas.length - 1) / 2) * tam * 1.12;
      ctx.lineWidth = tam * 0.26; ctx.strokeStyle = TINTA; ctx.strokeText(l, 0, ly);
      ctx.fillStyle = cor; ctx.fillText(l, 0, ly);
    });
    ctx.restore();
  }
  function desenharFrases() {
    if (estado.tela === "gol" && natal) frase(["HOO HOO HOO!"], 1.6 - estado.pausa, "#ffffff", 118, 330);
    if (estado.tela === "falta") {
      const t = estado.falta.pausa - estado.pausa;
      if (estado.falta.vermelho && t > 1.3) return; // sai da frente do cartão
      if (natal) frase(["NA LISTA DOS MALVADOS", "QUE NÃO GANHARÃO PRESENTES!!"], t, "#ffd84d", 47, 250);
      else frase(["Falta!"], t, "#ffd84d", 96, 250);
    }
  }

  // gorro de Natal: x e y no meio da barra branca, largura da cabeça, linha do contorno
  function gorro(x, y, larg, linha) {
    ctx.save(); ctx.translate(x, y); ctx.scale(larg / 100, larg / 100); ctx.lineJoin = "round";
    forma(() => { ctx.moveTo(-46, 0); ctx.bezierCurveTo(-44, -40, -18, -62, 6, -56); ctx.bezierCurveTo(30, -48, 42, -26, 46, 0); ctx.closePath(); }, "#dc2626", linha);
    forma(() => { ctx.moveTo(4, -56); ctx.bezierCurveTo(-34, -70, -66, -52, -66, -22); ctx.bezierCurveTo(-52, -36, -36, -38, -22, -34); }, "#dc2626", linha);
    forma(() => ctx.arc(-66, -16, 13, 0, Math.PI * 2), "#ffffff", linha);
    forma(() => ctx.roundRect(-53, -10, 106, 21, 10), "#ffffff", linha);
    ctx.restore();
  }

  // Vovó Luzia (posição na tela, não no campo): atravessa o céu montada num cigarro gigante, deixando fumaça
  const luzia = { x: -140, y: 70, dir: 1, espera: 2, fumaca: [] };
  function atualizarLuzia(dt) {
    for (const f of luzia.fumaca) { f.x += f.vx * dt; f.y += f.vy * dt; f.r += 10 * dt; f.vida -= dt; }
    luzia.fumaca = luzia.fumaca.filter((f) => f.vida > 0);
    if (luzia.espera > 0) { luzia.espera -= dt; return; }
    luzia.x += luzia.dir * 95 * dt;
    luzia.y = (natal ? 112 : 96) + Math.sin(estado.t * 1.7) * 12;
    // fumacinha sai da brasa, atrás
    luzia.acum = (luzia.acum || 0) + dt;
    while (luzia.acum > 0.07) {
      luzia.acum -= 0.07;
      luzia.fumaca.push({ x: luzia.x - luzia.dir * 66, y: luzia.y + 8, vx: -luzia.dir * 20 + (Math.random() - 0.5) * 12, vy: -14 - Math.random() * 10, r: 5, vida: 1.6 });
    }
    const some = natal ? 270 : 160; // o trono com os alces é mais comprido
    if (luzia.x > VISTA + some || luzia.x < -some) {
      luzia.dir *= -1;
      luzia.espera = 5 + Math.random() * 6;
    }
  }
  const FALA_LUZIA = "Comprem minhas marmitas!";
  // balão embaixo dela, para o placar não cobrir; não sai da tela enquanto ela aparece
  function desenharFala() {
    const w = 226, h = 32, topo = 136;
    const x = limitar(luzia.x, w / 2 + 8, VISTA - w / 2 - 8);
    const bico = limitar(luzia.x, x - w / 2 + 22, x + w / 2 - 22);
    forma(() => {
      ctx.roundRect(x - w / 2, topo, w, h, 14);
    }, "#ffffff");
    forma(() => { ctx.moveTo(bico - 9, topo + 1); ctx.lineTo(bico, topo - 11); ctx.lineTo(bico + 9, topo + 1); }, "#ffffff");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(bico - 8, topo, 16, 4);
    ctx.font = '700 16px "Fredoka", "Trebuchet MS", sans-serif';
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = TINTA;
    ctx.fillText(FALA_LUZIA, x, topo + h / 2 + 1);
  }
  function desenharAlce(x, y, fase, nariz) {
    const t = estado.t * 11 + fase, pelo = "#a8713f";
    ctx.save(); ctx.translate(x, y + Math.sin(t) * 2.5);
    // pernas no galope
    for (const [px, f] of [[-12, 0], [-8, 0.9], [9, 2.6], [13, 3.4]]) {
      ctx.save(); ctx.translate(px, 6); ctx.rotate(Math.sin(t + f) * 0.75);
      forma(() => ctx.roundRect(-2.5, 0, 5, 19, 2), pelo, 2);
      ctx.fillStyle = TINTA; ctx.fillRect(-2.5, 15, 5, 4); ctx.restore();
    }
    forma(() => ctx.ellipse(-20, -5, 5, 3.5, -0.6, 0, Math.PI * 2), "#f5e6cf", 2);
    forma(() => ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2), pelo, 2.5);
    forma(() => { ctx.moveTo(8, -5); ctx.lineTo(17, -24); ctx.lineTo(27, -20); ctx.lineTo(19, 3); }, pelo, 2.5);
    // chifres largos, de alce
    for (const [ox, inc] of [[19, -0.45], [24, 0.2]]) {
      ctx.save(); ctx.translate(ox, -31); ctx.rotate(inc);
      forma(() => { ctx.moveTo(-2, 0); ctx.lineTo(-3, -8); ctx.lineTo(-12, -11); ctx.lineTo(-9, -15); ctx.lineTo(-10, -22); ctx.lineTo(-4, -17); ctx.lineTo(0, -24); ctx.lineTo(4, -17); ctx.lineTo(10, -21); ctx.lineTo(8, -12); ctx.lineTo(3, -8); ctx.lineTo(2, 0); ctx.closePath(); }, "#ecd2a0", 2);
      ctx.restore();
    }
    forma(() => ctx.ellipse(26, -25, 11, 8, 0.3, 0, Math.PI * 2), pelo, 2.5);
    ctx.fillStyle = TINTA; ctx.beginPath(); ctx.arc(26, -28, 1.7, 0, 7); ctx.fill();
    forma(() => ctx.arc(36, -21, nariz ? 4.5 : 3, 0, Math.PI * 2), nariz ? "#ef4444" : "#4a2c17", 2);
    // coleira
    ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(10, -9); ctx.lineTo(23, -4); ctx.stroke();
    ctx.restore();
  }
  function desenharNoel() {
    for (const f of luzia.fumaca) { // brilho de neve atrás do trono
      ctx.globalAlpha = Math.max(0, f.vida / 1.6);
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, 5 - f.r * 0.18), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (luzia.x < -260 || luzia.x > VISTA + 260) return;
    const t = estado.t;
    ctx.save();
    ctx.translate(luzia.x, luzia.y - 8); ctx.scale(luzia.dir, 1);
    // cordas da mão até a coleira de cada alce
    for (const [x, y, f] of [[98, 8, 0], [158, 2, 1.7]]) {
      const cy = y + Math.sin(t * 11 + f) * 2.5;
      for (const [cor, l] of [[TINTA, 4.5], ["#c98a3a", 2]]) { ctx.strokeStyle = cor; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(-8, -10); ctx.quadraticCurveTo((x - 8) / 2, 10, x + 16, cy - 6); ctx.stroke(); }
    }
    desenharAlce(98, 8, 0, false); desenharAlce(158, 2, 1.7, true);
    ctx.translate(-36, 0); ctx.rotate(Math.sin(t * 1.7 + 1) * 0.04);
    // trono: encosto alto dourado com estofado vermelho, sobre esquis
    forma(() => { ctx.moveTo(-34, 30); ctx.lineTo(34, 30); ctx.quadraticCurveTo(46, 30, 44, 18); }, null, 7);
    ctx.strokeStyle = "#f5c518"; ctx.lineWidth = 3; ctx.stroke();
    for (const x of [-20, 18]) forma(() => ctx.rect(x - 2.5, 16, 5, 13), "#f5c518", 2);
    forma(() => { ctx.moveTo(-34, 14); ctx.lineTo(-32, -52); ctx.quadraticCurveTo(-24, -66, -14, -54); ctx.lineTo(-12, 14); ctx.closePath(); }, "#f5c518", 3);
    forma(() => ctx.roundRect(-28, -46, 12, 50, 5), "#b91c1c", 2);
    forma(() => ctx.arc(-24, -64, 5, 0, Math.PI * 2), "#ef4444", 2);
    forma(() => ctx.roundRect(-34, 4, 64, 15, 6), "#f5c518", 3);
    // Papai Noel sentado
    forma(() => { ctx.moveTo(4, -4); ctx.lineTo(24, -4); ctx.lineTo(25, 12); ctx.lineTo(16, 12); ctx.lineTo(15, 5); ctx.lineTo(2, 5); ctx.closePath(); }, "#dc2626", 2.5);
    forma(() => ctx.roundRect(14, 10, 17, 9, 4), TINTA, 2);
    forma(() => ctx.ellipse(-1, -11, 17, 17, 0, 0, Math.PI * 2), "#dc2626", 3);
    ctx.fillStyle = TINTA; ctx.fillRect(-17, -7, 32, 5);
    forma(() => ctx.rect(4, -9, 8, 8), "#f5c518", 1.5);
    forma(() => ctx.arc(1, -36, 13, 0, Math.PI * 2), "#f1c27d", 3);
    forma(() => { ctx.moveTo(-11, -38); ctx.quadraticCurveTo(-13, -14, 5, -11); ctx.quadraticCurveTo(19, -14, 15, -32); ctx.quadraticCurveTo(8, -28, 2, -31); ctx.quadraticCurveTo(-6, -30, -11, -38); }, "#ffffff", 2.5);
    ctx.fillStyle = TINTA; ctx.beginPath(); ctx.arc(7, -38, 1.7, 0, 7); ctx.fill();
    forma(() => ctx.arc(14, -34, 3, 0, Math.PI * 2), "#f0a58a", 1.8);
    gorro(1, -46, 30, 8);
    // braço com a corda
    ctx.lineCap = "round";
    for (const [cor, l] of [[TINTA, 11], ["#dc2626", 6.5]]) { ctx.strokeStyle = cor; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(-3, -18); ctx.lineTo(23, -11); ctx.stroke(); }
    forma(() => ctx.arc(27, -10, 5, 0, Math.PI * 2), "#ffffff", 2);
    ctx.restore();
    rotulo("Papai Noel", luzia.x - luzia.dir * 36, luzia.y - 82, "#ffffff");
  }
  function desenharLuzia() {
    if (natal) { desenharNoel(); return; }
    for (const f of luzia.fumaca) {
      ctx.globalAlpha = Math.max(0, f.vida / 1.6) * 0.7;
      ctx.fillStyle = "#e9e9ee";
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (luzia.x < -150 || luzia.x > VISTA + 150) return;
    const t = estado.t;
    ctx.save();
    ctx.translate(luzia.x, luzia.y);
    ctx.rotate(Math.sin(t * 1.7 + 1) * 0.06);
    ctx.scale(luzia.dir, 1);
    // perninhas balançando
    for (const [px, fase] of [[-6, 0], [6, 1.4]]) {
      const a = Math.sin(t * 5 + fase) * 0.35;
      ctx.save(); ctx.translate(px, 4); ctx.rotate(a);
      forma(() => ctx.rect(-3, 0, 6, 18), "#f1c27d", 2.5);
      forma(() => ctx.ellipse(3, 20, 7, 4, 0, 0, Math.PI * 2), "#7c3aed", 2.5);
      ctx.restore();
    }
    // cigarro: brasa atrás, papel branco, filtro laranja na frente
    forma(() => ctx.roundRect(-62, -2, 124, 15, 7), "#ffffff");
    forma(() => ctx.roundRect(34, -2, 28, 15, [0, 7, 7, 0]), "#f59e0b");
    ctx.fillStyle = "#b45309"; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(40 + i * 6, 3 + (i % 2) * 5, 1.3, 0, 7); ctx.fill(); }
    forma(() => ctx.roundRect(-66, -2, 9, 15, [7, 0, 0, 7]), "#9ca3af");
    const brilho = 0.6 + Math.sin(t * 9) * 0.4;
    ctx.fillStyle = `rgba(255,${80 + brilho * 80},40,1)`;
    ctx.beginPath(); ctx.ellipse(-66, 5.5, 3, 6, 0, 0, Math.PI * 2); ctx.fill();
    // vestido
    forma(() => { ctx.moveTo(-16, 2); ctx.quadraticCurveTo(-18, -26, 0, -30); ctx.quadraticCurveTo(18, -26, 16, 2); ctx.closePath(); }, "#db2777");
    ctx.fillStyle = "#fbcfe8"; for (const [bx, by] of [[-7, -12], [5, -18], [7, -4], [-3, -22]]) { ctx.beginPath(); ctx.arc(bx, by, 2.2, 0, 7); ctx.fill(); }
    // xale ao vento
    const ondula = Math.sin(t * 8) * 4;
    forma(() => { ctx.moveTo(-10, -28); ctx.quadraticCurveTo(-26, -30 + ondula, -40, -22 - ondula); ctx.lineTo(-34, -16); ctx.quadraticCurveTo(-22, -22, -8, -20); ctx.closePath(); }, "#a78bfa", 2.5);
    // braço segurando o cigarro
    forma(() => { ctx.moveTo(6, -22); ctx.quadraticCurveTo(18, -12, 24, 0); }, null, 7);
    ctx.strokeStyle = "#db2777"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(6, -22); ctx.quadraticCurveTo(18, -12, 24, 0); ctx.stroke();
    forma(() => ctx.arc(24, 1, 4.5, 0, Math.PI * 2), "#f1c27d", 2.5);
    // cabeça, coque e óculos
    forma(() => ctx.arc(-11, -50, 8, 0, Math.PI * 2), "#d1d5db");
    forma(() => ctx.arc(0, -44, 14, 0, Math.PI * 2), "#f1c27d");
    forma(() => { ctx.arc(-1, -47, 14, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(4, -52, -14, -44); }, "#e5e7eb", 2.5);
    ctx.lineWidth = 2; ctx.strokeStyle = TINTA;
    ctx.beginPath(); ctx.arc(6, -44, 4, 0, 7); ctx.moveTo(14, -44); ctx.arc(12, -44, 2.5, 0, 7); ctx.stroke();
    ctx.fillStyle = TINTA; ctx.beginPath(); ctx.arc(6.5, -44, 1.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -38, 4, 0.2, Math.PI - 0.6); ctx.stroke();
    ctx.fillStyle = "rgba(244,114,182,0.6)"; ctx.beginPath(); ctx.arc(1, -38, 3, 0, 7); ctx.fill();
    ctx.restore();
    rotulo("Vovó Luzia", luzia.x, luzia.y - 64, "#fbcfe8");
    if (luzia.x > -40 && luzia.x < VISTA + 40) desenharFala();
  }

  // torcida tirando foto: brilhos pequenos o tempo todo e, com perigo de gol, celulares para cima e um clarão que atrapalha.
  // Um clarão por vez e com intervalo longo: tela piscando rápido é perigosa para quem tem epilepsia fotossensível
  const FLASH = { perto: 560, aviso: 0.55, dura: 1.3, espera: 7, forca: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.3 : 0.9 };
  const flash = { t: 0, ativo: false, espera: 4, x: 0, lado: 1, brilhos: [], prox: 0 };
  function zerarFlash() { flash.ativo = false; flash.espera = 4; }
  function atualizarFlash(dt) {
    for (const b of flash.brilhos) b.vida -= dt;
    flash.brilhos = flash.brilhos.filter((b) => b.vida > 0);
    flash.prox -= dt;
    if (flash.prox <= 0) {
      flash.prox = 0.35 + Math.random() * 0.5;
      flash.brilhos.push({ x: camera.x + Math.random() * VISTA, y: 70 + Math.random() * 85, r: 9 + Math.random() * 7, vida: 0.3 });
    }
    if (flash.ativo) {
      const antes = flash.t;
      flash.t += dt;
      if (antes < FLASH.aviso && flash.t >= FLASH.aviso) Som.tocar("foto");
      if (flash.t > FLASH.aviso + FLASH.dura) { flash.ativo = false; flash.espera = FLASH.espera + Math.random() * 5; }
      return;
    }
    flash.espera -= dt;
    if (flash.espera > 0 || estado.tela !== "jogo" || !bola.dono || bola.dono.papel === "goleiro") return;
    // atacando, é no gol do rival; de goleiro, é no próprio gol
    const direita = (eu.papel === "goleiro") !== (eu.time === "azul"), gx = direita ? CAMPO.x2 : CAMPO.x1;
    const perigo = eu.papel === "goleiro" ? bola.dono.time !== eu.time : bola.dono === eu;
    if (perigo && Math.abs(gx - bola.x) < FLASH.perto) Object.assign(flash, { ativo: true, t: 0, x: gx, lado: direita ? -1 : 1 });
  }
  function estrela(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * 0.22 : r; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    ctx.closePath(); ctx.fillStyle = "#ffffff"; ctx.fill();
  }
  // brilhos e celulares, na arquibancada
  function desenharFotos() {
    for (const b of flash.brilhos) estrela(b.x, b.y, b.r * Math.sin(b.vida / 0.3 * Math.PI));
    if (!flash.ativo || cima()) return;
    const fim = FLASH.aviso + FLASH.dura;
    for (let i = 0; i < 7; i++) {
      const sobe = limitar(Math.min((flash.t - i * 0.04) / 0.25, (fim - flash.t) / 0.25), 0, 1);
      const x = flash.x + flash.lado * (i * 62 - 70), y = 182 - sobe * (58 + (i * 5 % 3) * 9);
      ctx.save(); ctx.beginPath(); ctx.rect(x - 60, 0, 120, 180); ctx.clip();
      forma(() => ctx.roundRect(x - 5, y + 10, 10, 90, 5), ["#f1c27d", "#8d5524", "#e0ac69"][i % 3], 2.5);
      forma(() => ctx.roundRect(x - 11, y - 18, 22, 36, 5), "#334155", 2.5);
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, y - 9, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const luz = flash.t - FLASH.aviso;
      if (luz > 0 && luz < 0.5) estrela(x, y - 9, 34 * (1 - luz / 0.5));
    }
  }
  // o clarão, por cima dos jogadores: acende rápido e some devagar
  function desenharClarao() {
    const luz = flash.t - FLASH.aviso;
    if (!flash.ativo || luz <= 0) return;
    const a = FLASH.forca * Math.min(1, luz / 0.1) * Math.min(1, (FLASH.dura - luz) / (FLASH.dura * 0.7));
    if (a <= 0) return;
    const x = flash.x + flash.lado * 130, y = MEIO_GOL - 32, r = 420;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,245,${a})`); g.addColorStop(0.45, `rgba(255,255,245,${a * 0.75})`); g.addColorStop(1, "rgba(255,255,245,0)");
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Bolinha: lhasa apso branco (macho) na arquibancada, com a língua de fora; pula quando sai gol
  const bolinha = { x: 1280, y: 168 };
  function desenharBolinha() {
    if (cao.em || modoBolinha) return; // está no campo
    if (cima()) { desenharCaoDeCima(bolinha.x, bolinha.y - 14, Math.PI / 2, 0); rotulo("Bolinha", bolinha.x, bolinha.y - 44, "#ffffff"); return; }
    const festa = estado.tela === "gol", pulo = festa ? Math.abs(Math.sin(estado.t * 12)) * 16 : 0;
    desenharCao(bolinha.x, bolinha.y + 8 - pulo, bola.x < bolinha.x ? -1 : 1, 0, festa ? "festa" : "normal"); // olha para o lado da bola
    rotulo("Bolinha", bolinha.x, bolinha.y - pulo - (natal ? 92 : 76), "#ffffff");
  }
  // shih tzu preto e branco, ao lado do Bolinha: pedido de um inscrito. Quando o Bolinha entra em campo, ele fica
  function desenharShihTzu() {
    if (modoBolinha) return;
    const x = bolinha.x + 92;
    if (cima()) { desenharCaoDeCima(x, bolinha.y - 14, Math.PI / 2, 0, "shihtzu"); return; }
    const festa = estado.tela === "gol", pulo = festa ? Math.abs(Math.sin(estado.t * 12 + 1.2)) * 14 : 0;
    desenharCao(x, bolinha.y + 8 - pulo, bola.x < x ? -1 : 1, 0, festa ? "festa" : "normal", "shihtzu");
  }
  function desenharCao(x, y, dir, corre, humor, raca = "bolinha") {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    Bichos.cachorro(ctx, { raca, pisca: raca === "bolinha" ? 0 : 1.3, t: estado.t, fase: estado.t * 20, corre, humor, bandana: natal ? "#dc2626" : raca === "bolinha" ? null : "#f43f5e", gorro: natal ? gorro : null });
    ctx.restore();
  }

  // de lado, correndo pelo campo
  function desenharCaoCorrendo() {
    if (cima()) { desenharCaoDeCima(cao.x, cao.y - 12, Math.atan2(cao.vy, cao.vx || cao.dir), 1); return; }
    const pulo = Math.abs(Math.sin(estado.t * 11)) * 6;
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(cao.x, cao.y, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
    desenharCao(cao.x, cao.y - pulo, cao.dir, 1, "normal");
    rotulo("Bolinha", cao.x, cao.y - pulo - (natal ? 98 : 82), "#ffffff");
  }
  function desenharCaoDeCima(x, y, ang, corre, raca = "bolinha") {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    Bichos.cachorroDeCima(ctx, { raca, t: estado.t, fase: estado.t * 20, corre, bandana: natal ? "#dc2626" : raca === "bolinha" ? null : "#f43f5e" });
    ctx.restore();
  }

  // ---------- cabelo ----------
  // desenhado no quadro de arte 256×320, com a cabeça olhando para a direita
  const CABECA = { atacante: [124, 60], goleiro: [117, 61] };
  function desenharCabelo(p) {
    const { tipo, cor, barba } = p.cabelo;
    ctx.save();
    ctx.translate(...CABECA[p.papel]);
    if (natal) { // o gorro tapa o cabelo de cima
      ctx.save(); ctx.beginPath(); ctx.rect(-90, -34, 180, 130); ctx.clip();
    }
    ctx.lineJoin = "round";
    if (barba) {
      forma(() => {
        ctx.moveTo(-10, 14); ctx.quadraticCurveTo(-8, 38, 12, 46);
        ctx.quadraticCurveTo(32, 44, 41, 26); ctx.quadraticCurveTo(34, 32, 24, 30);
        ctx.quadraticCurveTo(8, 26, 0, 12); ctx.closePath();
      }, cor, 4);
    }
    // nuca e costeleta, iguais em todos; o que muda é o contorno de cima
    const base = (topo) => forma(() => {
      ctx.moveTo(-30, 35); ctx.quadraticCurveTo(-52, 14, -47, -12);
      topo();
      ctx.quadraticCurveTo(14, -22, 0, -20); ctx.quadraticCurveTo(-1, -6, -6, 2);
      ctx.quadraticCurveTo(-14, -10, -26, -4); ctx.quadraticCurveTo(-30, 14, -30, 35);
      ctx.closePath();
    }, cor, 4);
    if (tipo === "espetado") {
      base(() => {
        for (const [x, y] of [[-58, -30], [-40, -34], [-42, -54], [-22, -47], [-16, -66], [-3, -50], [10, -66], [17, -47], [35, -54], [33, -34], [46, -30]]) ctx.lineTo(x, y);
      });
    } else if (tipo === "topete") {
      base(() => { ctx.bezierCurveTo(-42, -52, -10, -62, 8, -58); ctx.bezierCurveTo(30, -70, 54, -52, 40, -28); });
    } else if (tipo === "franja") {
      base(() => { ctx.bezierCurveTo(-44, -66, 36, -72, 44, -14); });
    } else if (tipo === "cacheado") {
      base(() => { ctx.bezierCurveTo(-40, -50, 20, -64, 36, -28); });
      const cachos = [[-44, 6], [-47, -12], [-40, -30], [-27, -44], [-10, -52], [8, -52], [24, -44], [34, -30]];
      for (const [x, y] of cachos) forma(() => ctx.arc(x, y, 11, 0, Math.PI * 2), cor, 4);
      ctx.fillStyle = cor;
      ctx.beginPath(); ctx.ellipse(-6, -34, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      base(() => { ctx.bezierCurveTo(-42, -58, 24, -66, 37, -28); });
    }
    // brilho
    ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(-4, -4, 38, Math.PI * 1.2, Math.PI * 1.45); ctx.stroke();
    if (natal) { ctx.restore(); ctx.rotate(-0.08); gorro(-3, -34, 96, 4); }
    ctx.restore();
  }

  // ---------- visão de cima ----------
  // só o desenho muda: posições, gol e defesas são os mesmos, e a bola aparece no mesmo ponto da tela
  const MEMORIA_VISAO = "futebol-visao";
  let visaoCima = false;
  try { visaoCima = localStorage.getItem(MEMORIA_VISAO) === "cima"; } catch (e) { /* sem memória, começa de lado */ }
  const cima = () => visaoCima && estado.tela !== "inicio";
  function coresDe(p) {
    const pele = p.pele !== undefined ? PELES[p.pele] : convidado && vagaDe(convidado) === p ? PELES[convidado.pele] : "#f1c27d";
    if (p.cores) return { cores: p.cores, desenho: "lisa", calcao: p.calcao, pele };
    if (p.papel === "goleiro") return { cores: [p.time === "azul" ? "#f5c518" : "#1f2937"], desenho: "lisa", calcao: "#1a1a1a", pele };
    const u = roupas[p.time];
    if (u) return { cores: u.cores, desenho: u.desenho, calcao: u.calcao, pele };
    return { cores: [p.time === "azul" ? "#2563eb" : "#dc2626"], desenho: "lisa", calcao: p.time === "azul" ? "#1e3a8a" : "#7f1d1d", pele };
  }
  function desenharDeCima(p) {
    const { cores, desenho, calcao, pele } = coresDe(p), gol = p.papel === "goleiro", m = p.m;
    const c = p.cena && p.cena.ativa ? p.cena : null;
    if (c) { desenharDefesaDeCima(p, c, cores[0], pele); return; }
    const chute = gol ? null : poseDaBomba(p);
    if (chute) p = { ...p, x: p.x + p.dir * chute.x, vx: 0, vy: 0, chute, original: p };
    const y = p.y - (gol ? 42 : 14) - (chute && chute.bici ? Math.max(0, chute.alto) * 1.5 : 0), deitado = p.caido || p.chao > 0 || p.rasteira > 0 || (chute && chute.bici && chute.giro < -0.8);
    const anda = Math.min(1, Math.hypot(p.vx, p.vy) / 160), passo = Math.sin(m ? m.fase : 0) * anda;
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(p.x + 5, y + 6, gol ? 20 : 24, gol ? 42 : 22, 0, 0, Math.PI * 2); ctx.fill();
    if (p === eu) { ctx.strokeStyle = piso.marca || "rgba(255,247,232,0.85)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, y, gol ? 52 : 32, 0, Math.PI * 2); ctx.stroke(); }
    ctx.save(); ctx.translate(p.x, y);
    ctx.scale(p.dir, 1); ctx.rotate(gol ? 0 : limitar(Math.atan2(p.vy, Math.max(90, Math.abs(p.vx))), -0.8, 0.8));
    if (p.levado) ctx.rotate(-p.voo);
    if (p.susto > 0) { const k = 1 + pulinho(p) / 150; ctx.scale(k, k); }
    // pernas
    for (const l of [-1, 1]) {
      const px = deitado ? 24 : chute ? (l > 0 ? -chute.perna * 17 : 2) : l * passo * 13;
      if (deitado) forma(() => ctx.roundRect(4, l * 7 - 5, 24, 10, 5), calcao, 2.5);
      forma(() => ctx.ellipse(px + 4, l * 8, 9, 5.5, 0, 0, Math.PI * 2), "#1f2937", 2.5);
    }
    // braços: os do goleiro abertos, na largura do que ele defende
    for (const l of [-1, 1]) {
      const ax = gol ? 4 : p.festa ? 12 : -l * passo * 10, ay = l * (gol ? 38 : p.festa ? 25 : 20);
      forma(() => { ctx.moveTo(0, l * 12 - 5); ctx.lineTo(ax - 4, ay); ctx.lineTo(ax + 5, ay); ctx.lineTo(8, l * 12); ctx.closePath(); }, cores[0], 2.5);
      forma(() => ctx.arc(ax, ay, gol ? 8 : 5.5, 0, Math.PI * 2), gol ? "#ffffff" : pele, 2.5);
    }
    // ombros com o desenho da camisa
    const ombros = () => ctx.ellipse(0, 0, 12, 20, 0, 0, Math.PI * 2);
    forma(ombros, cores[0]);
    if (cores.length > 1) {
      ctx.save(); ctx.beginPath(); ombros(); ctx.clip();
      if (desenho === "listras") for (let i = 0; i < 8; i++) { ctx.fillStyle = cores[i % cores.length]; ctx.fillRect(-14, -20 + i * 5, 28, 5); }
      else { ctx.fillStyle = cores[1]; ctx.fillRect(-3, -22, 7, 44); }
      ctx.restore(); forma(ombros, null);
    }
    // cabeça
    ctx.translate(deitado ? -18 : 2, 0);
    forma(() => ctx.arc(3, 0, 11, 0, Math.PI * 2), pele);
    if (natal) {
      forma(() => ctx.arc(-1, 0, 11.5, 0, Math.PI * 2), "#ffffff", 2.5);
      forma(() => ctx.arc(-2, 0, 8, 0, Math.PI * 2), "#dc2626", 2);
      forma(() => ctx.arc(-13, 4, 4.5, 0, Math.PI * 2), "#ffffff", 2);
    } else forma(() => ctx.arc(-1.5, 0, 11, 0, Math.PI * 2), p.cabelo.cor, 2.5);
    ctx.restore();
    if (chute) fogoNoPe(p.original, chute);
    if (p.nome && !(chute && chute.bici)) {
      const ry = y - (gol ? 52 : 30), cor = modoTime ? "#ffffff" : p.time === "azul" ? "#bcd3ff" : "#ffc4c4";
      if (p.apelido) rotulo(p.apelido, p.x, ry, cor, 15);
      rotulo(p.nome, p.x, ry - (p.apelido ? 16 : 0), cor, 19);
    }
  }
  // a super defesa vista de cima: o corpo estica na direção da bola, e erguida ela fica maior, por cima da cabeça
  function desenharDefesaDeCima(p, c, camisa, pele) {
    const comBola = bola.dono === p, e = p.salva > 0 && comBola ? DEFESA.cena - p.salva : -1, d = p.dir;
    const f = limitar(Math.sin(limitar(c.giro, 0, 1.55)), 0, 1), x = p.x + d * c.x, y = p.y - 42;
    const alto = comBola ? (1 - f) * c.b : 0; // erguida, a bola fica à frente do peito: em cima da cabeça ela tapava o corpo inteiro
    const lado = maosDe(p, c), mao = { x: comBola ? lado.x + d * 31 * alto : x + d * MAOS.braco * f, y: y + (comBola ? (lado.y - y) * f : 0) };
    const gira = f > 0.3 ? Math.atan2(mao.y - y, Math.abs(mao.x - x) + 1) * f : 0;
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(x + 5, y + 6 + Math.max(0, c.alto) * 0.4, 20 + f * 26, 26, 0, 0, Math.PI * 2); ctx.fill();
    if (p === eu) { ctx.strokeStyle = piso.marca || "rgba(255,247,232,0.85)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, y, 52, 0, Math.PI * 2); ctx.stroke(); }
    if (comBola && e >= 0) efeitosAtras(mao, e); else if (!comBola) haloNasLuvas(mao.x, mao.y, c.b);
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(gira);
    const bate = Math.sin(estado.t * 16) * 3 * f;
    for (const l of [-1, 1]) {
      if (f > 0.1) forma(() => ctx.roundRect(-34 * f, l * 8 - 5 + l * bate * 0.4, 34 * f, 10, 5), "#1a1a1a", 2.5);
      forma(() => ctx.ellipse(4 - f * 40, l * 8 + l * bate, 9, 5.5, 0, 0, Math.PI * 2), "#1f2937", 2.5);
    }
    forma(() => ctx.ellipse(-4 * f, 0, 12 + f * 7, 20 - f * 3, 0, 0, Math.PI * 2), camisa);
    const cabeca = () => {
      forma(() => ctx.arc(5 + f * 14, 0, 11, 0, Math.PI * 2), pele);
      if (natal) { forma(() => ctx.arc(1 + f * 14, 0, 11.5, 0, Math.PI * 2), "#ffffff", 2.5); forma(() => ctx.arc(f * 14, 0, 8, 0, Math.PI * 2), "#dc2626", 2); forma(() => ctx.arc(-11 + f * 14, 4, 4.5, 0, Math.PI * 2), "#ffffff", 2); }
      else forma(() => ctx.arc(0.5 + f * 14, 0, 11, 0, Math.PI * 2), p.cabelo.cor, 2.5);
    };
    cabeca();
    ctx.restore();
    if (comBola) { if (e >= 0 && p.queima) fogoNaBola(mao, e); desenharBolaEm(mao.x, mao.y, 1.05 + 0.25 * alto); }
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1);
    const mx = (mao.x - x) * d, my = mao.y - y, r = 13 + 6 * alto;
    for (const l of [-1, 1]) {
      const ax = 4 + (mx - 3 - 4) * c.b, ay = l * 38 + (my + l * r - l * 38) * c.b;
      ctx.lineCap = "round";
      for (const [cor, w] of [[TINTA, 13], [camisa, 8]]) { ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(2, l * 14); ctx.lineTo(ax, ay); ctx.stroke(); }
      forma(() => ctx.arc(ax, ay, 8, 0, Math.PI * 2), "#ffffff", 2.5);
    }
    ctx.restore();
    if (comBola && e >= 0) efeitosNaFrente({ dir: d, y: p.y - 24 }, x, mao, e);
    if (p.nome) rotulo(p.nome, p.x, y - 52, modoTime ? "#ffffff" : p.time === "azul" ? "#bcd3ff" : "#ffc4c4", 19);
  }
  function desenharCartao(x, y) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.12 + Math.sin(estado.t * 9) * 0.06);
    forma(() => ctx.roundRect(-11, -16, 22, 32, 4), "#dc2626", 3);
    ctx.restore();
  }
  // luva brilhando: halo e anel azul em volta do goleiro
  function desenharLuva(g) {
    if (g !== eu && !doRival(g) && g.brilho < 2 && Math.sin(estado.t * 14) < -0.3) return; // piscando: está acabando
    const y = g.y - 44, k = 1 + Math.sin(estado.t * 6) * 0.06, h = ctx.createRadialGradient(g.x, y, 10, g.x, y, 74 * k);
    h.addColorStop(0, "rgba(56,189,248,0.75)"); h.addColorStop(0.6, "rgba(56,189,248,0.35)"); h.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(g.x, y, 74 * k, 0, Math.PI * 2); ctx.fill();
    for (const [cor, l] of [[TINTA, 7], ["#7dd3fc", 4]]) {
      ctx.strokeStyle = cor; ctx.lineWidth = l; ctx.beginPath();
      if (cima()) ctx.arc(g.x, y, 56 * k, 0, Math.PI * 2); else ctx.ellipse(g.x, g.y, 34 * k, 12 * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ---------- desenho ----------
  // o susto da lava: um pulo só, no começo. Na bolha, sobe, flutua e cai
  const pulinho = (p) => preso(p) ? alturaPreso(p) : p.susto > LAVA.tonto - LAVA.pulo ? Math.sin((LAVA.tonto - p.susto) / LAVA.pulo * Math.PI) * 46 : 0;
  function desenharPessoa(p) {
    if (p.bicho) { desenharBicho(p); return; }
    if (cima()) { desenharDeCima(p); return; }
    const s = p.figura || (p.papel === "atacante" && (uniformeCarta || uniformes[p.time])) || img[p.sprite];
    if (!s.naturalWidth && !s.width) return;
    const rig = p.rig || rigs[p.sprite];
    const m = p.m;
    const corre = Math.hypot(p.vx, p.vy) > 20;
    let pulo = corre ? Math.abs(Math.sin(m ? m.fase : p.passo * Math.PI)) * 5 : Math.sin(estado.t * 3 + p.x) * 0.8;
    if (p.mergulho > 0) pulo += Math.sin((1 - p.mergulho / 0.5) * Math.PI) * 10;
    if (p.rasteira > 0 || p.chao > 0) pulo = 0;
    const c = p.cena && p.cena.ativa ? p.cena : null;
    if (c) { desenharDefesa(p, s, rig, c); return; }
    const chute = poseDaBomba(p), px = p.x + (chute ? p.dir * chute.x : 0);
    if (chute) pulo = chute.alto;
    pulo += pulinho(p);
    // sombra
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath(); ctx.ellipse(px, p.y, Math.max(12, 24 - pulo * 0.4), 7, 0, 0, Math.PI * 2); ctx.fill();
    if (p === eu && estado.tela !== "inicio") { // marca quem a criança controla
      ctx.strokeStyle = piso.marca || "rgba(255,247,232,0.75)"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 25, 8, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.save();
    ctx.translate(px + (chute && arma.p === p && !CALMO ? Math.sin(estado.t * 90) * 1.3 * chute.fogo : 0), p.y - pulo); // treme de tanta força
    ctx.scale(p.dir, 1);
    const k = ALT_PESSOA / 320;
    ctx.scale(k, k);
    ctx.translate(-128, -300);                  // pés do quadro de arte na origem
    // corpo inclina a partir dos pés
    const inc = p.caido ? -1.35 : p.rasteira > 0 || p.chao > 0 ? -1.12 : m ? m.corpo.a : 0;
    if (p.levado) { ctx.translate(128, 190); ctx.rotate(-p.voo); ctx.translate(-128, -190 - Math.sin(p.voo / VOLTA * Math.PI) * 130); }
    else { const eixo = chute && chute.bici ? 212 : 300; ctx.translate(128, eixo); ctx.rotate(inc); ctx.translate(-128, -eixo); } // na bicicleta gira pelo quadril
    if (!rig || !m) {
      ctx.drawImage(s, 0, 0);
      desenharCabelo(p);
    } else {
      const membro = (c, piv, a) => {
        ctx.save(); ctx.translate(piv[0], piv[1]); ctx.rotate(a); ctx.translate(-piv[0], -piv[1]);
        ctx.drawImage(c, 0, 0); ctx.restore();
      };
      membro(rig.pernas[0].c, rig.pernas[0].piv, m.pernas[0].a);
      membro(rig.pernas[1].c, rig.pernas[1].piv, m.pernas[1].a);
      ctx.drawImage(rig.tronco, 0, 0);
      desenharCabelo(p);
      rig.bracos.forEach((b, i) => membro(b.c, b.piv, m.bracos[i].a));
    }
    ctx.restore();
    if (chute) fogoNoPe(p, chute);
    // nome de cada jogador acima da cabeça
    if (estado.tela !== "inicio" && p.nome && !(chute && chute.bici)) {
      const y = p.y - PES - (natal ? 26 : 14) - pulo;
      const cor = modoTime ? "#ffffff" : p.time === "azul" ? "#bcd3ff" : "#ffc4c4";
      if (p.apelido) rotulo(p.apelido, p.x, y, cor, 15);
      rotulo(p.nome, p.x, y - (p.apelido ? 16 : 0), cor, 19);
    }
  }

  // ---------- super chute ----------
  // arco de fogo que a perna deixa e as chamas no pé
  function fogoNoPe(p, c) {
    if (c.bici) { // o risco da perna passando por cima da cabeça
      if (c.rastro <= 0.02 || cima()) return;
      ctx.save(); ctx.translate(p.x, p.y - c.alto - 27); ctx.scale(p.dir, 1); ctx.lineCap = "round"; ctx.globalAlpha = Math.min(1, c.rastro * 1.4);
      for (const [cor, l] of [["#2563eb", 15], ["#38bdf8", 10], ["#ffffff", 4.5]]) {
        ctx.strokeStyle = cor; ctx.lineWidth = l * c.rastro; ctx.beginPath(); ctx.arc(0, 0, 32, 0.3, 0.3 - 2.1 * c.rastro, true); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    const pe = peDaBomba(p, c);
    if (c.rastro > 0.02 && !cima()) {
      ctx.save(); ctx.translate(pe.qx, pe.qy); ctx.scale(p.dir, 1); ctx.rotate(c.giro); ctx.lineCap = "round"; ctx.globalAlpha = Math.min(1, c.rastro * 1.5);
      const de = Math.PI / 2 + 1.35, ate = Math.PI / 2 + c.perna - 0.26;
      if (de > ate) for (const [cor, l] of [["#dc2626", 19], ["#f07a1c", 14], ["#f5c518", 9], ["#fff7e8", 4]]) {
        ctx.strokeStyle = cor; ctx.lineWidth = l * Math.min(1, 0.35 + c.rastro); ctx.beginPath(); ctx.arc(0, 0, 27, de, ate, true); ctx.stroke();
      }
      ctx.restore();
    }
    if (c.fogo <= 0.02) return;
    const sopro = cima() ? [-p.dir * 0.9, 0] : [-p.dir * 0.35, -1]; // para onde as chamas correm
    for (const [cor, r] of [["#dc2626", 15], ["#f07a1c", 11.5], ["#f5c518", 8], ["#fff7e8", 4.5]]) {
      ctx.fillStyle = cor; ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const v = i / 4, q = r * c.fogo * (1 - v * 0.72) * (1 + 0.14 * Math.sin(estado.t * 34 + i * 2)), d = v * r * 1.9 * c.fogo, o = Math.sin(estado.t * 22 + i * 1.7) * 3.5 * v;
        const x = pe.x + sopro[0] * d + (cima() ? 0 : o), y = pe.y + sopro[1] * d + (cima() ? o : 0);
        ctx.moveTo(x + q, y); ctx.arc(x, y, q, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
  // o campo escurece, as linhas correm para ele, e quem chuta e a bola ficam acesos por cima
  function desenharFoco() {
    const p = linha.find((o) => o.papel === "atacante" && poseDaBomba(o)), c = p && poseDaBomba(p);
    if (!c || c.foco <= 0.01 || estado.tela === "inicio") return;
    const x = p.x, y = p.y - 40;
    ctx.save();
    ctx.globalAlpha = c.foco * 0.58; ctx.fillStyle = "#0b1030"; ctx.fillRect(camera.x - 40, camera.y - 40, VISTA + 80, A + 80);
    if (!CALMO) {
      ctx.globalAlpha = c.foco * 0.5; ctx.fillStyle = "#ffe9b0"; ctx.translate(x, y);
      for (let i = 0; i < 22; i++) {
        const a = i / 22 * Math.PI * 2 + Math.sin(i * 7.3) * 0.12, r = (150 + 60 * Math.abs(Math.sin(i * 3.1 + estado.t * 5))) / Math.sqrt(lente.z), l = 0.012 + 0.012 * Math.abs(Math.sin(i * 5.7));
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a - l) * 1500, Math.sin(a - l) * 1500); ctx.lineTo(Math.cos(a + l) * 1500, Math.sin(a + l) * 1500); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    if (rastro.length) desenharRastro();
    desenharPessoa(p); desenharBola();
  }

  // ---------- super defesa ----------
  const MANGA = { azul: "#ffd60a", vermelho: "#36353d" };
  // onde está a bola: nas luvas, ou no caminho entre elas e o lugar de sempre
  function maosDe(p, c) {
    const x = p.x + p.dir * (c.x + MAOS.braco * Math.sin(c.giro)), y = p.y - MAOS.quadril - c.alto - MAOS.braco * Math.cos(c.giro);
    return { x: bola.x + (x - bola.x) * c.b, y: bola.y - RAIO_BOLA - bola.z + (y - (bola.y - RAIO_BOLA - bola.z)) * c.b };
  }
  function desenharLuvaMao(x, y, giro, k) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(giro); ctx.scale(k, k);
    forma(() => ctx.roundRect(-13, 12, 26, 14, 5), "#e8e4de", 5);
    forma(() => { ctx.moveTo(-17, 14); ctx.bezierCurveTo(-26, -8, -20, -26, -10, -26); ctx.bezierCurveTo(-4, -34, 8, -34, 11, -25); ctx.bezierCurveTo(22, -25, 25, -8, 17, 14); ctx.closePath(); }, "#ffffff", 5);
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(-5, -8); ctx.moveTo(6, -24); ctx.lineTo(5, -8); ctx.stroke();
    ctx.restore();
  }
  function desenharDefesa(p, s, rig, c) {
    const comBola = bola.dono === p, e = p.salva > 0 && comBola ? DEFESA.cena - p.salva : -1;
    const deitado = Math.min(1, Math.abs(Math.sin(c.giro))), k = ALT_PESSOA / 320, mao = comBola ? maosDe(p, c) : null;
    const cx = p.x + p.dir * c.x;
    ctx.fillStyle = `rgba(0,0,0,${0.28 - Math.min(0.12, Math.max(0, c.alto) / 300)})`;
    ctx.beginPath(); ctx.ellipse(cx + p.dir * deitado * 12, p.y, 24 + deitado * 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (p === eu && estado.tela !== "inicio") {
      ctx.strokeStyle = piso.marca || "rgba(255,247,232,0.75)"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 25, 8, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (mao && e >= 0) efeitosAtras(mao, e);
    else if (!mao) haloNasLuvas(cx + p.dir * (10 + (MAOS.braco * Math.sin(c.giro) - 10) * c.b), p.y - c.alto - 38 + (38 - MAOS.quadril - MAOS.braco * Math.cos(c.giro)) * c.b, c.b);
    ctx.save();
    const treme = e >= 0 && e < 0.12 && !CALMO ? Math.sin(estado.t * 160) * 2 : 0; // a pancada nas mãos
    ctx.translate(cx + treme, p.y - c.alto);
    ctx.scale(p.dir * k * (1 + c.aperta * 0.5), k * (1 - c.aperta));
    ctx.translate(-128, -300);
    ctx.translate(128, 190); ctx.rotate(c.giro); ctx.translate(-128, -190);
    // braços: do ombro às luvas, das mãos paradas até a bola lá na frente
    const m = p.m, topo = 190 - MAOS.braco / k, ate = (a, b) => a + (b - a) * c.b;
    const braco = (ox, oy, x, y) => {
      ctx.lineCap = "round";
      for (const [cor, l] of [[TINTA, 35], [MANGA[p.time], 25]]) {
        ctx.strokeStyle = cor; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo((ox + x) / 2 + (1 - c.b) * -14, (oy + y) / 2 + 6, x, y + 14); ctx.stroke();
      }
    };
    const longe = [ate(164, 168), ate(170, topo + 24)], perto = [ate(128, 88), ate(178, topo + 24)];
    braco(136, 128, ...longe);
    if (!comBola) desenharLuvaMao(...longe, ate(1.7, 0.35), 0.95);
    if (rig && m) {
      const membro = (q, a) => { ctx.save(); ctx.translate(...q.piv); ctx.rotate(a); ctx.translate(-q.piv[0], -q.piv[1]); ctx.drawImage(q.c, 0, 0); ctx.restore(); };
      membro(rig.pernas[0], m.pernas[0].a); membro(rig.pernas[1], m.pernas[1].a);
      ctx.drawImage(rig.tronco, 0, 0);
    } else ctx.drawImage(s, 0, 0);
    desenharCabelo(p);
    braco(102, 130, ...perto);
    if (mao) {
      const t = ctx.getTransform(); ctx.restore(); ctx.save();
      if (e >= 0 && p.queima) fogoNaBola(mao, e);
      desenharBolaEm(mao.x, mao.y, 1.08);
      ctx.setTransform(t); desenharLuvaMao(...longe, ate(1.7, 0.5) - 0.6 * c.b, 0.95);
    }
    desenharLuvaMao(...perto, ate(1.9, 0.35), 1.05);
    ctx.restore();
    if (mao && e >= 0) efeitosNaFrente(p, cx, mao, e);
    if (estado.tela !== "inicio" && p.nome) {
      const y = p.y - PES - (natal ? 26 : 14) - Math.max(0, c.alto) * (1 - deitado) - 38 * c.b * (1 - deitado);
      rotulo(p.nome, p.x, y, modoTime ? "#ffffff" : p.time === "azul" ? "#bcd3ff" : "#ffc4c4", 19);
    }
  }
  // voando para a bola, o brilho vai do corpo para as luvas
  function haloNasLuvas(x, y, b) {
    if (b < 0.05) return;
    const r = 48 * b, h = ctx.createRadialGradient(x, y, 4, x, y, r);
    h.addColorStop(0, "rgba(224,247,255,0.95)"); h.addColorStop(0.45, "rgba(56,189,248,0.7)"); h.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // o choque da bola na luva e, com a bola erguida, os raios de luz
  function efeitosAtras(mao, e) {
    if (e < 0.22) {
      const v = e / 0.22, r = 46 + 60 * suave(0, 0.5, v);
      ctx.save(); ctx.globalAlpha = 1 - suave(0.45, 1, v); ctx.translate(mao.x, mao.y); ctx.rotate(0.2 + v * 0.3);
      for (const [cor, q] of [["#38bdf8", 1], ["#c8ecff", 0.68]]) forma(() => { for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, d = r * q * (i % 2 ? 0.55 : i % 4 ? 0.85 : 1.1); ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } ctx.closePath(); }, cor, 3);
      ctx.restore();
    }
    const luz = suave(0.84, 1, e) * (1 - suave(DEFESA.cena - 0.25, DEFESA.cena, e));
    if (luz > 0) {
      ctx.save(); ctx.globalAlpha = luz * 0.85; ctx.translate(mao.x, mao.y); ctx.rotate(CALMO ? 0 : e * 1.6);
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 74);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(125,211,252,0.9)"); g.addColorStop(1, "rgba(125,211,252,0)");
      ctx.fillStyle = g;
      for (let i = 0; i < 10; i++) {
        ctx.rotate(Math.PI / 5);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(74, -11); ctx.lineTo(74, 11); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  // o fogo ainda queima na luva e vai se apagando
  function fogoNaBola(mao, e) {
    const f = 1 - suave(0.12, 0.42, e);
    if (f <= 0) return;
    ctx.save(); ctx.translate(mao.x, mao.y); ctx.globalAlpha = Math.min(1, f * 1.4);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + e * 9, d = 14 + 3 * Math.sin(estado.t * 30 + i * 2), r = (6 + i % 3 * 2) * f;
      ctx.fillStyle = FOGO[1 + i % 3]; ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function efeitosNaFrente(p, cx, mao, e) {
    const nuvem = (x, y, r, a, cor) => { ctx.globalAlpha = a; ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
    // fumaça da bola apagada
    if (p.queima) for (let i = 0; i < 6; i++) {
      const v = (e - 0.22 - i * 0.09) / 0.55;
      if (v > 0 && v < 1) nuvem(mao.x + Math.sin(i * 2.4 + v * 3) * 12, mao.y - 14 - v * 46, 5 + v * 9, 0.75 * (1 - v), "#ffffff");
    }
    // poeira da queda
    const v = (e - 0.3) / 0.45;
    if (v > 0 && v < 1) for (let i = 0; i < 8; i++) {
      const l = i % 2 ? 1 : -1, n = 1 + (i >> 1);
      nuvem(cx + p.dir * 10 + l * (26 + n * 9 * suave(0, 1, v) + 14 * v), p.y - 3 - n * 4 * v, (8 - n) * (0.7 + v), 0.8 * (1 - v), "#e9f5d8");
    }
    ctx.globalAlpha = 1;
  }

  function desenharRaio(x, y, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.lineJoin = "round";
    forma(() => { ctx.moveTo(4, -20); ctx.lineTo(-12, 3); ctx.lineTo(-2, 3); ctx.lineTo(-5, 20); ctx.lineTo(12, -5); ctx.lineTo(2, -5); ctx.closePath(); }, "#f5c518", 3);
    ctx.restore();
  }
  // o raio solto no campo: bola amarela que flutua
  function desenharPoder() {
    const h = 24 + Math.sin(estado.t * 4) * 5;
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath(); ctx.ellipse(raio.x, raio.y, 20 - h * 0.15, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(raio.x, raio.y - h - 8);
    forma(() => ctx.arc(0, 0, 25, 0, Math.PI * 2), "#fff7e8", 3.5);
    ctx.restore();
    if (raio.tipo === "bicicleta") desenharBicicleta(raio.x, raio.y - h - 9, 0.68, "#2563eb");
    else desenharRaio(raio.x, raio.y - h - 8, 0.95);
  }
  // carregado: anel amarelo no chão
  function desenharCarga() {
    if (raio.prazo < 4 && Math.sin(estado.t * 9) < -0.2) return; // piscando: está acabando
    const k = 1 + Math.sin(estado.t * 7) * 0.07;
    for (const [cor, l] of [[TINTA, 8], [raio.tipo === "bicicleta" ? "#38bdf8" : "#f5c518", 4.5]]) {
      ctx.strokeStyle = cor; ctx.lineWidth = l;
      ctx.beginPath(); ctx.ellipse(raio.dono.x, raio.dono.y, 33 * k, 12 * k, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // cometa: camadas de fogo que afinam para trás da bola
  function desenharRastro() {
    ctx.fillStyle = "#ffffff";
    for (const f of rastro) if (f.leve) { ctx.globalAlpha = 0.5 * f.vida / CURVA.vida; ctx.beginPath(); ctx.arc(f.x, f.y, (RAIO_BOLA + gorda) * 0.75 * f.vida / CURVA.vida, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const [cor, k, vento] of [["#dc2626", 2.1, "#2563eb"], ["#f07a1c", 1.65, "#38bdf8"], ["#f5c518", 1.15, "#c8ecff"], ["#fff7e8", 0.6, "#ffffff"]]) {
      ctx.fillStyle = rastro.some((f) => f.bike) ? vento : cor;
      for (const f of rastro) {
        const v = f.leve ? 0 : f.vida / 0.45;
        if (v < 0.12) continue;
        ctx.beginPath(); ctx.arc(f.x, f.y + Math.sin(f.x * 0.09 + estado.t * 30) * 4 * (1 - v), (RAIO_BOLA + gorda) * k * v, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  function desenharFaiscas() {
    for (const o of ondas) {
      const v = o.t / 0.5, raioOnda = 20 + 150 * (1 - (1 - v) * (1 - v));
      ctx.globalAlpha = 1 - v; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 14 * (1 - v) + 1;
      ctx.beginPath(); ctx.ellipse(o.x, o.y, raioOnda, raioOnda * 0.75, 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (const f of faiscas) {
      ctx.globalAlpha = Math.min(1, f.vida / f.total * 1.6);
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.atan2(f.vy, f.vx));
      ctx.fillStyle = f.c; ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, 0, f.r * 1.5, f.r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // estrelinhas rodando em cima do goleiro caído na rede e de quem pisou na lava
    for (const g of [gAzul, gVermelho]) if (g.levado && g.voo >= VOLTA) estrelinhas(g);
    if (estado.tela !== "inicio") for (const p of todos) if (!preso(p) && p.susto > 0 && p.susto < LAVA.tonto - LAVA.pulo) estrelinhas(p);
  }
  function estrelinhas(g) {
    for (let i = 0; i < 4; i++) {
      const a = estado.t * 5 + i * Math.PI / 2, x = g.x + Math.cos(a) * 34, y = g.y - (cima() ? 14 : 92) + Math.sin(a) * (cima() ? 34 : 9);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      forma(() => { for (let k = 0; k < 10; k++) { const b = k * Math.PI / 5, d = k % 2 ? 4.5 : 10; ctx.lineTo(Math.cos(b) * d, Math.sin(b) * d); } ctx.closePath(); }, "#f5c518", 2);
      ctx.restore();
    }
  }

  function desenharBola() {
    if (segurandoAlto(bola.dono)) return; // na super defesa ela é desenhada entre as luvas do goleiro
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.ellipse(bola.x, bola.y + 2 + gorda, (RAIO_BOLA + gorda) * (1 - bola.z / 300), 5 + gorda * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    desenharBolaEm(bola.x, bola.y - RAIO_BOLA - bola.z, 1 + bola.z / 400);
  }
  function desenharBolaEm(x, y, sc) {
    const s = img.bola;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bola.giro);
    const d = (RAIO_BOLA + gorda) * 2 * sc;
    if (natal) {
      const q = d / 28;
      ctx.scale(q, q);
      // contorno irregular, de neve apertada na mão
      forma(() => {
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, b = (i + 0.5) / 9 * Math.PI * 2; if (!i) ctx.moveTo(12.6, 0); ctx.quadraticCurveTo(Math.cos(b) * 15.2, Math.sin(b) * 15.2, Math.cos(a + Math.PI * 2 / 9) * 12.6, Math.sin(a + Math.PI * 2 / 9) * 12.6); }
      }, "#ffffff", 2.4);
      ctx.fillStyle = "#c4e2f7";
      for (const [x, y, t] of [[-5, 4, 3.4], [5, 5, 2.4], [3, -6, 2.8], [-6, -5, 1.8], [8, -1, 1.5]]) { ctx.beginPath(); ctx.arc(x, y, t, 0, Math.PI * 2); ctx.fill(); }
    } else if (s.naturalWidth) ctx.drawImage(s, -d / 2, -d / 2, d, d);
    ctx.restore();
  }

  // passa o quadro pronto pelo filtro e escreve os nomes por cima
  function aplicarEstilo() {
    const k = saida.un * lente.z, x = -(camera.x + lente.x) * k, y = -(camera.y + lente.y) * k;
    const foi = !!estilo.n && Estilos.aplicar(estilo, canvas, saida.w, saida.h, k, saida.cel * lente.z, x, y);
    if (Estilos.canvas.hidden === foi) Estilos.canvas.hidden = nomesCtx.canvas.hidden = !foi;
    if (!foi) { rotulos.length = 0; if (estilo.n && Estilos.quebrado) { estilo = Estilos.lista[0]; redimensionar(); } return; }
    const lista = rotulos, m = saida.w / canvas.width; rotulos = [];
    nomesCtx.setTransform(1, 0, 0, 1, 0, 0); nomesCtx.clearRect(0, 0, saida.w, saida.h);
    ctx = nomesCtx;
    for (const [texto, rx, ry, cor, tam, t] of lista) { ctx.setTransform(t.a * m, t.b * m, t.c * m, t.d * m, t.e * m, t.f * m); rotulo(texto, rx, ry, cor, tam); }
    ctx = principal;
  }

  function desenhar() {
    if (faltam) return; // as imagens ainda estão chegando
    const passa = replayNaTela();
    if ($("replay") && $("replay").hidden === passa) $("replay").hidden = !passa;
    if (passa) comReplay(desenharQuadro); else desenharQuadro();
  }
  function desenharQuadro() {
    $("partida").classList.toggle("defendendo", eu.papel === "goleiro" && bola.dono !== eu);
    $("chute").classList.toggle("super", raio.meu);
    $("chute").classList.toggle("bici", raio.meu && raio.tipo === "bicicleta");
    if ($("correr")) $("correr").classList.toggle("cansado", !!eu.esgotado); // a página antiga guardada no aparelho não tem o botão
    $("chute").classList.toggle("defesa", eu.papel === "goleiro" && eu.brilho > 0 && bola.dono !== eu);
    $("drible").classList.toggle("rasteira", bola.dono !== eu);
    $("drible").classList.toggle("cansado", eu.cansa > 0 || (bola.dono !== eu && !podeRasteira()));
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    if (show.treme > 0) { const f = show.treme * show.treme * 11; ctx.scale(1.03, 1.03); ctx.translate(-VISTA * 0.015 + Math.sin(estado.t * 71) * f, -A * 0.015 + Math.cos(estado.t * 57) * f); }
    ajustarLente();
    ctx.scale(lente.z, lente.z); ctx.translate(-lente.x, -lente.y);
    ctx.translate(-camera.x, -camera.y);
    const chao = chaoDaVez(cima());
    ctx.drawImage(chao, 0, 0);
    if (folga) { ctx.save(); ctx.translate(2 * L, 0); ctx.scale(-1, 1); ctx.drawImage(chao, L - folga, 0, folga, ALT, L - folga, 0, folga, ALT); ctx.restore(); } // a folga repete o fim do cenário, espelhado

    desenharPerigos();

    // ordem de profundidade: quem está mais embaixo na tela fica na frente
    desenharFotos();
    desenharBolinha(); desenharShihTzu();
    ctx.save(); ctx.translate(camera.x, 0); desenharLuzia(); ctx.restore();

    const gente = estado.tela === "inicio" ? todos : [...todos, ...saindo, ...invasao.gente, ...(juiz.em ? [juiz] : [])];
    const coisas = gente.filter((p) => !grande || (Math.abs(p.x - camera.x - VISTA / 2) < VISTA / 2 + 160 && p.y > camera.y - 60 && p.y < camera.y + A + 160)).map((p) => ({ y: p.y, f: () => desenharPessoa(p) }));
    if (cao.em) coisas.push({ y: cao.y, f: desenharCaoCorrendo });
    if (estado.tela !== "inicio") for (const g of [gAzul, gVermelho]) if (g.brilho > 0 && !(g.cena && g.cena.b > 0.2)) coisas.push({ y: -0.5, f: () => desenharLuva(g) });
    // o gol fica embaixo dos jogadores; a bola que entrou fica embaixo da rede
    coisas.push({ y: bola.noGol ? -2 : bola.y + gorda + 1, f: desenharBola });
    coisas.push({ y: -1, f: () => { desenharGol("esquerda"); desenharGol("direita"); } });
    if (estado.tela !== "inicio" && raio.ativo) coisas.push({ y: raio.y, f: desenharPoder });
    if (estado.tela !== "inicio" && raio.dono) coisas.push({ y: -1, f: desenharCarga });
    if (rastro.length) coisas.push({ y: bola.noGol ? -3 : segurandoAlto(bola.dono) ? -0.4 : bola.y, f: desenharRastro });
    coisas.sort((a, b) => a.y - b.y);
    for (const c of coisas) c.f();
    desenharFoco();
    if (juiz.em && juiz.cartao && estado.tela !== "inicio") desenharCartao(juiz.x + juiz.dir * (cima() ? 34 : 14), juiz.y - (cima() ? 14 : 112)); // por cima dos nomes
    desenharFaiscas();
    desenharEstalos();
    if (modoBolinha && estado.tela !== "inicio") desenharPato();
    desenharClarao();

    if (estado.tela === "jogo" && mira.ativa && bola.dono === eu) desenharMira();

    ctx.save(); ctx.translate(camera.x, camera.y); desenharFrases(); ctx.restore();

    for (const c of confete) {
      if (c.bici) { desenharBicicleta(c.x, c.y, c.bici, c.c, c.r); continue; }
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
      ctx.fillStyle = c.c; ctx.fillRect(-6, -4, 12, 8);
      ctx.strokeStyle = "#1a1a1a"; ctx.lineWidth = 1.5; ctx.strokeRect(-6, -4, 12, 8);
      ctx.restore();
    }

    // fôlego: barra verde embaixo do jogador, só enquanto não está cheia
    const forcando = Controles.carregando() && bola.dono === eu;
    if (estado.tela === "jogo" && eu.papel === "atacante" && !arma.p && eu.folego < 1) {
      const w = 64, h = 10, x = eu.x - w / 2, y = Math.min(eu.y + 12, ALT - h - 4) - (forcando ? PES + 40 : 0); // com a barra da força na tela, vai para cima da cabeça
      ctx.lineWidth = 3; ctx.strokeStyle = TINTA; ctx.fillStyle = "#fff7e8";
      ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = eu.esgotado ? "#dc2626" : "#3dae4a"; ctx.fillRect(x, y, w * eu.folego, h); ctx.restore();
      ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
    }

    // força do chute: barra embaixo do jogador, enche enquanto o botão está apertado
    if (estado.tela === "jogo" && Controles.carregando() && bola.dono === eu && (eu.papel === "atacante" || eu.armou)) {
      const c = Controles.carga(), w = 76, h = 13, x = eu.x - w / 2, y = Math.min(eu.y + 12, ALT - h - 4);
      ctx.lineWidth = 3; ctx.strokeStyle = TINTA; ctx.fillStyle = "#fff7e8";
      ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = c < 0.45 ? "#3dae4a" : c < 0.85 ? "#f5c518" : "#dc2626";
      ctx.fillRect(x, y, w * c, h);
      ctx.restore();
      ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
    }
    aplicarEstilo();
  }

  // ---------- escolha do modo e do personagem ----------
  // Jogar → atacante ou goleiro → 1 x 1, 2 x 2 ou 3 x 3 (só atacante) → personagem; tocar no personagem já começa a partida
  function carta(p, texto, classe, onde, aoTocar) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "carta " + classe;
    const c = document.createElement("canvas"); c.width = 200; c.height = 220;
    const nome = document.createElement("span"); nome.textContent = texto;
    b.append(c, nome);
    b.addEventListener("click", aoTocar);
    onde.append(b);
    return { p, b, c };
  }
  const modos = [["atacante", "Atacante", azul], ["goleiro", "Goleiro", gAzul]].map(([papel, texto, p]) =>
    Object.assign(carta(p, texto, "modo", $("modos"), () => { Som.ligar(); Som.tocar("toque"); modoTime = naCopa = false; escolherModo(papel); irPara(papel === "atacante" ? "tamanho" : "personagem"); }), { papel }));
  modos.push(Object.assign(carta(vermelho, "Time", "modo", $("modos"), () => { Som.ligar(); Som.tocar("toque"); modoTime = true; naCopa = false; escolherTamanho(2); escolher(eu, convidado); irPara("time"); }), { papel: "time", grupo: [[azul, 58, 204, 1, 1.75], [vermelho, 142, 204, -1, 1.75]] }));
  modos.push(Object.assign(carta(azul, "Competição", "modo", $("modos"), () => { Som.ligar(); Som.tocar("toque"); modoTime = naCopa = true; escolherTamanho(2); escolher(eu, convidado); irPara("copas"); }), { papel: "copa", grupo: [[azul, 50, 204, 1, 1.6]], taca: [140, 206, 0.92, COPAS[0]] }));
  if (window.Sala && Sala.pode()) modos.push(Object.assign(carta(joao, "Amigos", "modo", $("modos"), () => { Som.ligar(); Som.tocar("toque"); modoTime = naCopa = false; escolherModo("atacante"); irPara("amigos"); }), { papel: "amigos", grupo: [[joao, 40, 168, 1, 1.35], [tharcisio, 160, 168, -1, 1.35], [azul, 78, 206, 1, 1.35], [vermelho, 122, 206, -1, 1.35]] }));
  // os dois times em fileiras, do fundo para a frente, num canvas de 300×200; os quatro da turma ficam na frente
  // tamanho do boneco, quantos por fileira, x do primeiro, recuo para o lado e para cima a cada fileira
  const FILEIRAS = { 1: [1.7, 1, 98, 0, 0], 2: [1.4, 1, 112, 42, 40], 3: [1.15, 1, 118, 34, 32], 4: [1, 1, 122, 28, 26], 5: [0.95, 1, 126, 25, 22], 7: [0.8, 2, 130, 17, 32], 10: [0.7, 2, 130, 12, 27] };
  function multidao(n) {
    const [k, porFila, x0, lado, cima] = FILEIRAS[n], r = [], nos = [azul, joao, ...reforcos.filter((p) => p.time === "azul")], eles = [vermelho, tharcisio, ...reforcos.filter((p) => p.time === "vermelho")];
    for (let i = n - 1; i >= 0; i--) {
      const fila = Math.floor(i / porFila), x = x0 - fila * lado - (i % porFila) * 38, y = 188 - fila * cima;
      r.push([nos[i], x, y, 1, k], [eles[i], 300 - x, y, -1, k]);
    }
    return r;
  }
  const TAMANHOS = [1, 2, 3, 4, 5, 7, 10];
  const tamanhos = TAMANHOS.map((n) => [n, `${n} x ${n}`, multidao(n)]
  ).map(([n, texto, grupo]) => { const k = Object.assign(carta(null, texto, "modo", $("tamanhos"), () => { Som.tocar("toque"); escolherTamanho(n); irPara("personagem"); }), { n, grupo }); k.c.width = 300; k.c.height = 200; return k; });
  // modo Bolinha: a fase e, depois da primeira bola especial, qual Bolinha entra em campo
  const cartaoBolinha = Object.assign(carta(azul, "Bolinha", "modo", $("modos"), () => { Som.ligar(); Som.tocar("toque"); entrarNoBolinha(); irPara("fases"); }), { papel: "bolinha",
    pinta(x) { em(x, 121, 196, 1.62, () => Bichos.cachorro(x, { raca: "bolinha", t: 1, gorro: natal ? gorro : null, bandana: natal ? "#dc2626" : null })); } });
  modos.push(cartaoBolinha);
  function em(x, px, py, k, desenho) { x.save(); x.translate(px, py); x.scale(k, k); x.fillStyle = "rgba(0,0,0,0.2)"; x.beginPath(); x.ellipse(-7, 0, 34, 7, 0, 0, Math.PI * 2); x.fill(); desenho(); x.restore(); }
  function entrarNoBolinha() { modoTime = naCopa = false; modoBolinha = true; escolherTamanho(3); escolher(azul); }
  const cartasFase = FASES.map((f) => { const k = Object.assign(carta(azul, f.nome, "modo", $("fases"), () => { Som.tocar("toque"); marcarFase(f); if (bolasGanhas.length) irPara("bolinhas"); else comecar(); }), { fase: f }); return k; });
  function marcarFase(f) { faseDaVez = f; for (const k of cartasFase) { k.b.classList.toggle("escolhida", k.fase === f); k.b.setAttribute("aria-pressed", String(k.fase === f)); } }
  // a vencida mostra o Bolinha que ela libera; a da vez mostra o chefe; a que não abriu é sombra com cadeado
  function desenharFases() {
    for (const { fase: f, b, c } of cartasFase) {
      const x = c.getContext("2d"), ganhou = bolasGanhas.includes(f.id);
      b.disabled = !faseLiberada(f);
      x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, 200, 220);
      if (!ganhou && !b.disabled) { em(x, 88, 206, 1.36, () => Bichos.chefe(x, { t: 1, agua: f.id === "agua" })); x.save(); x.translate(168, 188); Bichos.bola(x, f.id, 19, 1); x.restore(); continue; }
      em(x, 118, 200, 1.9, () => Bichos.cachorro(x, { elemento: f.id, t: 1 }));
      if (ganhou) { x.save(); x.translate(30, 182); Bichos.bola(x, f.id, 17, 1); x.restore(); continue; }
      x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(26,26,26,0.72)"; x.fillRect(0, 0, 200, 220);
      x.globalCompositeOperation = "source-over"; desenharCadeado(x, 100, 112);
    }
  }
  const cartasBolinha = [{ id: null, nome: "Bolinha" }, ...FASES].map((f) => Object.assign(carta(azul, f.nome, "modo", $("bolinhas"), () => { marcarBolinha(f.id); comecar(); }), { elemento: f.id,
    pinta(x) { em(x, 118, 200, 1.9, () => Bichos.cachorro(x, { raca: "bolinha", elemento: f.id, t: 1 })); } }));
  function marcarBolinha(el) {
    elementoDoBolinha = el;
    for (const k of cartasBolinha) { k.b.hidden = !!k.elemento && !bolasGanhas.includes(k.elemento); k.b.classList.toggle("escolhida", k.elemento === el); k.b.setAttribute("aria-pressed", String(k.elemento === el)); }
  }
  const cartas = elenco.map((p) => carta(p, p.nome, p.time, $("escolha"), () => { escolher(p); escolhido(); }));
  // tela inicial: o campo da partida e o tema de Natal
  const cartasCampo = CAMPOS.map((c) => { const k = Object.assign(carta(null, c.nome, "modo", $("campos"), () => { Som.tocar("toque"); escolherCampo(c); irPara("titulo"); }), { campo: c }); k.c.width = 300; k.c.height = 220; return k; });
  function escolherCampo(c) {
    campoEscolhido = c;
    if (estado.tela === "inicio") piso = c;
    try { localStorage.setItem(MEMORIA_CAMPO, c.id); } catch (e) { /* vale só até fechar */ }
    marcarCampo(); marcarEstilo();
  }
  function marcarCampo() {
    for (const k of cartasCampo) { const sim = k.campo === campoEscolhido; k.b.classList.toggle("escolhida", sim); k.b.setAttribute("aria-pressed", String(sim)); }
    $("trocar-campo").setAttribute("aria-label", "Campo: " + campoEscolhido.nome);
    if (!faltam) miniatura($("trocar-campo").firstElementChild, campoEscolhido);
  }
  // estilo do desenho: cada carta mostra o Miguel no campo escolhido, já no estilo dela
  const cartasEstilo = Estilos.lista.map((e) => { const k = Object.assign(carta(null, e.nome, "modo", $("estilos"), () => { Som.tocar("toque"); escolherEstilo(e); irPara("titulo"); }), { estilo: e }); k.c.width = 300; k.c.height = 220; return k; });
  function escolherEstilo(e) {
    estilo = e;
    try { localStorage.setItem(MEMORIA_ESTILO, e.id); } catch (erro) { /* vale só até fechar */ }
    redimensionar(); marcarEstilo();
  }
  function marcarEstilo() {
    for (const k of cartasEstilo) { const sim = k.estilo === estilo; k.b.classList.toggle("escolhida", sim); k.b.setAttribute("aria-pressed", String(sim)); }
    $("trocar-estilo").setAttribute("aria-label", "Estilo: " + estilo.nome);
    if (!faltam) amostra($("trocar-estilo").firstElementChild, estilo);
    $("trocar-estilo").hidden = Estilos.quebrado;
  }
  function amostra(onde, e) {
    const x = onde.getContext("2d"), k = onde.height / 220;
    miniatura(onde, campoEscolhido);
    x.setTransform(1, 0, 0, 1, 0, 0); desenharBonecos(x, [[azul, onde.width / 2 - 22 * k, onde.height * 0.95, 1, 1.35 * k]]);
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (e.n && Estilos.aplicar(e, onde, onde.width, onde.height, 1.3 * k, e.cel * 1.3 * k, 0, 0)) x.drawImage(Estilos.canvas, 0, 0);
  }
  // o canto do gol da direita, com a torcida e o que há em volta
  function miniatura(onde, c) {
    const x = onde.getContext("2d"), k = onde.height / (A - 70), campo = ctx;
    x.setTransform(k, 0, 0, k, (onde.width / k - 2230) * k, -70 * k);
    pintarFundo(x, c, false);
    ctx = x; desenharGol("direita"); ctx = campo;
  }
  function desenharMenuInicial() {
    for (const k of cartasCampo) miniatura(k.c, k.campo);
    const x = $("tema").firstElementChild.getContext("2d"), campo = ctx;
    ctx = x; gorro(76, 78, 92, 6); ctx = campo;
    marcarCampo(); marcarTema();
    if (!Estilos.quebrado) { const teste = tela(4, 4), t = teste.getContext("2d"); t.drawImage(img.bola, 0, 0, 4, 4); Estilos.aplicar(Estilos.lista[1], teste, 4, 4, 1, 1, 0, 0); } // descobre já se o aparelho aguenta
    marcarEstilo();
  }
  function marcarTema() { $("tema").classList.toggle("escolhida", natal); $("tema").setAttribute("aria-pressed", String(natal)); }
  $("tema").addEventListener("click", () => {
    natal = !natal;
    try { localStorage.setItem(MEMORIA_TEMA, natal ? "natal" : "padrao"); } catch (e) { /* vale só até fechar */ }
    Som.ligar(); Som.tocar("toque"); marcarTema(); desenharCartas();
  });
  $("trocar-campo").addEventListener("click", () => { Som.ligar(); Som.tocar("toque"); irPara("campos"); });
  $("trocar-estilo").addEventListener("click", () => { Som.ligar(); Som.tocar("toque"); irPara("estilos"); });
  function escolhido() { if (online) { Som.tocar("toque"); contarMeuVisual(); irPara("sala"); return; } if (!naCopa) { comecar(); return; } Som.tocar("toque"); novaCopa(); irPara("copa"); }
  // os aprovados vêm do site; aberto direto do disco, ou sem resposta, o jogo segue só com a turma
  function receberTorcida(lista) {
    const ate = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
    for (const j of Array.isArray(lista) ? lista : []) {
      if (!j || typeof j.nome !== "string" || !ate(j.numero, 100) || !ate(j.pele, PELES.length) || !ate(j.cor, CABELOS.length)) continue;
      const k = Object.assign(carta(vagaDe(j), j.nome.slice(0, 16), "azul", $("escolha"), () => { escolher(k.p, j); escolhido(); }), { convidado: j });
      cartas.push(k);
    }
    escolher(eu, convidado);
    if (passoMenu === "personagem") desenharCartas(cartas);
  }
  // uma camisa por time; a mesma grade serve para o meu time e para o adversário
  const cartasTime = TIMES.map((u) => {
    const k = Object.assign(carta(azul, u.sigla, "time", $("times"), () => { if (k.b.disabled) return; Som.tocar("toque"); marcarTime(u); irPara(passoMenu === "time" && !naCopa ? "rival" : "personagem"); }), { u });
    k.b.setAttribute("aria-label", u.nome); k.c.width = 168; k.c.height = 252;
    return k;
  });
  function desenharTimes() {
    if (!img.uniforme.naturalWidth) { modos[2].b.hidden = modos[3].b.hidden = true; return; } // sem a imagem não há modo time nem competição
    for (const k of cartasTime) { k.c.getContext("2d").drawImage(pintarUniforme(k.u), 80, 102, 84, 126, 0, 0, 168, 252); }
  }
  const disponiveis = () => naCopa ? copaEscolhida.times : TIMES.slice(0, DO_MODO_TIME);
  function marcarTime(u) {
    if (passoMenu === "rival") rival = u;
    else { meuTime = u; const l = disponiveis(); if (rival === u || !l.includes(rival)) rival = l[(l.indexOf(u) + 1) % l.length]; }
    atualizarTimes();
  }
  function atualizarTimes() {
    const atual = passoMenu === "rival" ? rival : meuTime, lista = disponiveis();
    for (const k of cartasTime) {
      k.b.hidden = !lista.includes(k.u);
      k.b.disabled = passoMenu === "rival" && k.u === meuTime;
      k.b.classList.toggle("escolhida", k.u === atual); k.b.setAttribute("aria-pressed", String(k.u === atual));
    }
    desenharConfronto($("confronto"), passoMenu !== "rival");
  }
  // eu de um lado, o adversário do outro; enquanto escolho o meu, ele é só uma sombra
  function desenharConfronto(c, soSombra) {
    const x = c.getContext("2d");
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
    if (!img.uniforme.naturalWidth) return;
    const corpo = (u, sombra, lado) => {
      const b = tela(256, 320), y = b.getContext("2d"); y.drawImage(pintarUniforme(u), 0, 0);
      if (sombra) { y.globalCompositeOperation = "source-in"; y.fillStyle = "rgba(26,26,26,0.55)"; y.fillRect(0, 0, 256, 320); }
      x.setTransform(lado * 0.62, 0, 0, 0.62, 200 - lado * 190, 0); x.drawImage(b, 0, 0);
    };
    corpo(meuTime, false, 1); corpo(soSombra ? rival : uniformeDoRival(), soSombra, -1);
    escreverX(x);
  }
  function escreverX(x) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.font = "700 54px " + getComputedStyle(document.body).fontFamily; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
    x.lineWidth = 10; x.strokeStyle = TINTA; x.strokeText("x", 200, 110); x.fillStyle = "white"; x.fillText("x", 200, 110);
  }

  // ---------- telas da competição ----------
  const cartasCopa = COPAS.map((u) => { const k = Object.assign(carta(azul, u.nome, "modo", $("copas"), () => { Som.tocar("toque"); marcarCopa(u); abrirCopa(); }), { u }); return k; });
  const emAndamento = () => copa && !copa.fim && copa.fase > 0;
  function marcarCopa(u) {
    copaEscolhida = u;
    for (const k of cartasCopa) { k.b.classList.toggle("escolhida", k.u === u); k.b.setAttribute("aria-pressed", String(k.u === u)); }
  }
  // a que ficou no meio continua de onde parou
  function abrirCopa() {
    if (emAndamento() && copa.id === copaEscolhida.id) { irPara("copa"); return; }
    marcarTime(copaEscolhida.times.includes(meuTime) ? meuTime : copaEscolhida.times[0]);
    irPara("time");
  }
  function desenharCadeado(x, cx, cy) {
    x.save(); x.translate(cx, cy); x.lineCap = x.lineJoin = "round";
    x.beginPath(); x.moveTo(-20, 0); x.lineTo(-20, -18); x.arc(0, -18, 20, Math.PI, 0); x.lineTo(20, 0);
    x.lineWidth = 20; x.strokeStyle = TINTA; x.stroke(); x.lineWidth = 9; x.strokeStyle = "#d7dde6"; x.stroke();
    x.beginPath(); x.roundRect(-36, -4, 72, 56, 11); x.fillStyle = "#ffd84d"; x.fill(); x.lineWidth = 6; x.strokeStyle = TINTA; x.stroke();
    x.beginPath(); x.arc(0, 19, 7, 0, Math.PI * 2); x.fillStyle = TINTA; x.fill(); x.beginPath(); x.moveTo(0, 20); x.lineTo(0, 34); x.stroke();
    x.restore();
  }
  // a taça que ainda não ganhei é só uma sombra; a que ainda não abriu tem um cadeado
  function desenharCopas() {
    for (const { u, b, c } of cartasCopa) {
      const x = c.getContext("2d");
      x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, 200, 220);
      desenharTaca(x, 100, 208, 1.45, u);
      if (!trofeus[u.id]) { x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(26,26,26,0.72)"; x.fillRect(0, 0, 200, 220); }
      b.disabled = !liberada(u);
      if (b.disabled) { x.globalCompositeOperation = "source-over"; desenharCadeado(x, 100, 112); }
    }
  }
  const festaDaTaca = () => estado.tela === "inicio" && ((passoMenu === "fases" && bolinhaNova) || passoMenu === "final" || (passoMenu === "copa" && !!copa && copa.fim === "campeao"));
  const no = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
  function camisa(u) {
    const c = no("canvas"); c.width = 84; c.height = 126;
    c.getContext("2d").drawImage(pintarUniforme(u), 80, 102, 84, 126, 0, 0, 84, 126);
    return c;
  }
  // quem escolhi contra quem marca ele, cada um com a camisa do jogo
  function desenharDuelo() {
    const x = $("copa-confronto").getContext("2d"), outro = eu.duelo || (eu.time === "azul" ? vermelho : azul);
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 400, 200);
    uniformeCarta = pintarUniforme(meuTime); desenharBonecos(x, [[eu, 95, 190, 1, 1.5, convidado]]);
    uniformeCarta = pintarUniforme(uniformeDoRival()); desenharBonecos(x, [[outro, 305, 190, -1, 1.5, null]]);
    uniformeCarta = null;
    escreverX(x);
  }
  function atualizarCopa() {
    const daVez = copaAtual(), campeao = copa.fim === "campeao";
    copaEscolhida = daVez; meuTime = porSigla(copa.meu);
    const torcedor = copa.torcida === null ? null : cartas.find((k) => k.convidado && k.convidado.id === copa.torcida);
    escolher(elenco[copa.quem], torcedor ? torcedor.convidado : null);
    $("copa-nome").textContent = campeao ? "Campeão!" : daVez.nome;
    $("copa-quadro").hidden = campeao; $("copa-taca").hidden = !campeao;
    $("copa-jogar").textContent = copa.fim ? "Jogar de novo" : "Jogar";
    $("copa-confronto").hidden = !!copa.fim;
    const muitos = copa.grupos.length > 2, noGrupo = copa.fase < MATA;
    $("copa-fase").textContent = copa.fim ? "Eliminado" : noGrupo ? `Jogo ${copa.fase + 1} de 3` : nomeDaFase(daFase(copa.fase).length);
    $("copa-botoes").hidden = !muitos;
    $("copa-chave").disabled = !daFase(MATA).length;
    $("copa").classList.toggle("muitos", muitos);
    if (campeao) {
      const x = $("copa-taca").getContext("2d"), par = eu.parceiro || (eu.time === "azul" ? azul : vermelho);
      uniformeCarta = pintarUniforme(meuTime);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 520, 250);
      desenharBonecos(x, [[eu, 100, 236, 1, 1.75, convidado], [par, 420, 236, -1, 1.75, null]]);
      x.setTransform(1, 0, 0, 1, 0, 0); desenharTaca(x, 260, 238, 1.7, daVez);
      uniformeCarta = null;
      return;
    }
    const l = $("copa-tabela"); l.replaceChildren();
    if (noGrupo) {
      const topo = no("div", "linha topo"); topo.append(no("span", "", "Grupo A"), no("span", "", "Pontos")); l.append(topo);
      tabela(copa.grupos[0]).forEach(({ s, p }, i) => {
        const r = no("div", "linha" + (s === copa.meu ? " eu" : "") + (i < 2 && copa.jogos.length ? " passa" : ""));
        r.append(camisa(porSigla(s)), no("span", "", s), no("b", "", p)); l.append(r);
      });
    } else {
      // com 2 grupos cabem a semifinal e a final; com 8 fica só o meu jogo, e o resto está em "Chave"
      const fases = muitos ? [copa.fase] : [MATA, MATA + 1];
      for (const f of fases) {
        const js = daFase(f).filter((g) => !muitos || g[1] === copa.meu || g[2] === copa.meu);
        l.append(no("div", "linha topo", nomeDaFase(muitos ? daFase(f).length : f === MATA ? 2 : 1)));
        for (const [, a, b, ga, gb] of js.length ? js : [[f, "", "", null, null]]) {
          const r = no("div", "linha chave" + (a === copa.meu || b === copa.meu ? " eu" : ""));
          r.append(a ? camisa(porSigla(a)) : no("i"), no("span", "", a), no("b", "", ga === null ? "x" : `${ga} x ${gb}`), no("span", "", b), b ? camisa(porSigla(b)) : no("i")); l.append(r);
        }
      }
    }
    if (!copa.fim) { rival = adversario(); desenharDuelo(); }
  }
  // todos os grupos de uma vez, com quem passa marcado
  function mostrarGrupos() {
    const l = $("copa-grupos"); l.replaceChildren();
    copa.grupos.forEach((g, i) => {
      const q = no("div", "grupo"); q.append(no("div", "topo", `Grupo ${LETRAS[i]}`));
      tabela(g).forEach(({ s, p }, k) => {
        const r = no("div", "linha" + (s === copa.meu ? " eu" : "") + (k < 2 && copa.jogos.length ? " passa" : ""));
        r.append(no("span", "", s), no("b", "", p)); q.append(r);
      });
      l.append(q);
    });
  }
  // o mata-mata inteiro, uma coluna por fase: quem perdeu fica apagado, e assim se vê quem eliminou quem
  function mostrarChave() {
    const l = $("copa-grupos"); l.replaceChildren();
    for (let f = MATA, n = copa.grupos.length; f <= ultima(copa.grupos.length); f++, n /= 2) {
      const q = no("div", "coluna"), js = daFase(f); q.append(no("div", "topo", nomeDaFase(n)));
      const lista = no("div", "jogos"); q.append(lista);
      for (let i = 0; i < n; i++) {
        const [, a, b, ga, gb] = js[i] || [f, "", "", null, null], feito = ga !== null;
        const r = no("div", "jogo" + (a === copa.meu || b === copa.meu ? " eu" : ""));
        r.append(no("span", feito && ga < gb ? "saiu" : "", a), no("b", "", feito ? `${ga} x ${gb}` : "x"), no("span", feito && gb < ga ? "saiu" : "", b)); lista.append(r);
      }
      l.append(q);
    }
  }
  for (const [id, passo] of [["copa-ver-grupos", "grupos"], ["copa-chave", "chave"]]) $(id).addEventListener("click", () => { Som.tocar("toque"); irPara(passo); });
  $("copa-jogar").addEventListener("click", () => { if (!copa.fim) { comecar(); return; } Som.tocar("toque"); copa = null; irPara("copas"); });

  let passoMenu = "titulo"; // titulo | campos | estilos | modo | tamanho | time | rival | personagem | copas | copa | final
  let depoisDoFinal = "copas";
  function irPara(passo) {
    // o final secreto entra na frente da estante ou da tabela; se acabei de ser campeão, a festa da taça vem antes
    const final = (passo === "copas" || (passo === "copa" && copa.fim !== "campeao")) && finalPendente();
    if (final) {
      depoisDoFinal = passo; passo = "final";
      vistos.push(final.id); guardarCopa();
      $("final-texto").textContent = final.texto;
      $("final-desenho").src = final.desenho;
      $("final-numero").textContent = `Final ${final.numero}/${TOTAL_FINAIS}`;
    }
    passoMenu = passo;
    const noBolinha = passo === "fases" || passo === "bolinhas";
    if (!noBolinha) { modoBolinha = bolinhaNova = false; recolherBichos(); }
    $("titulo").textContent = noBolinha ? "Bolinha e a Montanha" : "Futebol";
    $("fases").hidden = passo !== "fases"; $("bolinhas").hidden = passo !== "bolinhas";
    if (passo === "fases") { marcarFase(faseDaVez); desenharFases(); }
    if (passo === "bolinhas") { bolinhaNova = false; marcarBolinha(elementoDoBolinha); desenharCartas(cartasBolinha); }
    $("jogar").hidden = $("ajustes").hidden = passo !== "titulo";
    $("campos").hidden = passo !== "campos";
    $("estilos").hidden = passo !== "estilos";
    if (passo === "estilos") for (const k of cartasEstilo) amostra(k.c, k.estilo);
    $("modos").hidden = passo !== "modo";
    $("tamanhos").hidden = passo !== "tamanho";
    $("escolha").hidden = passo !== "personagem";
    $("boneco").hidden = passo !== "boneco";
    $("amigos").hidden = passo !== "amigos";
    $("sala").hidden = passo !== "sala";
    const escolhendoTime = passo === "time" || passo === "rival";
    $("times").hidden = $("confronto").hidden = !escolhendoTime;
    $("titulo").hidden = escolhendoTime || ["copas", "copa", "grupos", "chave", "final", "tamanho", "boneco", "sala"].includes(passo);
    $("final").hidden = passo !== "final";
    $("copas").hidden = $("gols-total").hidden = passo !== "copas";
    $("gols-total").lastElementChild.textContent = gols; $("gols-total").setAttribute("aria-label", `Gols: ${gols}`);
    $("copa").hidden = passo !== "copa";
    const vendo = passo === "grupos" || passo === "chave";
    $("copa-grupos").hidden = !vendo;
    if (vendo) { $("copa-grupos").className = passo; (passo === "grupos" ? mostrarGrupos : mostrarChave)(); }
    if (escolhendoTime) { if (!disponiveis().includes(meuTime)) marcarTime(disponiveis()[0]); atualizarTimes(); }
    if (passo === "copas") { marcarCopa(emAndamento() ? copaAtual() : copaEscolhida); desenharCopas(); }
    uniformeCarta = modoTime && passo === "personagem" ? pintarUniforme(meuTime) : null;
    if (passo === "personagem") { desenharCartas(cartas); desenharPersonalizar(); $("escolha").scrollLeft = 0; }
    $("voltar").hidden = passo === "titulo";
    estado.tela = "inicio";
    if (passo === "copa") atualizarCopa();
    if (passo === "sala") mostrarSala();
    $("inicio").classList.toggle("festa", festaDaTaca());
    if (festaDaTaca()) Som.tocar("gol");
    mostrar("inicio");
  }
  const anterior = () => {
    if (["modo", "campos", "estilos"].includes(passoMenu)) return "titulo";
    if (passoMenu === "rival") return "time";
    if (passoMenu === "boneco") return "personagem";
    if (passoMenu === "bolinhas") return "fases";
    if (passoMenu === "final") return depoisDoFinal;
    if (passoMenu === "grupos" || passoMenu === "chave") return "copa";
    if (passoMenu === "copa") return emAndamento() || copa.fim ? "copas" : "personagem"; // antes do primeiro jogo ainda dá para trocar
    if (passoMenu === "time") return naCopa ? "copas" : "modo";
    if (passoMenu === "sala") return "amigos";
    if (passoMenu === "personagem" && online) return "sala";
    if (passoMenu === "personagem") return naCopa ? "time" : modoTime ? "rival" : eu.papel === "atacante" ? "tamanho" : "modo";
    return "modo";
  };
  // ---------- Personalizar: o boneco da criança, guardado só neste aparelho ----------
  const MEMORIA_BONECO = "futebol-boneco";
  const TIPOS = ["curto", "espetado", "topete", "franja", "cacheado"], DESENHOS = ["lisa", "listras", "aros", "faixa"];
  const PALETA = ["#ffffff", "#262626", "#9ca3af", "#dc2626", "#f97316", "#f5c518", "#16a34a", "#38bdf8", "#2563eb", "#1e3a8a", "#7c3aed", "#ec4899"];
  const limparNome = (v, ate = 12) => String(v).replace(/[^\p{L}\p{N} .-]/gu, "").replace(/\s+/g, " ").slice(0, ate);
  const NOVO = { nome: "", numero: 10, pele: 1, cor: 0, cabelo: "espetado", uniforme: { desenho: "lisa", cores: ["#2563eb", "#ffffff"], calcao: "#ffffff", meia: "#2563eb" } };
  // o que vem da memória do aparelho é conferido campo a campo: valor estranho volta ao de fábrica
  function bonecoSeguro(b, papel) {
    b = b && typeof b === "object" ? b : {};
    const u = b.uniforme && typeof b.uniforme === "object" ? b.uniforme : {}, n = NOVO.uniforme;
    const da = (lista, v, f) => lista.includes(v) ? v : f, ate = (v, m, f) => Number.isInteger(v) && v >= 0 && v < m ? v : f;
    const c = Array.isArray(u.cores) ? u.cores : [];
    const r = { id: "meu-" + papel, posicao: papel, versao: 0, nome: limparNome(typeof b.nome === "string" ? b.nome : "").trim(), numero: ate(b.numero, 100, NOVO.numero),
      pele: ate(b.pele, PELES.length, NOVO.pele), cor: ate(b.cor, CABELOS.length, NOVO.cor), cabelo: da(TIPOS, b.cabelo, NOVO.cabelo) };
    if (papel === "atacante") r.uniforme = { desenho: da(DESENHOS, u.desenho, n.desenho), cores: [da(PALETA, c[0], n.cores[0]), da(PALETA, c[1], n.cores[1])], calcao: da(PALETA, u.calcao, n.calcao), meia: da(PALETA, u.meia, n.meia) };
    return r;
  }
  const meusBonecos = {};
  function criarBoneco(papel, dados) {
    const j = bonecoSeguro(dados, papel);
    const k = Object.assign(carta(vagaDe(j), j.nome || String(j.numero), "azul meu", $("escolha"), () => { escolher(k.p, j); escolhido(); }), { convidado: j });
    cartas.push(k);
    return meusBonecos[papel] = { j, k };
  }
  function guardarBoneco() {
    try { localStorage.setItem(MEMORIA_BONECO, JSON.stringify(Object.fromEntries(Object.entries(meusBonecos).map(([papel, { j }]) => [papel, j])))); } catch (e) { /* vale só até fechar */ }
  }
  try {
    const m = JSON.parse(localStorage.getItem(MEMORIA_BONECO)) || {};
    for (const papel of ["atacante", "goleiro"]) if (m[papel]) criarBoneco(papel, m[papel]);
  } catch (e) { /* sem memória, ainda não há boneco */ }
  let editando = null, parte = "camisa"; // que peça da roupa recebe a cor tocada
  const PARTES = { camisa: "Camisa", detalhe: "Detalhe", calcao: "Calção", meia: "Meia" };
  const corDaParte = (u) => parte === "camisa" ? u.cores[0] : parte === "detalhe" ? u.cores[1] : u[parte];
  function mudarBoneco(muda) {
    muda(editando.j);
    editando.j.versao++;
    editando.k.b.lastElementChild.textContent = editando.j.nome || String(editando.j.numero);
    guardarBoneco(); mostrarBoneco();
  }
  function opcao(onde, rotulo, valor, tocar, conteudo) {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-label", rotulo); b.valor = valor;
    if (conteudo) b.append(conteudo);
    b.addEventListener("click", () => { Som.tocar("toque"); tocar(); });
    $(onde).append(b);
    return b;
  }
  const quadrinho = () => { const c = document.createElement("canvas"); c.width = c.height = 88; return c; };
  const mancha = (cor) => { const i = document.createElement("i"); i.style.background = cor; return i; };
  TIPOS.forEach((v, i) => opcao("boneco-cabelo", `Cabelo ${i + 1}`, v, () => mudarBoneco((j) => { j.cabelo = v; }), quadrinho()));
  CABELOS.forEach((c, i) => opcao("boneco-cor", `Cor do cabelo ${i + 1}`, i, () => mudarBoneco((j) => { j.cor = i; }), mancha(c)));
  PELES.forEach((c, i) => opcao("boneco-pele", `Pele ${i + 1}`, i, () => mudarBoneco((j) => { j.pele = i; }), mancha(c)));
  DESENHOS.forEach((v, i) => opcao("boneco-camisa", `Camisa ${i + 1}`, v, () => mudarBoneco((j) => { j.uniforme.desenho = v; if (v === "lisa" && parte === "detalhe") parte = "camisa"; }), quadrinho()));
  Object.entries(PARTES).forEach(([v, texto]) => opcao("boneco-parte", texto, v, () => { parte = v; mostrarBoneco(); }, texto));
  PALETA.forEach((c, i) => opcao("boneco-paleta", `Cor ${i + 1}`, c, () => mudarBoneco(({ uniforme: u }) => { if (parte === "camisa") u.cores[0] = c; else if (parte === "detalhe") u.cores[1] = c; else u[parte] = c; }), mancha(c)));
  function mostrarBoneco() {
    const { j, k } = editando, u = j.uniforme, limpo = (c) => { const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); return x; };
    const marcar = (onde, v) => { for (const b of $(onde).children) { const sim = b.valor === v; b.classList.toggle("escolhida", sim); b.setAttribute("aria-pressed", String(sim)); } };
    marcar("boneco-cabelo", j.cabelo); marcar("boneco-cor", j.cor); marcar("boneco-pele", j.pele);
    desenharBonecos(limpo($("boneco-previa")), [[k.p, 130, 282, 1, 2.75, j]]);
    const festivo = natal; natal = false; // o gorro taparia justo o cabelo que se escolhe
    for (const b of $("boneco-cabelo").children) desenharBonecos(limpo(b.firstChild), [[k.p, 42, k.p.papel === "goleiro" ? 176 : 164, 1, 1.75, { ...j, cabelo: b.valor }]]);
    natal = festivo;
    $("boneco-roupa").hidden = !u;
    if (!u) return;
    marcar("boneco-camisa", u.desenho); marcar("boneco-parte", parte); marcar("boneco-paleta", corDaParte(u));
    [...$("boneco-parte").children].find((b) => b.valor === "detalhe").disabled = u.desenho === "lisa";
    for (const b of $("boneco-camisa").children) limpo(b.firstChild).drawImage(pintarUniforme({ ...u, desenho: b.valor }), 82, 92, 92, 92, 0, 0, 88, 88);
  }
  function abrirBoneco() {
    editando = meusBonecos[eu.papel] || criarBoneco(eu.papel, NOVO);
    escolher(editando.k.p, editando.j);
    guardarBoneco();
    $("boneco-nome").value = editando.j.nome; $("boneco-numero").value = editando.j.numero;
    irPara("boneco");
    mostrarBoneco();
  }
  $("boneco-nome").addEventListener("input", (e) => { const v = limparNome(e.target.value); if (v !== e.target.value) e.target.value = v; mudarBoneco((j) => { j.nome = v.trim(); }); });
  $("boneco-numero").addEventListener("input", (e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 2); if (v !== e.target.value) e.target.value = v; if (v) mudarBoneco((j) => { j.numero = Number(v); }); });
  for (const id of ["boneco-nome", "boneco-numero"]) $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); });
  $("boneco-jogar").addEventListener("click", () => { escolher(editando.k.p, editando.j); escolhido(); });
  const cartaPersonalizar = carta(null, "Personalizar", "azul", $("escolha"), () => { Som.ligar(); Som.tocar("toque"); abrirBoneco(); });
  cartaPersonalizar.b.id = "personalizar";
  function desenharPersonalizar() { // o boneco em cinza com um lápis: ainda por fazer
    const { c } = cartaPersonalizar, x = c.getContext("2d");
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 200, 220);
    x.save(); x.filter = "grayscale(1)"; x.globalAlpha = 0.55; const base = quadroDoBoneco(); x.drawImage(base, 0, 0); x.restore();
    x.save(); x.translate(134, 130); x.rotate(Math.PI / 4); x.lineJoin = "round"; x.lineWidth = 7; x.strokeStyle = TINTA;
    for (const [d, cor] of [[[-13, -66, 26, 16], "#ec4899"], [[-13, -50, 26, 74], "#f5c518"]]) { x.beginPath(); x.rect(...d); x.stroke(); x.fillStyle = cor; x.fill(); }
    x.beginPath(); x.moveTo(-13, 24); x.lineTo(0, 52); x.lineTo(13, 24); x.closePath(); x.stroke(); x.fillStyle = "#fff7e8"; x.fill(); x.fillStyle = TINTA; x.beginPath(); x.moveTo(-5, 41); x.lineTo(0, 52); x.lineTo(5, 41); x.fill();
    x.restore();
  }
  function quadroDoBoneco() { const c = document.createElement("canvas"); c.width = 200; c.height = 220; desenharBonecos(c.getContext("2d"), [[eu.papel === "goleiro" ? gAzul : azul, 84, 204, 1, natal ? 1.8 : 2.1, null]]); return c; }

  const voltar = () => { if (passoMenu !== "titulo") { Som.tocar("toque"); const passo = anterior(); if (passoMenu === "sala") fecharSala(); irPara(passo); } };
  function escolher(p, j = null) {
    eu = p; convidado = j; euEscolhido = null;
    mira.ativa = false;
    const marcar = (k, sim) => { k.b.classList.toggle("escolhida", sim); k.b.setAttribute("aria-pressed", String(sim)); };
    for (const k of cartas) { marcar(k, k.p === p && (k.convidado || null) === j); k.b.hidden = !modoTime && k.p.papel !== p.papel; }
    for (const k of modos) marcar(k, k.papel === (modoBolinha ? "bolinha" : naCopa ? "copa" : modoTime ? "time" : p.papel));
  }
  function escolherTamanho(n) {
    porTime = n;
    for (const k of tamanhos) { k.b.classList.toggle("escolhida", k.n === n); k.b.setAttribute("aria-pressed", String(k.n === n)); }
  }
  // troca o modo mantendo o personagem, se ele já for desse modo
  function escolherModo(papel) {
    if (eu.papel === papel) escolher(eu, convidado); else escolher(papel === "goleiro" ? gAzul : azul);
  }
  let uniformeCarta = null; // no modo time, a escolha do personagem mostra todos com a camisa do meu time
  // usa o mesmo desenho do campo, trocando o canvas por um instante
  function desenharCartas(quais = [...modos, ...tamanhos, ...cartas]) {
    for (const { p: um, c, grupo, taca, convidado: j, pinta } of quais) {
      const x = c.getContext("2d");
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
      if (pinta) { const campo = ctx; ctx = x; pinta(x); ctx = campo; continue; }
      desenharBonecos(x, grupo || [[um, 100, 204, 1, natal ? 1.8 : 2.1, j]]);
      if (taca) { x.setTransform(1, 0, 0, 1, 0, 0); desenharTaca(x, ...taca); }
    }
  }
  function desenharBonecos(onde, grupo) {
    const campo = ctx, tela = estado.tela;
    estado.tela = "inicio"; // sem nome nem marca embaixo do boneco
    ctx = onde;
    for (const [p, x, y, dir, k, j, visual] of grupo) {
        const guarda = { dir: p.dir, m: p.m, vx: p.vx, vy: p.vy, nome: p.nome, apelido: p.apelido, cabelo: p.cabelo, figura: p.figura, rig: p.rig };
        Object.assign(p, originais.get(p), j && aparencia(j), j && { figura: pintarConvidado(j, (p.papel === "atacante" && (uniformeCarta || (j.uniforme && pintarUniforme(j.uniforme)))) || img[p.sprite]) }, visual, { dir, m: null, vx: 0, vy: 0 });
        ctx.setTransform(k, 0, 0, k, x - p.x * k, y - p.y * k);
        desenharPessoa(p);
        Object.assign(p, guarda);
    }
    ctx = campo; estado.tela = tela;
  }

  // ---------- jogar com amigos ----------
  // Quem cria a sala roda a partida e manda, 25 vezes por segundo, um retrato dela; os amigos mandam só os comandos. O aparelho do
  // amigo desenha um pouco atrás do último retrato, para andar liso, e adianta o próprio boneco, para responder na hora.
  // Tudo o que chega pela rede é conferido antes de usar
  const RETRATO = 40, COMANDO = 33, ATRASO = 90; // milissegundos
  const LADOS = ["azul", "vermelho"];
  const numero = (v) => Number.isFinite(v) ? v : 0;
  const lista = (v) => Array.isArray(v) ? v : [];
  const visitante = () => !!online && !online.dono && online.jogando;
  const natural = new Map([...elenco, ...reforcos].map((p) => [p, { nome: p.nome, apelido: p.apelido, cabelo: p.cabelo, figura: null, rig: null, pele: undefined }]));
  const coresDoEfeito = () => [FOGO, VENTO, GELO];
  const ordemDaSala = (n) => [...elenco.slice(0, 4).filter((p) => n > 1 || p === azul || p === vermelho), ...reforcos.slice(0, Math.max(0, n - 2) * 2)];

  const atual = () => ({ eu, convidado });
  // visual de cada pessoa: um da turma, pelo número, ou o boneco dela
  const meuVisual = ({ eu, convidado } = online && online.meu || atual()) => {
    if (!convidado) return { quem: Math.max(0, elenco.indexOf(eu)) };
    const { nome, numero: n, pele, cor, cabelo } = convidado;
    return { boneco: { nome, numero: n, pele, cor, cabelo } };
  };
  function visualSeguro(v) {
    if (v && v.boneco) { const { uniforme, ...b } = bonecoSeguro(v.boneco, "atacante"); return { boneco: b }; }
    return { quem: v && [0, 1, 2, 3].includes(v.quem) ? v.quem : 0 };
  }
  function comoFica(v, p) { // o que muda no jogador p para ele ficar com este visual
    if (v.boneco) return { ...aparencia(v.boneco), pele: v.boneco.pele, figura: pintarConvidado(v.boneco, img[p.sprite]) };
    const { nome, apelido, cabelo } = natural.get(elenco[v.quem]);
    return { nome, apelido, cabelo, figura: null, rig: null, pele: undefined };
  }
  const nomeDe = (v) => v.boneco ? v.boneco.nome || String(v.boneco.numero) : natural.get(elenco[v.quem]).nome;

  function abrirSala(pedido) {
    fecharSala();
    if (eu.papel === "goleiro") escolher(azul);
    const s = online = { dono: pedido.t === "criar", codigo: "", n: 0, gente: [], tamanho: 2, piso: campoEscolhido, jogando: false, partida: 0, campo: [], fotos: [], eventos: [], evento: 0, contas: [0, 0, 0, 0, 0, 0], calado: false };
    s.rede = Sala.ligar(pedido, (texto, m) => { if (online === s) { if (m) doServidor(m); else if (s.dono) doAmigo(texto); else doDono(texto); } }, (motivo) => {
      if (online !== s) return;
      const emJogo = s.jogando;
      fecharSala();
      avisarSala({ "nao-existe": "Sala não encontrada", cheia: "Sala cheia", fechou: "A sala fechou", rede: "Sem conexão" }[motivo] || "Tente daqui a pouco");
      if (emJogo) { Controles.zerar(); Som.torcida(false); Som.musica(false); }
      if (emJogo || estado.tela === "fim" || passoMenu !== "amigos") irPara("amigos");
    });
  }
  function fecharSala() {
    const s = online;
    if (!s) return;
    if (s.jogando) acabarPartidaDaSala();
    online = null;
    s.rede.fechar(s.dono);
    if (new URLSearchParams(location.search).has("sala")) history.replaceState(null, "", location.pathname + location.hash);
  }
  function avisarSala(texto) {
    const a = $("aviso-sala");
    a.textContent = texto; a.classList.add("visivel");
    clearTimeout(avisarSala.t); avisarSala.t = setTimeout(() => a.classList.remove("visivel"), 4000);
  }

  // ---- a sala antes do jogo ----
  const doLado = (lado) => online.gente.filter((h) => h.lado === lado);
  function pessoaNova(n) { return { n, lado: doLado("azul").length <= doLado("vermelho").length ? "azul" : "vermelho", visual: { quem: 0 }, p: null, cmd: n ? comandosDeLonge() : null, mira: { ativa: false, y: MEIO_GOL } }; }
  function doServidor(m) {
    const s = online;
    if (m.t === "sala") {
      const primeira = !s.codigo;
      s.codigo = String(m.codigo); s.n = numero(m.eu);
      if (s.dono) {
        if (primeira) s.gente = [Object.assign(pessoaNova(0), { visual: meuVisual() })];
        else for (const h of s.gente.filter((o) => o.n && !lista(m.gente).includes(o.n))) sairDaSala(h.n); // saiu enquanto eu estava fora
        for (const n of lista(m.gente)) if (!s.gente.some((h) => h.n === n)) chegarNaSala(n);
        contarSala();
      } else { s.contas = [0, 0, 0, 0, 0, 0]; contarMeuVisual(); }
      if (primeira) irPara("sala");
    } else if (m.t === "entrou" && s.dono) chegarNaSala(numero(m.n));
    else if (m.t === "saiu" && s.dono) sairDaSala(numero(m.n));
  }
  function chegarNaSala(n) { sairDaSala(n, false); online.gente.push(pessoaNova(n)); contarSala(); }
  function sairDaSala(n, conta = true) {
    const h = online.gente.find((o) => o.n === n);
    if (!h) return;
    online.gente = online.gente.filter((o) => o !== h); // o jogador dela passa para o computador
    if (h.p) { online.vago = h.p; online.vagoCorpo = h.corpo; }
    if (conta) contarSala();
  }
  function contarMeuVisual() {
    if (!online.dono) { online.rede.mandar("m" + JSON.stringify({ t: "oi", visual: meuVisual() })); return; }
    const h = online.gente.find((o) => o.n === 0);
    if (h) h.visual = meuVisual();
    contarSala();
  }
  function trocarLado(lado) {
    if (!online.dono) { online.rede.mandar("m" + JSON.stringify({ t: "lado", lado })); return; }
    const h = online.gente.find((o) => o.n === 0);
    if (h) h.lado = lado;
    contarSala();
  }
  const cabe = (n) => n >= Math.max(1, ...LADOS.map((l) => doLado(l).length));
  function contarSala() {
    const s = online;
    if (!cabe(s.tamanho)) s.tamanho = TAMANHOS.find(cabe);
    s.rede.mandar("h" + JSON.stringify({ t: "sala", tamanho: s.tamanho, gente: s.gente.map(({ n, lado, visual }) => ({ n, lado, visual })) }));
    if (passoMenu === "sala" && !s.jogando) mostrarSala();
  }
  function doAmigo(texto) {
    const n = Number(texto[0]), h = online.gente.find((o) => o.n === n);
    if (!h || !h.cmd) return;
    let m; try { m = JSON.parse(texto.slice(2)); } catch (e) { return; }
    if (texto[1] === "c") { h.cmd.ouvir(lista(m)); return; }
    if (!m) return;
    if (m.t === "oi") { h.visual = visualSeguro(m.visual); contarSala(); if (online.jogando) entrarNoMeio(h); }
    if (m.t === "pronto") h.pronto = true;
    if (m.t === "lado" && LADOS.includes(m.lado) && !online.jogando) { h.lado = m.lado; contarSala(); }
  }
  function mostrarSala() {
    const s = online;
    if (!s) return;
    $("sala-codigo").textContent = s.codigo;
    $("sala-tamanho").textContent = `${s.tamanho} x ${s.tamanho}`; $("sala-tamanho").disabled = !s.dono;
    $("sala-jogar").hidden = !s.dono;
    for (const lado of LADOS) {
      $("sala-" + lado).replaceChildren(...doLado(lado).map((h) => {
        const b = document.createElement("button"), c = document.createElement("canvas"), nome = document.createElement("span"), p = lado === "azul" ? azul : vermelho;
        b.type = "button"; b.className = "carta" + (h.n === s.n ? " escolhida" : ""); b.disabled = h.n !== s.n;
        c.width = 200; c.height = 220; nome.textContent = nomeDe(h.visual);
        b.append(c, nome);
        b.addEventListener("click", (e) => { e.stopPropagation(); Som.tocar("toque"); irPara("personagem"); });
        desenharBonecos(c.getContext("2d"), [[p, 100, 204, 1, natal ? 1.8 : 2.1, null, comoFica(h.visual, p)]]);
        return b;
      }));
    }
  }

  // ---- começo e fim da partida ----
  function jogarSala() {
    const s = online, campo = ordemDaSala(s.tamanho);
    s.campo = [...campo, gAzul, gVermelho];
    for (const lado of LADOS) {
      const vagas = campo.filter((p) => p.time === lado);
      doLado(lado).forEach((h, i) => { h.p = h.corpo = vagas[i]; });
    }
    const usados = s.gente.map((h) => nomeDe(h.visual)), livres = NOMES.filter((n) => !usados.includes(n)).sort(() => Math.random() - 0.5);
    s.nomes = campo.map((p) => { const nome = natural.get(p).nome; return nome && !usados.includes(nome) ? nome : livres.pop(); });
    s.partida++;
    const cfg = configDaPartida();
    s.rede.mandar("h" + JSON.stringify(cfg));
    entrarEmCampo(cfg);
  }
  function configDaPartida() {
    const s = online;
    return { t: "partida", id: s.partida, tamanho: s.tamanho, campo: s.piso.id, nomes: s.nomes, gente: s.gente.filter((h) => h.p).map((h) => [h.n, s.campo.indexOf(h.p), h.visual, s.campo.indexOf(h.corpo)]) };
  }
  // chegou, ou voltou, com a bola rolando: assume um jogador do computador, de preferência o que era dele
  function entrarNoMeio(h) {
    const s = online;
    if (!h.p) {
      const semDono = linha.filter((p) => !humano(p)), novos = semDono.filter((p) => p === s.vago || !s.gente.some((o) => o.corpo === p)); // o boneco de outra pessoa, que ela largou num passe, só em último caso
      const livres = novos.length ? novos : semDono, conta = (time) => s.gente.filter((o) => o.p && o.p.time === time).length;
      h.p = livres.includes(s.vago) ? s.vago : livres.sort((a, b) => conta(a.time) - conta(b.time))[0] || null;
      h.corpo = h.p === s.vago && s.vagoCorpo || h.p;
      if (h.p) h.lado = h.p.time;
    }
    const cfg = configDaPartida();
    s.rede.mandar("h" + JSON.stringify(cfg));
    vestirSala(cfg);
  }
  function entrarEmCampo(cfg) {
    const s = online;
    s.meu = s.meu || { eu, convidado, porTime };
    s.piso = CAMPOS.find((c) => c.id === cfg.campo) || CAMPOS[0];
    convidado = null; porTime = cfg.tamanho; s.jogando = true; s.partida = cfg.id;
    s.fotos = []; s.eventos = []; s.evento = 0; s.folga = s.posta = undefined; s.eu = null; s.vago = null; s.chegou = performance.now();
    s.campo = [...ordemDaSala(porTime), gAzul, gVermelho];
    donosDaVez(cfg.gente);
    comecar();
    vestirSala(cfg);
  }
  function donosDaVez(gente) {
    const s = online;
    if (!s.dono) for (const h of s.gente) h.p = null;
    for (const [n, i] of gente) { const h = s.gente.find((o) => o.n === n); if (h && linhaDaSala(i)) h.p = s.campo[i]; }
    const h = s.gente.find((o) => o.n === s.n);
    s.assiste = !(h && h.p);
    eu = s.assiste ? s.campo[0] : h.p;
  }
  const linhaDaSala = (i) => Number.isInteger(i) && i >= 0 && i < online.campo.length - 2;
  function vestirSala(cfg) {
    const s = online;
    s.campo.slice(0, -2).forEach((p, i) => Object.assign(p, natural.get(p), { apelido: cfg.nomes[i] === natural.get(p).nome ? natural.get(p).apelido : undefined, nome: cfg.nomes[i] }));
    for (const [, i, visual, corpo = i] of cfg.gente) {
      const p = s.campo[corpo];
      Object.assign(p, comoFica(visual, p));
      p.rig = p.figura ? montarRig(p.figura, RIG.atacante) : null;
    }
    $("partida").classList.toggle("sozinho", !companheiros(eu).length);
  }
  function acabarPartidaDaSala() {
    const s = online;
    if (!s.jogando) return;
    if (s.dono) s.rede.mandar("h" + JSON.stringify({ t: "fim", id: s.partida, gols: [estado.gols.azul, estado.gols.vermelho] }));
    s.jogando = false;
    for (const [p, o] of natural) Object.assign(p, o);
    for (const h of s.gente) h.p = null;
    ({ eu, convidado, porTime } = s.meu); s.meu = null;
    vestirConvidado.feito = null;
    linha = elenco.slice(0, 4); todos = elenco; saindo = []; raio.dono = null; arma.p = null; mira.ativa = false;
    if (s.dono) contarSala();
  }

  // ---- aparelho de quem criou ----
  // os comandos do amigo, no mesmo formato de Controles; o que se aperta uma vez vem como contagem, para nada se perder nem repetir
  function comandosDeLonge() {
    const nada = () => ({ x: 0, y: 0 });
    let e = nada(), corre = false, carrega = false, em = 0, vistas = null, chute = null, m = [0, 0];
    const pronto = [false, false, false], pegar = (i) => () => { const v = pronto[i]; pronto[i] = false; return v; };
    return {
      remoto: true,
      ouvir(l) {
        const [x, y, marcas, ativa, miraY, forca, ...contas] = Array.from({ length: 12 }, (_, i) => numero(l[i]));
        const d = Math.max(1, Math.hypot(x, y) / 100);
        e = { x: x / 100 / d, y: y / 100 / d }; corre = !!(marcas & 1); carrega = !!(marcas & 2); m = [ativa, miraY]; em = performance.now();
        if (vistas) contas.forEach((c, i) => { if (c > vistas[i]) { if (i === 4) pronto[0] = "alto"; else if (i === 5) pronto[1] = "finta"; else if (i) pronto[i - 1] = true; else chute = limitar(forca / 100, 0.15, 1.2); } });
        vistas = contas;
      },
      eixo: () => performance.now() - em < 1500 ? e : nada(), // parou de mandar: solta o direcional
      correndo: () => corre, carregando: () => carrega, carga: () => 0,
      pegarChute() { const f = chute; chute = null; return f; },
      pegarPasse: pegar(0), pegarDrible: pegar(1), pegarChapeu: pegar(2), pegarAperto: () => false,
      mira: (p) => ({ ativa: !!m[0] && bola.dono === p, y: limitar(m[1], GOL.y1 - 50, GOL.y2 + 50) }),
    };
  }
  function vezDe(h, dt) {
    const antes = [eu, mira];
    eu = h.p; mira = h.mira; Cmd = h.cmd;
    try { jogador(dt); } finally { [eu, mira] = antes; Cmd = Controles; }
  }
  // som, faísca e festa que os amigos também precisam ver
  const SO_MEUS = ["toque", "carga", "carga-fim"];
  function anotar(...o) {
    const s = online;
    if (!s || !s.dono || !s.jogando || s.calado) return;
    s.eventos.push([++s.evento, performance.now(), ...o.map((v) => typeof v === "number" ? Math.round(v) : v)]);
  }
  const tocarSom = Som.tocar;
  Som.tocar = (nome) => { if (!SO_MEUS.includes(nome)) anotar("s", nome); tocarSom.call(Som, nome); };

  const EXTRAS = ["chuteT", "golpe", "rasteira", "chao", "voo", "susto", "mergulho", "salva", "turbo", "brilho", "dribla"], VOA = ["giro", "x", "alto"];
  const BITS = ["caido", "levado", "queima", "bici", "comPes"], TELAS = ["jogo", "gol", "falta", "legenda", "replay"], FORA = [null, "esq", "dir"];
  function fotografar() {
    const s = online, r = Math.round, qual = (p) => p ? s.campo.indexOf(p) : -1, agora = performance.now();
    s.eventos = s.eventos.filter((o) => agora - o[1] < 1200);
    const gente = s.campo.map((p) => {
      const onde = todos.includes(p) ? 0 : saindo.includes(p) ? 1 : 2;
      if (onde === 2) return 0;
      const l = [r(p.x), r(p.y), r(p.vx), r(p.vy), (p.dir > 0 ? 1 : 0) | onde << 1 | BITS.reduce((b, k, i) => b | (p[k] ? 4 << i : 0), 0)];
      EXTRAS.forEach((k, i) => { if (p[k] > 0) l.push(i, r(p[k] * 100)); });
      if (p.salva > 0 && p.voa) VOA.forEach((k, i) => l.push(20 + i, r(p.voa[k] * 100)));
      return l;
    });
    const f = estado.falta;
    return {
      i: s.partida, t: r(agora), g: gente,
      b: [r(bola.x), r(bola.y), r(bola.z), r(bola.vx), r(bola.vy), r(bola.giro * 100), qual(bola.dono), bola.super ? 1 + LADOS.indexOf(bola.super) : 0, bola.bike ? 1 : 0, Math.max(0, FORA.indexOf(bola.noGol)), Math.max(0, FORA.indexOf(bola.fora)), qual(bola.reposicao)],
      e: [Math.max(0, TELAS.indexOf(estado.tela)), r(estado.tempo * 10), estado.gols.azul, estado.gols.vermelho, r(estado.pausa * 100), f ? qual(f.quem) : -1, f ? qual(f.vitima) : -1, r(show.treme * 100), r(Math.max(0, show.lento) * 100)],
      r: [raio.tipo === "raio" ? 0 : 1, raio.ativo ? 1 : 0, r(raio.x), r(raio.y), qual(raio.dono)],
      a: [qual(arma.p), r(arma.t * 1000)], o: [onda.ativa ? 1 : 0, r(onda.x), onda.dir],
      q: pocas.map((q) => [r(q.x), r(q.y), r(q.t * 100), r(q.forma * 100)]),
      j: [r(juiz.x), r(juiz.y), r(juiz.vx), r(juiz.vy), juiz.dir, juiz.cartao ? 1 : 0],
      // de quem é cada jogador, o fôlego dele e se está livre para andar
      h: s.gente.filter((h) => h.p).map(({ n, p }) => [n, qual(p), r((p.folego ?? 1) * 100), p.esgotado ? 1 : 0, r((p.cansa || 0) * 100),
        estado.tela === "jogo" && !arma.p && !(chapeu && chapeu.quem === p) && !(p.susto > 0 || p.rasteira > 0 || p.chao > 0 || p.dribla > 0 || (p.bici && p.golpe > 0)) && !devolveEspaco(p) ? 1 : 0]),
      s: s.eventos.map(([id, , ...o]) => [id, ...o]),
    };
  }
  function mandarRetrato(ts) {
    const s = online;
    if (!s.dono || !s.jogando || ts - (s.mandou || 0) < RETRATO - 4) return;
    s.mandou = ts;
    if (s.gente.length > 1) s.rede.mandar("e" + JSON.stringify(fotografar()), true);
  }

  // ---- aparelho do amigo ----
  function genteDaPartida(v) { return lista(v).slice(0, 4).filter(Array.isArray).map(([n, i, visual, corpo = i]) => [numero(n), i, visualSeguro(visual), corpo]); }
  function doDono(texto) {
    const s = online;
    let m; try { m = JSON.parse(texto.slice(1)); } catch (e) { return; }
    if (!m || typeof m !== "object") return;
    if (texto[0] === "e") {
      if (!s.jogando || m.i !== s.partida || !Array.isArray(m.g) || m.g.length !== s.campo.length) return;
      const agora = performance.now(), folga = agora - numero(m.t);
      s.folga = s.folga === undefined ? folga : Math.min(folga, s.folga + 0.4); // a menor demora vista, relaxando devagar
      s.chegou = agora;
      if (!s.fotos.length || m.t > s.fotos[s.fotos.length - 1].t) s.fotos.push(m);
      if (s.fotos.length > 50) s.fotos.splice(0, 25);
      return;
    }
    if (m.t === "sala" && TAMANHOS.includes(m.tamanho)) {
      const antes = s.gente;
      s.tamanho = m.tamanho;
      s.gente = lista(m.gente).slice(0, 4).map((h) => ({ n: numero(h && h.n), lado: h && h.lado === "vermelho" ? "vermelho" : "azul", visual: visualSeguro(h && h.visual), p: null }));
      for (const h of s.gente) h.p = (antes.find((o) => o.n === h.n) || h).p;
      if (passoMenu === "sala" && !s.jogando && estado.tela === "inicio") mostrarSala();
    } else if (m.t === "partida" && TAMANHOS.includes(m.tamanho) && Number.isInteger(m.id)) {
      const total = ordemDaSala(m.tamanho).length;
      const cfg = { id: m.id, tamanho: m.tamanho, campo: m.campo, nomes: Array.from({ length: total }, (_, i) => limparNome(lista(m.nomes)[i] || "", 16)), gente: genteDaPartida(m.gente).filter(([, ...l]) => [l[0], l[2]].every((i) => Number.isInteger(i) && i >= 0 && i < total)) };
      if (s.jogando && s.partida === cfg.id) { donosDaVez(cfg.gente); vestirSala(cfg); return; }
      if (s.jogando) acabarPartidaDaSala();
      estado.tela = "inicio";
      entrarEmCampo(cfg);
    } else if (m.t === "fim" && s.jogando && m.id === s.partida) {
      [estado.gols.azul, estado.gols.vermelho] = lista(m.gols).concat(0, 0).map(numero);
      terminar();
    }
  }
  function acompanharPartida(dt) {
    const s = online, f = s.fotos, agora = performance.now();
    estado.t += dt; estado.lida += dt;
    mandarComando(agora);
    if (agora - s.chegou > 3000 && !(s.semSinal > agora)) { s.semSinal = agora + 6000; avisarSala("Sem conexão"); }
    const hora = agora - (s.folga || 0) - ATRASO;
    while (f.length > 1 && f[1].t <= hora) { f.shift(); aplicar(f[0]); }
    if (f.length && s.posta === undefined) aplicar(f[0]);
    if (f.length) posicoes(f[0], f[1], hora, dt);
    for (const p of [...todos, ...saindo, juiz]) animarMembros(p, arma.p && p !== arma.p ? dt * 0.06 : dt);
    for (const c of confete) { c.vy += 700 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.99; c.r += c.vr * dt; c.vida -= dt; }
    confete = confete.filter((c) => c.vida > 0);
    atualizarLuzia(dt); atualizarCamera(dt); atualizarSuper(dt);
    if (estado.tela === "replay") andarReplay(dt);
    gravar(dt);
  }
  // o que não se mistura entre dois retratos: quem tem a bola, placar, cena, cartão
  function aplicar(m) {
    const s = online, quem = (i) => s.campo[i] || null, n = (v, i) => numero(lista(v)[i]);
    s.posta = m.t;
    todos = []; saindo = [];
    s.campo.forEach((p, i) => {
      const l = m.g[i];
      if (!Array.isArray(l)) return;
      const b = n(l, 4);
      (b >> 1 & 1 ? saindo : todos).push(p);
      p.dir = b & 1 ? 1 : -1; p.vx = n(l, 2); p.vy = n(l, 3);
      BITS.forEach((k, j) => { p[k] = !!(b & 4 << j); });
      for (const k of EXTRAS) p[k] = 0;
      const voa = { aperta: 0, b: 1, giro: 1.5, x: 0, alto: 0 };
      for (let j = 5; j + 1 < l.length && j < 45; j += 2) { const v = numero(l[j + 1]) / 100; if (EXTRAS[l[j]]) p[EXTRAS[l[j]]] = v; else if (VOA[l[j] - 20]) voa[VOA[l[j] - 20]] = v; }
      p.voa = voa;
    });
    linha = todos.filter((p) => p.papel === "atacante");
    const lado = (i) => FORA[n(m.b, i)] || null;
    Object.assign(bola, { vx: n(m.b, 3), vy: n(m.b, 4), dono: quem(n(m.b, 6)), super: LADOS[n(m.b, 7) - 1] || false, bike: !!n(m.b, 8), noGol: lado(9), fora: lado(10), reposicao: quem(n(m.b, 11)) });
    const cena = TELAS[n(m.e, 0)] || "jogo";
    if (estado.tela === "legenda" && cena !== "legenda") rolar();
    if (cena === "replay" && estado.tela !== "replay") comecarReplay();
    estado.tela = cena; estado.tempo = n(m.e, 1) / 10; estado.pausa = n(m.e, 4) / 100;
    estado.gols.azul = n(m.e, 2); estado.gols.vermelho = n(m.e, 3);
    $("gols-azul").textContent = estado.gols.azul; $("gols-vermelho").textContent = estado.gols.vermelho;
    estado.falta = estado.tela === "falta" && quem(n(m.e, 5)) && quem(n(m.e, 6)) ? { quem: quem(n(m.e, 5)), vitima: quem(n(m.e, 6)) } : null;
    if (!CALMO) { show.treme = Math.max(show.treme, limitar(n(m.e, 7) / 100, 0, 1)); show.lento = limitar(n(m.e, 8) / 100, 0, 0.5); }
    Object.assign(raio, { tipo: n(m.r, 0) ? "bicicleta" : "raio", ativo: !!n(m.r, 1), x: n(m.r, 2), y: n(m.r, 3), dono: quem(n(m.r, 4)) });
    arma.p = quem(n(m.a, 0)); arma.t = n(m.a, 1) / 1000;
    onda.ativa = !!n(m.o, 0); onda.dir = n(m.o, 2) < 0 ? -1 : 1;
    pocas = lista(m.q).slice(0, 20).map((q) => ({ x: n(q, 0), y: n(q, 1), t: n(q, 2) / 100, forma: n(q, 3) / 100, distraidos: [] }));
    Object.assign(juiz, { em: true, vx: n(m.j, 2), vy: n(m.j, 3), dir: n(m.j, 4) < 0 ? -1 : 1, cartao: !!n(m.j, 5) });
    s.livre = false; s.assiste = true;
    for (const l of lista(m.h).slice(0, 4)) {
      const h = s.gente.find((o) => o.n === n(l, 0)), p = linhaDaSala(n(l, 1)) ? s.campo[n(l, 1)] : null;
      if (h) h.p = p;
      if (n(l, 0) !== s.n || !p) continue;
      if (eu !== p) { eu = p; s.eu = null; }
      eu.folego = n(l, 2) / 100; eu.esgotado = !!n(l, 3); eu.cansa = n(l, 4) / 100; s.livre = !!n(l, 5); s.assiste = false;
    }
    for (const o of lista(m.s).slice(0, 60)) {
      if (!Array.isArray(o) || !(numero(o[0]) > s.evento)) continue;
      s.evento = o[0];
      const [, tipo, a, b, c, d, e] = o, cores = coresDoEfeito();
      if (tipo === "s" && /^[a-z-]{1,20}$/.test(a)) Som.tocar(a);
      if (tipo === "e") estouro(numero(a), numero(b), limitar(numero(c), 0, 40), limitar(numero(d), 0, 900), cores[e]);
      if (tipo === "r") respingo(numero(a), numero(b), cores[c], limitar(numero(d), 0, 40));
      if (tipo === "g" && LADOS.includes(a)) soltarFesta(a, !!b);
    }
  }
  function posicoes(a, b, hora, dt) {
    const s = online, k = b ? limitar((hora - a.t) / Math.max(1, b.t - a.t), 0, 1) : 0;
    const entreDois = (l, m, i, salto = 200) => { const de = numero(lista(l)[i]), ate = m ? numero(m[i]) : de; return Math.abs(ate - de) > salto ? de : de + (ate - de) * k; };
    s.campo.forEach((p, i) => { const m = b && b.g && Array.isArray(b.g[i]) ? b.g[i] : null; if (Array.isArray(a.g[i])) { p.x = entreDois(a.g[i], m, 0); p.y = entreDois(a.g[i], m, 1); } });
    const mb = b && Array.isArray(b.b) ? b.b : null;
    bola.x = entreDois(a.b, mb, 0); bola.y = entreDois(a.b, mb, 1); bola.z = entreDois(a.b, mb, 2); bola.giro = entreDois(a.b, mb, 5, 400) / 100;
    juiz.x = entreDois(a.j, b && b.j, 0); juiz.y = entreDois(a.j, b && b.j, 1);
    onda.x = entreDois(a.o, b && b.o, 1);
    if (arma.p) arma.t += dt;
    for (const q of pocas) q.t += dt;
    if (s.assiste) { mira.ativa = false; return; }
    // o meu boneco responde ao dedo na hora, e escorrega para onde a partida diz que ele está
    const la = { x: eu.x, y: eu.y, vx: eu.vx, vy: eu.vy }, e = Controles.eixo();
    if (!s.livre || !s.eu || Math.hypot(la.x - s.eu.x, la.y - s.eu.y) > 230) {
      const q = s.eu && !s.livre && Math.hypot(la.x - s.eu.x, la.y - s.eu.y) <= 230 ? 1 - Math.exp(-12 * dt) : 1;
      if (s.eu) { eu.x = s.eu.x + (la.x - s.eu.x) * q; eu.y = s.eu.y + (la.y - s.eu.y) * q; }
      mira.ativa = false;
    } else {
      const folego = [eu.folego, eu.esgotado, eu.dir];
      Object.assign(eu, s.eu);
      mover(eu, e.x, mira.ativa && Controles.carregando() ? e.y * 0.2 : e.y, correr(e, dt), dt);
      [eu.folego, eu.esgotado] = folego;
      const dx = la.x - eu.x, dy = la.y - eu.y, d = Math.hypot(dx, dy), solta = Math.hypot(e.x, e.y) < 0.1 ? 1 : 12 + Math.hypot(eu.vx, eu.vy) * 0.28; // andando, uma folga do tamanho da demora
      if (d > solta) { const q = (d - solta) / d * (1 - Math.exp(-9 * dt)); eu.x += dx * q; eu.y += dy * q; }
      atualizarMira(e, eu.time === "azul" ? 1 : -1, dt);
    }
    s.eu = { x: eu.x, y: eu.y, vx: eu.vx, vy: eu.vy };
    if (bola.dono === eu && !arma.p) { bola.x += eu.x - la.x; bola.y += eu.y - la.y; }
  }
  function mandarComando(agora) {
    const s = online, c = s.contas, f = Controles.pegarChute(), antes = c.join();
    if (f !== null) { c[0]++; s.forca = Math.round(f * 100); s.miraDoChute = [mira.ativa ? 1 : 0, Math.round(mira.y)]; }
    ["pegarPasse", "pegarDrible", "pegarChapeu"].forEach((k, i) => { const v = Controles[k](); if (v) c[v === "alto" ? 4 : v === "finta" ? 5 : i + 1]++; });
    Controles.pegarAperto();
    if (c.join() === antes && agora - (s.mandou || 0) < COMANDO) return;
    s.mandou = agora;
    const e = Controles.eixo(), m = f !== null ? s.miraDoChute : [mira.ativa ? 1 : 0, Math.round(mira.y)];
    s.rede.mandar("c" + JSON.stringify([Math.round(e.x * 100), Math.round(e.y * 100), (Controles.correndo() ? 1 : 0) | (Controles.carregando() ? 2 : 0), ...m, s.forca || 0, ...c]), true);
  }

  // ---- telas da sala ----
  const limparCodigo = (v) => String(v).toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 5);
  $("sala-criar").addEventListener("click", () => { Som.ligar(); Som.tocar("toque"); abrirSala({ t: "criar" }); });
  $("sala-digitar").addEventListener("input", (e) => { e.target.value = limparCodigo(e.target.value); });
  function entrarPeloCodigo() { const codigo = limparCodigo($("sala-digitar").value); $("sala-digitar").blur(); if (codigo.length === 5) { Som.ligar(); Som.tocar("toque"); abrirSala({ t: "entrar", codigo }); } }
  $("sala-entrar").addEventListener("click", entrarPeloCodigo);
  $("sala-digitar").addEventListener("keydown", (e) => { if (e.key === "Enter") entrarPeloCodigo(); });
  $("sala-compartilhar").addEventListener("click", async () => {
    Som.tocar("toque");
    const url = `${location.origin}${location.pathname}?sala=${online.codigo}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "Futebol", url }); return; }
      await navigator.clipboard.writeText(url);
      avisarSala("Copiado");
    } catch (e) { /* desistiu de compartilhar */ }
  });
  for (const lado of LADOS) $("sala-" + lado).addEventListener("click", () => { const h = online && online.gente.find((o) => o.n === online.n); if (h && h.lado !== lado) { Som.tocar("toque"); trocarLado(lado); } });
  $("sala-tamanho").addEventListener("click", () => { Som.tocar("toque"); const l = TAMANHOS.filter(cabe); online.tamanho = l[(l.indexOf(online.tamanho) + 1) % l.length]; contarSala(); });
  $("sala-jogar").addEventListener("click", () => { Som.ligar(); jogarSala(); });
  function salaDoLink() {
    const codigo = limparCodigo(new URLSearchParams(location.search).get("sala") || "");
    if (codigo.length !== 5 || !window.Sala || !Sala.pode()) return;
    modoTime = naCopa = false; irPara("amigos"); $("sala-digitar").value = codigo;
    abrirSala({ t: "entrar", codigo });
  }

  // ---------- telas ----------
  function mostrar(id) {
    for (const t of document.querySelectorAll(".tela")) t.classList.toggle("ativa", t.id === id);
  }

  function comecar() {
    Som.ligar();
    Som.tocar("toque");
    estado.gols.azul = estado.gols.vermelho = 0;
    estado.tempo = naCopa || modoBolinha ? DURACAO_COPA : DURACAO;
    $("gols-azul").textContent = "0";
    $("gols-vermelho").textContent = "0";
    confete = [];
    zerarFlash();
    zerarSuper();
    zerarPerigos();
    zerarReplay();
    piso = online ? online.piso : naCopa ? campoDaCopa() : modoBolinha ? CAMPOS.find((c) => c.id === faseDaVez.campo) : campoEscolhido;
    zerarPato();
    if (euEscolhido) { eu = euEscolhido; euEscolhido = null; }
    uniformeCarta = null;
    vestir();
    medirCampo(eu.papel === "atacante" && MAIORES[porTime] && !modoTime ? porTime : 0);
    gorda = bolaGigante() ? GIGANTE.gorda : 0; medirGol();
    escalar();
    batizarReforcos();
    recolherBichos(); if (modoBolinha) soltarBichos();
    prepararGente();
    zerarGente();
    $("partida").classList.toggle("sozinho", linha.length === 2);
    $("partida").classList.toggle("no-gol", eu.papel === "goleiro");
    posicionar(null);
    camera.x = limitar(CENTRO.x - VISTA / 2, 0, L - VISTA + folga); camera.y = limitar(CENTRO.y - A * 0.55, 0, ALT - A);
    Controles.zerar();
    mostrar("partida");
    estado.tela = "legenda"; estado.lida = 0;
    if (online) for (const h of online.gente) h.pronto = false;
    $("legenda").hidden = !LEGENDA.mostra;
    Som.torcida(true);
    Som.musica(true, 0.32);
    if (!LEGENDA.mostra) rolar();
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement && matchMedia("(pointer: coarse)").matches) {
        el.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock("landscape").catch(() => {})).catch(() => {});
      }
    } catch (e) { /* tela cheia é opcional */ }
  }

  // legenda dos comandos: a partida só começa quando a pessoa toca. Na sala, quando todos tocaram ou acabou o tempo, para ninguém
  // prender os outros. "?legenda=0" tira, para vídeo; nos testes ela só aparece com "?legenda=1"
  const LEGENDA = { sala: 7, trava: 0.35, mostra: (new URLSearchParams(location.search).get("legenda") || (location.hash === "#teste" ? "0" : "1")) !== "0" };
  function rolar() { // a bola rola
    $("legenda").hidden = true;
    largar(); // o que foi apertado durante a legenda não vira jogada
    estado.tela = "jogo";
    if (!visitante()) Som.tocar("apito");
    window.Partidas?.comecar(online ? (online.dono ? "amigos" : "amigo") : modoBolinha ? "bolinha" : naCopa ? (copa.id === "maluca" ? "maluca" : "copa") : modoTime ? "time" : eu.papel === "goleiro" ? "goleiro" : linha.length === 2 ? "1x1" : linha.length === 4 ? "2x2" : `${linha.length / 2}x${linha.length / 2}`);
  }
  function fecharLegenda() {
    if (estado.tela !== "legenda" || $("legenda").hidden || estado.lida < LEGENDA.trava) return; // toque duplo na carta não pula a legenda
    Som.tocar("toque");
    if (!online) { rolar(); return; }
    $("legenda").hidden = true; // fecha só a minha: a partida espera os outros
    if (online.dono) { const h = online.gente.find((o) => o.n === 0); if (h) h.pronto = true; }
    else online.rede.mandar("m" + JSON.stringify({ t: "pronto" }));
  }
  $("legenda").addEventListener("pointerdown", (e) => e.stopPropagation()); // não vira direcional
  $("legenda").addEventListener("click", fecharLegenda);

  function terminar() {
    estado.tela = "fim";
    $("legenda").hidden = true;
    if (euEscolhido) { eu = euEscolhido; euEscolhido = null; } // na próxima ele volta
    Controles.zerar();
    Som.tocar("apito-fim");
    Som.torcida(false);
    Som.musica(false);
    $("fim-azul").textContent = estado.gols.azul;
    $("fim-vermelho").textContent = estado.gols.vermelho;
    bola.dono = null;
    window.Partidas?.terminar(estado.gols[eu.time], estado.gols[eu.time === "azul" ? "vermelho" : "azul"]);
    const aviso = naCopa ? registrarJogo(estado.gols[eu.time], estado.gols[eu.time === "azul" ? "vermelho" : "azul"]) : "";
    $("fim-copa").textContent = aviso; $("fim-copa").hidden = !aviso;
    if (modoBolinha && estado.gols.azul > estado.gols.vermelho) vencerFase();
    $("de-novo").textContent = naCopa || online || (modoBolinha && bolinhaNova) ? "Continuar" : "Jogar de novo";
    if (online) acabarPartidaDaSala();
    mostrar("fim");
  }

  const retrato = matchMedia("(orientation: portrait) and (pointer: coarse)");
  function pausadoRetrato() { return retrato.matches; }
  retrato.addEventListener("change", () => { if (retrato.matches) Controles.zerar(); });

  // botão de tela cheia (some onde o navegador não deixa, como no iPhone)
  const botaoTela = $("tela-cheia");
  const podeTelaCheia = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (!podeTelaCheia) botaoTela.hidden = true;
  botaoTela.addEventListener("click", () => {
    const el = document.documentElement;
    const aberto = document.fullscreenElement || document.webkitFullscreenElement;
    try {
      if (aberto) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else {
        const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
        if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock("landscape").catch(() => {})).catch(() => {});
      }
    } catch (e) { /* tela cheia é opcional */ }
  });
  const marcarTela = () => botaoTela.classList.toggle("aberta", !!(document.fullscreenElement || document.webkitFullscreenElement));
  document.addEventListener("fullscreenchange", marcarTela);
  document.addEventListener("webkitfullscreenchange", marcarTela);

  // visão de lado ou de cima: a escolha fica guardada no aparelho
  const botaoVisao = $("visao");
  function marcarVisao() { botaoVisao.classList.toggle("cima", visaoCima); botaoVisao.setAttribute("aria-pressed", String(visaoCima)); }
  function trocarVisao() {
    visaoCima = !visaoCima;
    try { localStorage.setItem(MEMORIA_VISAO, visaoCima ? "cima" : "lado"); } catch (e) { /* vale só até fechar */ }
    marcarVisao(); Som.tocar("toque");
  }
  if (!podeTelaCheia) botaoVisao.classList.add("canto");
  botaoVisao.addEventListener("click", () => { trocarVisao(); botaoVisao.blur(); }); // sem o foco, o espaço continua sendo o chute
  document.addEventListener("keydown", (e) => { if ((e.key === "v" || e.key === "V") && !e.repeat && !["inicio", "fim"].includes(estado.tela)) trocarVisao(); });
  marcarVisao();
  const abrirModos = () => { Som.ligar(); Som.tocar("toque"); irPara("modo"); };
  $("jogar").addEventListener("click", abrirModos);
  $("de-novo").addEventListener("click", () => { if (online) { Som.tocar("toque"); irPara("sala"); } else if (naCopa || modoBolinha) { Som.tocar("toque"); irPara(naCopa ? "copa" : "fases"); } else abrirModos(); });
  $("voltar").addEventListener("click", voltar);
  $("final-continuar").addEventListener("click", () => { Som.tocar("toque"); irPara(depoisDoFinal); });
  document.addEventListener("keydown", (e) => {
    if (estado.tela === "legenda" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) fecharLegenda(); return; }
    if (replayNaTela() && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) pularReplay(); return; }
    if (estado.tela !== "inicio" && estado.tela !== "fim") return;
    if (e.target.tagName === "INPUT") return;
    const naGrade = estado.tela === "inicio" && (passoMenu === "time" || passoMenu === "rival"), naEstante = estado.tela === "inicio" && passoMenu === "copas";
    const colunas = naGrade ? getComputedStyle($("times")).gridTemplateColumns.split(" ").length : 0;
    // na estante cada coluna é uma pilha de três: para o lado anda três, para baixo anda uma
    const [lado, baixo] = naEstante ? [3, 1] : [1, passoMenu === "tamanho" ? 3 : colunas];
    const seta = { ArrowRight: lado, ArrowLeft: -lado, ArrowDown: baixo, ArrowUp: -baixo }[e.key] || 0;
    const confirma = e.key === "Enter" || e.key === " ";
    if (confirma && document.activeElement && document.activeElement.closest("#voltar, #tela-cheia, #copa-botoes, #ajustes, #personalizar, #boneco, #amigos, #sala")) return; // o botão focado responde
    if (e.key === "Escape") { voltar(); return; }
    if (!seta && !confirma) return;
    e.preventDefault();
    if (e.repeat) return;
    if (["amigos", "sala", "grupos", "chave"].includes(passoMenu)) return;
    if (estado.tela === "fim" || ["titulo", "copa", "final", "boneco"].includes(passoMenu)) { if (confirma) $(estado.tela === "fim" ? "de-novo" : { titulo: "jogar", copa: "copa-jogar", final: "final-continuar", boneco: "boneco-jogar" }[passoMenu]).click(); return; }
    const opcoes = passoMenu === "copas" ? cartasCopa.filter((k) => !k.b.disabled) : passoMenu === "modo" ? modos : passoMenu === "fases" ? cartasFase.filter((k) => !k.b.disabled) : passoMenu === "bolinhas" ? cartasBolinha.filter((k) => !k.b.hidden) : passoMenu === "campos" ? cartasCampo : passoMenu === "estilos" ? cartasEstilo : passoMenu === "tamanho" ? tamanhos : naGrade ? cartasTime.filter((k) => !k.b.disabled && !k.b.hidden) : cartas.filter((k) => !k.b.hidden);
    const i = opcoes.findIndex((k) => k.b.classList.contains("escolhida"));
    if (seta) {
      const k = opcoes[(i + seta + opcoes.length) % opcoes.length];
      if (naGrade) { marcarTime(k.u); k.b.focus(); }
      else if (naEstante) { marcarCopa(k.u); k.b.focus(); }
      else if (passoMenu === "campos") escolherCampo(k.campo);
      else if (passoMenu === "estilos") escolherEstilo(k.estilo);
      else if (passoMenu === "fases") marcarFase(k.fase);
      else if (passoMenu === "bolinhas") marcarBolinha(k.elemento);
      else if (passoMenu === "modo") { modoBolinha = k.papel === "bolinha"; if (modoBolinha) { entrarNoBolinha(); return; } if (k.papel === "amigos") { modoTime = naCopa = false; escolherModo("atacante"); for (const m of modos) { m.b.classList.toggle("escolhida", m === k); m.b.setAttribute("aria-pressed", String(m === k)); } return; } naCopa = k.papel === "copa"; modoTime = naCopa || k.papel === "time"; if (modoTime) escolher(eu, convidado); else escolherModo(k.papel); } else if (passoMenu === "tamanho") escolherTamanho(k.n); else { escolher(k.p, k.convidado); k.b.scrollIntoView({ inline: "nearest", block: "nearest" }); }
      return;
    }
    // Tab leva o foco para outra carta: vale a que está em foco
    (opcoes.find((k) => k.b === document.activeElement) || opcoes[i]).b.click();
  });

  // gancho para o teste automático (só com #teste na URL)
  if (location.hash === "#teste") window.__teste = { REPLAY, replay, pularReplay, replayNaTela, get fita() { return fita; }, gravar, GIGANTE, get gorda() { return gorda; }, set gorda(n) { gorda = n; medirGol(); }, SEGURA, avanco, get mundo() { return { L, ALT, A, grande, MEIO_GOL, CENTRO }; }, medirCampo, moverTeste: mover, get online() { return online; }, abrirSala, jogarSala, retrato: fotografar, humano, roupas, meusBonecos, abrirBoneco, bonecoSeguro, get convidado() { return convidado; }, RITMO, BICI, FOLEGO, get confete() { return confete; }, CURVA, CAVADINHA, cavar, FINTA, fingir, darCurva, aberturaDaCurva, get estilo() { return estilo; }, escolherEstilo, foraDaArea, reforcos, SAIDA, companheiros, paraQuem, passar, lancar, LANCE, LEGENDA, APERTO, DURO, aperto, DEFESA, RASTEIRA, INVASAO, invasao, juiz, cao, darRasteira, superDefesa, invadir, trocarVisao, elenco, get eu() { return eu; }, get saindo() { return saindo; }, get cima() { return cima(); }, superDe: superChute, armarSuper, arma, BOMBA, lente, estado, bola, azul, joao, vermelho, tharcisio, gAzul, gVermelho, todos, CAMPO, atualizar, desenhar, luzia, chutar, comecar, escolher, escolherTamanho, get linha() { return linha; }, SUPER, raio, superChute, show, ritmo, get rastro() { return rastro; }, camera, get VISTA() { return VISTA; }, VAO, mira, PRESSAO, PULO, MARCA, SOZINHO, DRIBLE, FALTA, get NATAL() { return natal; }, CAMPOS, get piso() { return piso; }, escolherCampo, LAVA, ONDA, onda, get pocas() { return pocas; }, abrirPoca, queimar, marcarFalta, marcarGol, FLASH, flash, TIMES, uniformes, parecidos, uniformeDoRival, receberTorcida, get times() { return { modoTime, meuTime, rival, eu }; }, set times(v) { [meuTime, rival] = v; }, COPAS, DO_MODO_TIME, tabela, registrarJogo, terminar, novaCopa, irPara, get copa() { return copa; }, set copa(v) { copa = v; }, get trofeus() { return trofeus; }, FINAIS, get gols() { return gols; }, get vistos() { return vistos; } };

  if (window.__teste) Object.defineProperties(window.__teste, Object.getOwnPropertyDescriptors({ FASES, pato, chamarPato, entrarNoBolinha, marcarFase, vencerFase, irPara, corpoDe, get modoBolinha() { return modoBolinha; }, get bolasGanhas() { return bolasGanhas; }, set bolasGanhas(l) { bolasGanhas = l; }, set elemento(e) { elementoDoBolinha = e; }, set novaBolinha(v) { bolinhaNova = v; } }));

  escolher(azul);
  lerCopa();
  if (location.protocol.startsWith("http")) fetch("../api/jogadores").then((r) => (r.ok ? r.json() : [])).then(receberTorcida).catch(() => {});
  // tela de "fora do ar" guardada no aparelho (landing/fora.js)
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("../fora.js").catch(() => {});
  escolherTamanho(2);
  posicionar(null);
  Controles.iniciar();
  salaDoLink();
  redimensionar();
  requestAnimationFrame(quadro);
})();
