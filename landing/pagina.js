/* Futebol: carrossel, personagens e pedidos. As falas são as dos vídeos; as fotos de "antes" são das versões antigas do jogo. */
(() => {
  const PEDIDOS = [ // fala, foto de antes, foto de depois; 'narrado' quando a frase é do Guilherme, não do Miguel
    ['Pai, põe cabelo nos bonecos.', 'cabelo-antes', 'cabelo-depois'],
    ['Ele queria mais jogadores.', 'jogadores-antes', 'campo-antes', 'narrado'],
    ['Tá muito caótico.', 'campo-antes', 'campo-depois'],
    ['Legal, mas...', 'goleiro-antes', 'modo-goleiro'],
    ['Pai, Natal tá chegando.', 'campo-depois', 'natal-depois'],
    ['E coloca falta no jogo.', 'campo-depois', 'falta-depois'],
  ];
  const TURMA = [ // nome, folha de quadros, cor da carta, goleiro
    ['Miguel', 'miguel', '#5b8cf5'], ['João', 'joao', '#5b8cf5'], ['Matheus', 'matheus', '#5b8cf5', 1],
    ['Guilherme', 'guilherme', '#f07070'], ['Pai do Feijão', 'pai', '#f07070'], ['Vovô Paulo', 'paulo', '#f07070', 1],
  ];
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const novo = (tag, attrs = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    e.append(...filhos); return e;
  };
  const QUADROS = 18, FESTA = 17;
  const quadro = (e, i) => { e.style.backgroundPosition = `${i / (QUADROS - 1) * 100}% 0`; };
  const boneco = quem => novo('div', { class: 'boneco', 'data-quem': quem });

  const natal = document.documentElement.classList.contains('natal'), PASTA = natal ? 'img/natal/' : 'img/';
  if (natal) {
    $$('img[src$="/bola.png"]').forEach(i => { i.src = 'img/natal/bola-neve.webp'; });
    $('.voo').setAttribute('aria-label', 'Papai Noel no trono, puxado por dois alces'); $('.luzia p').textContent = 'HOO HOO HOO!';
  }

  /* ---------- carrossel: a rolagem lateral é do navegador; as setas e os pontos só levam até a foto ---------- */
  const fotos = $('.fotos'), figuras = [...fotos.children], antes = $('.antes-foto'), depois = $('.depois-foto'), pontos = $('.pontos');
  let atual = 0;
  const ir = n => fotos.scrollTo({ left: figuras[Math.max(0, Math.min(figuras.length - 1, n))].offsetLeft - figuras[0].offsetLeft });
  const marcas = figuras.map((f, i) => { const b = novo('button', { type: 'button', 'aria-label': $('figcaption', f).textContent }); b.addEventListener('click', () => ir(i)); pontos.append(b); return b; });
  const marcar = () => {
    const passo = figuras[1].offsetLeft - figuras[0].offsetLeft; atual = Math.min(figuras.length - 1, Math.round(fotos.scrollLeft / passo));
    marcas.forEach((b, i) => i === atual ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    antes.disabled = atual === 0; depois.disabled = atual === figuras.length - 1;
  };
  antes.hidden = depois.hidden = false;
  antes.addEventListener('click', () => ir(atual - 1)); depois.addEventListener('click', () => ir(atual + 1));
  fotos.addEventListener('scroll', marcar, { passive: true }); addEventListener('resize', marcar); marcar();

  /* ---------- pedidos: a divisória entre o antes e o depois se arrasta ---------- */
  PEDIDOS.forEach(([fala, de, para, tipo = '']) => {
    const foto = (n, classe, rotulo) => novo('div', { class: classe }, novo('img', { src: `img/${n}.webp`, width: 1280, height: 720, alt: '', loading: 'lazy', decoding: 'async' }), novo('span', {}, rotulo));
    const regua = novo('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Antes e depois' });
    const telinha = novo('div', { class: 'telinha' }, foto(de, 'antes', 'Antes'), foto(para, 'depois', 'Depois'), novo('i'), regua);
    regua.addEventListener('input', () => telinha.style.setProperty('--corte', `${regua.value}%`));
    $('.trilho').append(novo('li', { class: 'pedido' }, novo('p', { class: `balao ${tipo}` }, fala), telinha));
  });

  /* ---------- personagens: o movimento toca quando a pessoa escolhe ---------- */
  TURMA.forEach(([nome, id, cor, goleiro]) => {
    const corpo = boneco(id), acao = goleiro ? 'Pular' : 'Chutar';
    corpo.setAttribute('role', 'img'); corpo.setAttribute('aria-label', nome);
    const MOV = { // quadros e duração de cada um, em segundos
      Parado: [[0], [0]], Correr: [Array(3).fill([1, 2, 3, 4, 5, 6, 7, 8]).flat(), Array(24).fill(.065)],
      [acao]: [[9, 10, 11, 12, 13, 14, 15, 16, 0], goleiro ? [.05, .05, .05, .06, .07, .09, .12, .3, .5] : [.06, .06, .06, .05, .05, .06, .1, .3, .5]], Festa: [[FESTA], [1.5]],
    };
    let relogio = 0;
    const mover = m => {
      clearTimeout(relogio);
      botoes.forEach(b => b.setAttribute('aria-pressed', b.textContent === m));
      const [qs, ds] = MOV[m];
      const passo = i => { if (i === qs.length) return mover('Parado'); quadro(corpo, qs[i]); if (ds[i]) relogio = setTimeout(passo, ds[i] * 1000, i + 1); };
      passo(0);
    };
    const botoes = Object.keys(MOV).map(m => { const b = novo('button', { type: 'button' }, m); b.addEventListener('click', () => mover(m)); return b; });
    const carta = novo('article', { class: 'carta' }, novo('h3', {}, nome), corpo, novo('div', { class: 'movs' }, ...botoes));
    carta.style.setProperty('--cor', cor); $('.cartas').append(carta); mover('Parado');
  });
  TURMA.forEach(([, id]) => { const b = boneco(id); quadro(b, FESTA); $('.turma').append(b); });
  $$('.boneco').forEach(e => { e.style.backgroundImage = `url(${PASTA}${e.dataset.quem}.webp)`; });

  // aberta como arquivo no Mac, a pasta do jogo precisa do nome da página
  if (location.protocol === 'file:') $$('a[href="jogar/"]').forEach(a => { a.href += 'index.html'; });

  /* ---------- som: o mesmo do jogo ---------- */
  const botaoSom = $('.som'); let ligado = false;
  const tocar = nome => { if (ligado) Som.tocar(nome); };
  if (window.Som && (window.AudioContext || window.webkitAudioContext)) {
    const tudo = sim => { Som.torcida(sim); Som.musica(sim, .32); };
    botaoSom.hidden = false;
    botaoSom.addEventListener('click', () => { ligado = !ligado; botaoSom.setAttribute('aria-pressed', ligado); if (ligado) Som.ligar(); tudo(ligado); tocar('apito'); });
    document.addEventListener('visibilitychange', () => { if (ligado) tudo(!document.hidden); });
  }

  /* ---------- partidas e tempo jogado: a faixa só aparece com resposta válida do servidor ---------- */
  fetch('/api/numeros').then(r => r.ok ? r.json() : Promise.reject()).then(({ partidas, segundos }) => {
    if (![partidas, segundos].every(n => Number.isSafeInteger(n) && n >= 0)) return;
    const br = n => n.toLocaleString('pt-BR'), minutos = Math.floor(segundos / 60), horas = Math.floor(minutos / 60);
    // espaço que não quebra entre o número e a unidade: em tela estreita, a linha só quebra entre horas e minutos
    document.querySelector('[data-numero="partidas"]').textContent = br(partidas);
    document.querySelector('[data-numero="tempo"]').textContent = `${horas ? `${br(horas)}\u00a0h ` : ''}${minutos % 60}\u00a0min`;
    document.querySelector('.numeros').hidden = false;
  }).catch(() => {});
})();
