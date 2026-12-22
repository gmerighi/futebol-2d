/* Futebol: a rolagem conta a história. As falas são as dos vídeos; as fotos de "antes" são das versões antigas do jogo. */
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
  const raiz = document.documentElement, animado = raiz.classList.contains('anim') && window.gsap;
  if (!animado) raiz.classList.remove('anim');
  const limitar = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), trecho = (k, a, b) => limitar((k - a) / (b - a)), entre = (a, b, k) => a + (b - a) * k;

  const novo = (tag, attrs = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const k in attrs) k === 'style' ? e.style.cssText = attrs[k] : e.setAttribute(k, attrs[k]);
    e.append(...filhos); return e;
  };
  const QUADROS = 18, FESTA = 17;
  const quadro = (e, i) => { if (e.dataset.q !== String(i)) { e.dataset.q = i; e.style.backgroundPosition = `${i / (QUADROS - 1) * 100}% 0`; } };
  const boneco = quem => novo('div', { class: 'boneco', 'data-quem': quem });

  /* ---------- montagem ---------- */
  const natal = raiz.classList.contains('natal'), PASTA = natal ? 'img/natal/' : 'img/';
  if (natal) {
    $$('img[src$="/bola.png"]').forEach(i => { i.src = 'img/natal/bola-neve.webp'; });
    $('.voo').setAttribute('aria-label', 'Papai Noel no trono, puxado por dois alces'); $('.luzia p').textContent = 'HOO HOO HOO!';
  }
  PEDIDOS.forEach(([fala, antes, depois, tipo = '']) => {
    const foto = (n, classe, rotulo) => novo('div', { class: classe }, novo('img', { src: `img/${n}.webp`, width: 1280, height: 720, alt: '', decoding: 'async' }), novo('span', {}, rotulo));
    $('.trilho').append(novo('li', { class: 'pedido' }, novo('p', { class: `balao ${tipo}` }, fala), novo('div', { class: 'telinha' }, foto(antes, 'antes', 'Antes'), foto(depois, 'depois', 'Depois'), novo('i'))));
  });
  const jogadores = TURMA.map(([nome, id, cor, goleiro]) => {
    const corpo = boneco(id), acao = goleiro ? 'Pular' : 'Chutar';
    corpo.setAttribute('role', 'img'); corpo.setAttribute('aria-label', nome);
    const MOV = { // quadros e duração de cada um, em segundos
      Parado: [[0], [1.6]], Correr: [Array(3).fill([1, 2, 3, 4, 5, 6, 7, 8]).flat(), Array(24).fill(.065)],
      [acao]: [[9, 10, 11, 12, 13, 14, 15, 16, 0], goleiro ? [.05, .05, .05, .06, .07, .09, .12, .3, .5] : [.06, .06, .06, .05, .05, .06, .1, .3, .5]], Festa: [[FESTA], [1.5]],
    };
    const b = { corpo, MOV, nome: 'Parado', q: 0, t: 0, preso: false, fixo: 0, x: 0,
      tocar(m) { b.nome = m; b.q = b.t = 0; quadro(corpo, MOV[m][0][0]); botoes.forEach(x => x.setAttribute('aria-pressed', x.textContent === m)); } };
    const botoes = Object.keys(MOV).map(m => { const x = novo('button', { type: 'button', 'aria-pressed': 'false' }, m); x.addEventListener('click', () => { b.preso = true; b.tocar(m); if (!animado) quadro(corpo, MOV[m][0][m === acao ? 5 : 0]); }); return x; });
    const carta = novo('article', { class: 'carta', style: `--cor:${cor}` }, novo('h3', {}, nome), corpo, novo('div', { class: 'movs' }, ...botoes));
    $('.cartas').append(carta); b.tocar('Parado');
    new IntersectionObserver(e => { b.visivel = e[0].isIntersecting; }).observe(carta);
    return b;
  });
  ['miguel', 'joao', 'matheus', 'guilherme', 'pai', 'paulo'].forEach(q => $('.turma').append(boneco(q)));
  $$('.boneco').forEach(e => { e.style.backgroundImage = `url(${PASTA}${e.dataset.quem}.webp)`; quadro(e, 0); });
  if (!animado) $$('.turma .boneco').forEach(e => quadro(e, FESTA));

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

  /* ---------- gol: o campo do jogo; k vai de 0 a 1 ao longo da cena ---------- */
  const mundo = $('.mundo'), redonda = $('.redonda'), placar = $('.placar span'), EU = $('#g-miguel'), PAI = $('#g-guilherme'), GOLEIRO = $('#g-paulo');
  const por = (e, x, y, dir, q) => { const b = e.firstElementChild; e.style.transform = `translate(${x}px,${y}px)`; e.style.zIndex = Math.round(y); b.style.transform = `scaleX(${dir})`; quadro(b, q); };
  const passada = x => 1 + (Math.floor(Math.abs(x) / 13) % 8);
  const FIM = .62; // a bola cruza a linha
  let golK = 0, naRede = { x: 0, y: 0 };
  const cenaGol = (k, pulo = 0) => {
    golK = k;
    const U = innerHeight / 550, vista = innerWidth / U;
    // o Miguel corre, desvia do pai e chuta
    const c = trecho(k, 0, .46), mx = entre(1010, 1640, c), my = 440 + Math.sin(trecho(k, .1, .32) * Math.PI) * 70, chute = trecho(k, .46, .56);
    por(EU, mx, my - pulo, 1, k > FIM + .02 ? FESTA : chute > 0 ? 9 + Math.min(7, chute * 8 | 0) : k ? passada(mx) : 0);
    // o pai vem de frente, é driblado e volta correndo atrás
    const vem = trecho(k, 0, .22), volta = trecho(k, .26, .6), px = entre(1480, 1300, vem) + volta * 210;
    por(PAI, px, 430 - volta * 60, volta > 0 ? 1 : -1, (volta > 0 && volta < 1) || (vem > 0 && vem < 1) ? passada(px) : 0);
    const p = trecho(k, .53, .64); por(GOLEIRO, 1876, 440 - p * 34, -1, p > 0 ? 9 + Math.min(7, p * 8 | 0) : 0);
    // a bola: no pé, depois no ar, depois na rede
    const v = trecho(k, .5, FIM + .02), sx = entre(mx + 26, 1975, v), sy = entre(my + 2, 340, v), z = Math.sin(v * Math.PI) * 46;
    redonda.style.transform = `translate(${sx - 14}px,${sy - 28 - z}px) rotate(${sx * 4}deg)`; redonda.style.zIndex = sx > 1915 ? 1 : Math.round(sy) + 1;
    // depois do gol a câmera volta para quem marcou, se ele não couber na tela junto com a rede
    const segue = limitar(sx + 60 - vista / 2, 0, 2050 - vista), cam = entre(segue, Math.min(segue, mx - vista * .42), trecho(k, FIM + .05, .78));
    mundo.style.transform = `translate(${-cam * U}px,${innerHeight - 670 * U}px) scale(${U})`;
    naRede = { x: (sx - cam) * U, y: innerHeight - (670 - sy) * U };
    placar.textContent = k >= FIM ? 1 : 0;
  };
  if (!animado) { const parado = () => cenaGol(1); parado(); addEventListener('resize', parado); return; }

  /* ---------- confete e grama: um canvas para a página toda ---------- */
  const tela = $('#confete'), c = tela.getContext('2d'), PAPEL = ['#2563eb', '#dc2626', '#f5c518', '#ffffff', '#3dae4a'], GRAMA = ['#3dae4a', '#2f8f3c', '#6cc95a'];
  let esc, pedacos = [];
  const medir = () => { esc = Math.min(devicePixelRatio || 1, 1.5); tela.width = innerWidth * esc; tela.height = innerHeight * esc; };
  medir(); addEventListener('resize', medir);
  const soltar = (x, y, n, forca = 1, cores = PAPEL) => {
    for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(), v = (150 + Math.random() * 750) * forca; pedacos.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * 14, t: cores === PAPEL ? 9 + Math.random() * 9 : 4 + Math.random() * 6, cor: cores[Math.random() * cores.length | 0], vida: 1.2 + Math.random() * 2 }); }
  };
  let sujo = false;
  gsap.ticker.add((seg, ms) => {
    if (!pedacos.length && !sujo) return;
    const dt = Math.min(.05, ms / 1000); c.setTransform(esc, 0, 0, esc, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight);
    pedacos = pedacos.filter(p => (p.vida -= dt) > 0 && p.y < innerHeight + 30); sujo = pedacos.length > 0;
    c.strokeStyle = '#1a1a1a'; c.lineWidth = 2;
    for (const p of pedacos) {
      p.vx *= 1 - 1.3 * dt; p.vy = p.vy * (1 - 1.3 * dt) + 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.globalAlpha = Math.min(1, p.vida * 3); c.fillStyle = p.cor; c.fillRect(-p.t / 2, -p.t / 3, p.t, p.t * .66); c.strokeRect(-p.t / 2, -p.t / 3, p.t, p.t * .66); c.restore();
    }
  });

  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const cena = (id, extra = {}) => gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: id, start: 'top top', end: 'bottom bottom', scrub: .5, invalidateOnRefresh: true, ...extra } });

  /* ---------- abertura: o chute vem na direção de quem olha ---------- */
  const letras = SplitText.create('.capa h1', { type: 'chars', aria: 'auto' });
  gsap.from(letras.chars, { y: () => -innerHeight * .7, rotate: i => i % 2 ? 40 : -40, duration: .9, stagger: .06, ease: 'bounce.out', delay: .1 });
  gsap.from('.capa p, .capa .acoes', { scale: 0, transformOrigin: '0 50%', duration: .5, stagger: .1, delay: .8, ease: 'back.out(2)' });
  const craque = $('.craque .boneco'), bola = $('.bola'), abre = { k: 0 };
  let chutou = false, respiro = 0;
  const cenaAbertura = () => {
    const k = abre.k, r = craque.getBoundingClientRect(), topo = $('#abertura .palco').getBoundingClientRect().top, d = bola.offsetWidth;
    quadro(craque, k > .1 ? 9 + Math.min(7, trecho(k, .1, .22) * 8 | 0) : 0);
    // no pé, depois cresce até cobrir a tela, depois pousa no centro do campo
    const pe = { x: r.left + r.width * .7, y: r.top - topo + r.height * .92 - d / 2 }, meio = { x: innerWidth / 2, y: innerHeight * .5 }, marca = { x: innerWidth / 2, y: innerHeight * .66 };
    const cheia = Math.hypot(innerWidth, innerHeight) / d * 1.12, a = trecho(k, .16, .4), v = a * a, p = 1 - (1 - trecho(k, .42, .56)) ** 3;
    const x = entre(entre(pe.x, meio.x, a), marca.x, p), y = entre(entre(pe.y, meio.y, a), marca.y, p), s = entre(entre(1, cheia, v), .55, p);
    const quica = k < .16 ? Math.abs(Math.sin(respiro * 3)) * d * .12 : 0;
    bola.style.transform = `translate(${x - d / 2}px,${y - d / 2 - quica}px) rotate(${a * 200 + p * 260}deg) scale(${s})`;
    $('.meio').style.visibility = k > .41 ? 'visible' : 'hidden';
    if (k > .16 && !chutou) { chutou = true; tocar('chute'); if (k < .4) soltar(pe.x, pe.y + d / 2, 34, .6, GRAMA); } else if (k < .12) chutou = false;
  };
  gsap.ticker.add((seg, ms) => { if (scrollY < innerHeight * 4) { respiro += ms / 1000; cenaAbertura(); } });
  cena('#abertura').to(abre, { k: 1, duration: 1 }, 0)
    .to('.capa', { opacity: 0, x: -80, duration: .08 }, .05).set('.capa', { visibility: 'hidden' }, .14)
    .fromTo('.meio .fala-1', { opacity: 0, scale: .7 }, { opacity: 1, scale: 1, duration: .07, ease: 'back.out(2)' }, .54)
    .to('.meio .fala-1', { opacity: 0, y: -50, duration: .05 }, .7)
    .fromTo('.meio .fala-2', { opacity: 0, scale: .7 }, { opacity: 1, scale: 1, duration: .07, ease: 'back.out(2)' }, .77);

  /* ---------- pedidos: o Miguel conduz a bola de uma reclamação até a outra ---------- */
  const trilho = $('.trilho'), tp = cena('#pedidos'), telinhas = $$('.telinha');
  tp.to({}, { duration: .5 });
  telinhas.forEach((t, i) => {
    tp.to(trilho, { x: () => -(i + 1) * innerWidth, duration: 1, ease: 'power1.inOut' })
      .fromTo(t, { '--corte': '100%' }, { '--corte': '0%', duration: .9, ease: 'power1.inOut' }, '>.25').to({}, { duration: .35 });
  });
  const condutor = $('.condutor'), corredor = $('.condutor .boneco'), bolinhaPe = $('.condutor img');
  let antesX = 0, andou = 0, parado = 9;
  gsap.ticker.add((seg, ms) => {
    const x = Number(gsap.getProperty(trilho, 'x')), d = antesX - x; antesX = x;
    if (Math.abs(d) > .4) { parado = 0; andou += d; condutor.style.transform = `scaleX(${d > 0 ? 1 : -1})`; } else parado += ms / 1000;
    quadro(corredor, parado > .12 ? 0 : 1 + (Math.floor(Math.abs(andou) / (innerWidth * .035)) % 8));
    bolinhaPe.style.transform = `translateX(${Math.sin(andou / innerWidth * 22) * 12}%) rotate(${Math.abs(andou) / innerWidth * 900}deg)`;
  });

  /* ---------- personagens: percorrem os movimentos sozinhos, até a pessoa escolher um ---------- */
  jogadores.forEach((b, i) => { b.t = -i * .35; });
  gsap.ticker.add((seg, ms) => jogadores.forEach(b => {
    if (!b.visivel) return;
    const [qs, ds] = b.MOV[b.nome], dt = Math.min(.05, ms / 1000); b.t += dt; b.fixo += dt;
    if (b.t >= ds[b.q]) {
      b.t = 0; b.q++;
      if (b.q >= qs.length) { if (b.preso) b.q = 0; else { const o = Object.keys(b.MOV); return b.tocar(o[(o.indexOf(b.nome) + 1) % o.length]); } }
      quadro(b.corpo, qs[b.q]);
    }
    b.corpo.style.transform = b.nome === 'Festa' ? `translateY(${-Math.abs(Math.sin(b.fixo * 7)) * 9}%)` : '';
  }));
  gsap.from('.carta', { y: 90, opacity: 0, duration: .6, stagger: .08, ease: 'back.out(1.4)', scrollTrigger: { trigger: '.cartas', start: 'top 85%' } });
  gsap.fromTo('.luzia', { x: () => -$('.luzia').offsetWidth - 20 }, { x: () => innerWidth + 40, duration: 15, repeat: -1, repeatDelay: 2, ease: 'none', repeatRefresh: true });
  gsap.to('.luzia', { y: 16, duration: 1.3, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  const voo = $('.voo'), cachorro = $('.cachorro');
  gsap.ticker.add(seg => { voo.style.backgroundPosition = `${(seg * (natal ? 14 : 8) | 0) % 8 / 7 * 100}% 0`; cachorro.style.backgroundPosition = `${(seg * (golK > FIM ? 16 : 7) | 0) % 8 / 7 * 100}% 0`; });

  /* ---------- gol ---------- */
  const lance = { k: 0 }; let marcou = false;
  cenaGol(0);
  cena('#gol').to(lance, { k: 1, duration: 1 }, 0)
    .fromTo('#gol .fala-1', { opacity: 0, scale: .7 }, { opacity: 1, scale: 1, duration: .06, ease: 'back.out(2)' }, .04).to('#gol .fala-1', { opacity: 0, y: 40, duration: .05 }, .4)
    .fromTo('#gol .fala-2', { opacity: 0, scale: .3 }, { opacity: 1, scale: 1, duration: .07, ease: 'back.out(2.5)' }, .68);
  const golVisto = ScrollTrigger.create({ trigger: '#gol', start: 'top bottom', end: 'bottom top' });
  gsap.ticker.add(seg => {
    if (!golVisto.isActive) return;
    cenaGol(lance.k, lance.k > FIM + .02 ? Math.abs(Math.sin(seg * 7)) * 16 : 0);
    if (lance.k >= FIM && !marcou) {
      marcou = true; tocar('gol'); soltar(naRede.x, naRede.y, 130, 1.15); soltar(innerWidth * .15, innerHeight * .35, 50); soltar(innerWidth * .85, innerHeight * .35, 50);
      gsap.fromTo(placar, { scale: 2.2 }, { scale: 1, duration: .5, ease: 'back.out(2)' });
    } else if (lance.k < FIM - .05) marcou = false;
  });

  /* ---------- fotos e final ---------- */
  gsap.from('.fotos figure', { y: 80, opacity: 0, duration: .6, stagger: .12, ease: 'back.out(1.4)', scrollTrigger: { trigger: '.fotos', start: 'top 85%' } });
  const turma = $$('.turma .boneco'); let festa = false;
  ScrollTrigger.create({ trigger: '#final', start: 'top 45%', onToggle: s => { festa = s.isActive; }, end: 'max',
    onEnter: () => { festa = true; soltar(innerWidth * .2, innerHeight * .6, 70); soltar(innerWidth * .8, innerHeight * .6, 70); tocar('gol'); } });
  gsap.ticker.add(seg => turma.forEach((e, i) => { quadro(e, festa ? FESTA : 0); e.style.transform = festa ? `translateY(${-Math.abs(Math.sin(seg * 6 + i * .8)) * 9}%)` : ''; }));
  gsap.from('.chamado > *', { y: 50, opacity: 0, duration: .6, stagger: .12, ease: 'back.out(1.4)', scrollTrigger: { trigger: '#final', start: 'top 55%' } });

  document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
