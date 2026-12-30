/* Controles: stick virtual, botões de chute, passe e drible, e teclado (script clássico, global) */
(function () {
  'use strict';

  var RAIO = 36;        // deslocamento máximo da imagem do stick (px)
  var ZONA_MORTA = 0.15;
  var CARGA_MAX = 0.9;  // segundos segurando para a força máxima
  var FORCA_MIN = 0.15, FORCA_MAX = 1.2; // toque rápido e botão segurado até o fim

  var tela, stick, img, botao, botaoPasse, botaoDrible, botaoCorrer;
  var iniciado = false;

  // estado do stick por toque
  var stickId = null, ancoraX = 0, ancoraY = 0, toqueX = 0, toqueY = 0;
  // estado do botão
  var botaoId = null;
  // teclado
  var teclas = {};
  // chute
  var chuteInicio = 0;       // 0 = não carregando
  var chutePronto = null;    // força aguardando ser pega
  var apertoPronto = false;  // botão acabou de descer (pulo do goleiro)

  // passe: toque rápido passa; segurando SEGURA_PASSE segundos, lança por cima
  var SEGURA_PASSE = 0.3;
  var passeId = null, passeInicio = 0, passePronto = false; // passePronto: false, "toque" ou "alto"
  // drible: true é o drible; "finta" é o drible apertado com o chute carregando e a mira na tela (chute falso)
  var driblePronto = false;
  // correr: vale enquanto o dedo (ou o Shift) está apertado
  var correrId = null;
  // chapéu: um toque rápido no correr (apertar e soltar antes de TOQUE_CHAPEU segundos)
  var TOQUE_CHAPEU = 0.22;
  var correrInicio = 0, shiftInicio = 0, chapeuPronto = false;

  function agora() { return performance.now() / 1000; }

  function toqueRapido(inicio) { if (agora() - inicio < TOQUE_CHAPEU) chapeuPronto = true; }

  // quanto da força já carregou, de 0 a 1
  function carga() { return chuteInicio ? Math.min((agora() - chuteInicio) / CARGA_MAX, 1) : 0; }

  function soltarChute() {
    if (!chuteInicio) return;
    chutePronto = FORCA_MIN + (FORCA_MAX - FORCA_MIN) * carga();
    chuteInicio = 0;
    if (botao) botao.classList.remove('apertado');
  }

  function iniciarChute() {
    if (chuteInicio) return;
    chuteInicio = agora();
    apertoPronto = true;
    if (botao) botao.classList.add('apertado');
  }

  // quem sabe se dá para fingir é o jogo (podeFingir). Fingiu: o chute carregado some, e soltar o botão não chuta
  function pedirDrible() {
    if (!chuteInicio || !Controles.podeFingir()) { driblePronto = true; return; }
    driblePronto = 'finta';
    chuteInicio = 0;
    if (botao) botao.classList.remove('apertado');
  }

  function iniciarPasse(id) {
    if (passeInicio) return;
    passeId = id;
    passeInicio = agora();
    if (botaoPasse) botaoPasse.classList.add('apertado');
  }

  // vale: o dedo saiu do botão de verdade, e não porque o sistema cancelou o toque
  function soltarPasse(vale) {
    if (vale && passeInicio) passePronto = agora() - passeInicio < SEGURA_PASSE ? 'toque' : 'alto';
    passeId = null;
    passeInicio = 0;
    if (botaoPasse) botaoPasse.classList.remove('apertado');
  }

  function moverImg(dx, dy) {
    if (!img) return;
    img.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  }

  function atualizarStick() {
    var dx = toqueX - ancoraX, dy = toqueY - ancoraY;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d > RAIO) { dx = dx / d * RAIO; dy = dy / d * RAIO; }
    moverImg(dx, dy);
  }

  function soltarStick() {
    stickId = null;
    moverImg(0, 0);
  }

  function ehBotao(el) {
    return !!(el && el.closest && el.closest('button'));
  }

  function soltarCorrer() {
    correrId = null;
    if (botaoCorrer) botaoCorrer.classList.remove('apertado');
  }

  function dentro(el, e) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }

  // o polegar escorrega do correr para outro botão sem levantar
  function escorregar(e) {
    if (dentro(botao, e) && botaoId === null) {
      soltarCorrer();
      botaoId = e.pointerId;
      try { botao.setPointerCapture(e.pointerId); } catch (x) {}
      iniciarChute();
    } else if (dentro(botaoPasse, e) && !passeInicio) {
      soltarCorrer();
      try { botaoPasse.setPointerCapture(e.pointerId); } catch (x) {}
      iniciarPasse(e.pointerId);
    }
    else if (dentro(botaoDrible, e)) { soltarCorrer(); driblePronto = true; }
  }

  function aoDescer(e) {
    if (e.target === botao || (botao && botao.contains(e.target))) {
      if (botaoId === null) {
        botaoId = e.pointerId;
        try { botao.setPointerCapture(e.pointerId); } catch (x) {}
        iniciarChute();
      }
      e.preventDefault();
      return;
    }
    if (botaoPasse && botaoPasse.contains(e.target)) {
      try { botaoPasse.setPointerCapture(e.pointerId); } catch (x) {}
      iniciarPasse(e.pointerId);
      e.preventDefault();
      return;
    }
    if (botaoDrible && botaoDrible.contains(e.target)) {
      pedirDrible();
      e.preventDefault();
      return;
    }
    if (botaoCorrer && botaoCorrer.contains(e.target)) {
      if (correrId === null) {
        correrId = e.pointerId;
        correrInicio = agora();
        botaoCorrer.classList.add('apertado');
        try { botaoCorrer.setPointerCapture(e.pointerId); } catch (x) {}
      }
      e.preventDefault();
      return;
    }
    if (ehBotao(e.target)) return;
    var r = tela.getBoundingClientRect();
    if (e.clientX - r.left > r.width / 2) return; // só metade esquerda
    if (stickId !== null) return;
    stickId = e.pointerId;
    ancoraX = toqueX = e.clientX;
    ancoraY = toqueY = e.clientY;
    // ancora o stick visual no ponto tocado
    if (stick) {
      stick.style.left = (e.clientX - r.left - stick.offsetWidth / 2) + 'px';
      stick.style.top = (e.clientY - r.top - stick.offsetHeight / 2) + 'px';
      stick.style.right = 'auto';
      stick.style.bottom = 'auto';
    }
    try { tela.setPointerCapture(e.pointerId); } catch (x) {}
    atualizarStick();
    e.preventDefault();
  }

  function aoMover(e) {
    if (e.pointerId === correrId) { escorregar(e); e.preventDefault(); return; }
    if (e.pointerId === botaoId) { // o polegar escorrega do chute para o drible: chute falso
      if (chuteInicio && dentro(botaoDrible, e) && Controles.podeFingir()) pedirDrible();
      return;
    }
    if (e.pointerId === stickId) {
      toqueX = e.clientX; toqueY = e.clientY;
      atualizarStick();
      e.preventDefault();
    }
  }

  function aoSubir(e) {
    if (e.pointerId === stickId) soltarStick();
    if (e.pointerId === correrId) {
      if (e.type === 'pointerup') toqueRapido(correrInicio); // escorregar para outro botão ou o sistema cancelar não conta
      soltarCorrer();
    }
    if (e.pointerId === passeId) soltarPasse(e.type === 'pointerup');
    if (e.pointerId === botaoId) { botaoId = null; soltarChute(); }
  }

  function aoTecla(e, baixo) {
    if (e.target && e.target.tagName === 'INPUT') return; // digitando o nome do boneco ou o código da sala
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') {
      e.preventDefault();
      if (baixo) { if (!e.repeat) iniciarChute(); } else soltarChute();
      return;
    }
    if (k === 'Shift') {
      if (baixo && !teclas.correr) shiftInicio = agora();
      if (!baixo && teclas.correr) toqueRapido(shiftInicio);
      teclas.correr = baixo;
      return;
    }
    if (k === 'x' || k === 'X') {
      if (baixo) { if (!e.repeat) iniciarPasse(null); } else soltarPasse(true);
      return;
    }
    if (k === 'c' || k === 'C') {
      if (baixo && !e.repeat) pedirDrible();
      return;
    }
    var mapa = {
      ArrowLeft: 'e', a: 'e', A: 'e',
      ArrowRight: 'd', d: 'd', D: 'd',
      ArrowUp: 'c', w: 'c', W: 'c',
      ArrowDown: 'b', s: 'b', S: 'b'
    };
    var m = mapa[k];
    if (m) { teclas[m] = baixo; e.preventDefault(); }
  }

  var Controles = {
    iniciar: function () {
      if (iniciado) return;
      tela = document.getElementById('partida');
      stick = document.getElementById('stick');
      img = stick ? stick.querySelector('img') : null;
      botao = document.getElementById('chute');
      botaoPasse = document.getElementById('passe');
      botaoDrible = document.getElementById('drible');
      botaoCorrer = document.getElementById('correr');
      if (!tela) return;
      iniciado = true;
      tela.addEventListener('pointerdown', aoDescer);
      tela.addEventListener('pointermove', aoMover);
      tela.addEventListener('pointerup', aoSubir);
      tela.addEventListener('pointercancel', aoSubir);
      if (botao) {
        botao.addEventListener('lostpointercapture', aoSubir);
        botao.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      }
      if (botaoPasse) botaoPasse.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      if (botaoDrible) botaoDrible.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      if (botaoCorrer) botaoCorrer.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      window.addEventListener('keydown', function (e) { aoTecla(e, true); });
      window.addEventListener('keyup', function (e) { aoTecla(e, false); });
      window.addEventListener('blur', Controles.zerar);
    },

    // direção atual, magnitude 0..1
    eixo: function () {
      var x = 0, y = 0;
      if (stickId !== null) {
        var dx = toqueX - ancoraX, dy = toqueY - ancoraY;
        var d = Math.sqrt(dx * dx + dy * dy);
        var m = Math.min(d / RAIO, 1);
        if (m > ZONA_MORTA && d > 0) { x = dx / d * m; y = dy / d * m; }
      }
      var kx = (teclas.d ? 1 : 0) - (teclas.e ? 1 : 0);
      var ky = (teclas.b ? 1 : 0) - (teclas.c ? 1 : 0);
      if (kx || ky) {
        var n = Math.sqrt(kx * kx + ky * ky);
        x = kx / n; y = ky / n; // teclado tem prioridade
      }
      return { x: x, y: y };
    },

    // força do chute (0.15..1.2) uma única vez, ou null
    pegarChute: function () {
      var f = chutePronto;
      chutePronto = null;
      return f;
    },

    // o botão de chute acabou de ser apertado, uma única vez
    pegarAperto: function () {
      var a = apertoPronto;
      apertoPronto = false;
      return a;
    },

    // pedido de passe, uma única vez: "toque", "alto" (segurou o botão) ou false
    pegarPasse: function () {
      if (passeInicio && agora() - passeInicio >= SEGURA_PASSE) { // segurou o bastante: lança sem esperar soltar
        passeInicio = 0;
        passePronto = 'alto';
      }
      var p = passePronto;
      passePronto = false;
      return p;
    },

    // o jogo troca por uma função que diz se a pessoa está com a bola e a mira na tela
    podeFingir: function () { return false; },

    // pedido de drible, uma única vez: true, "finta" (chute falso) ou false
    pegarDrible: function () {
      var d = driblePronto;
      driblePronto = false;
      return d;
    },

    // pedido de chapéu, uma única vez
    pegarChapeu: function () {
      var c = chapeuPronto;
      chapeuPronto = false;
      return c;
    },

    // o botão de correr está apertado
    correndo: function () { return correrId !== null || !!teclas.correr; },

    carregando: function () { return chuteInicio !== 0; },

    carga: carga,

    // solta tudo (pausa, troca de tela)
    zerar: function () {
      soltarStick();
      soltarCorrer();
      soltarPasse(false);
      botaoId = null;
      teclas = {};
      chuteInicio = 0;
      chutePronto = null;
      apertoPronto = false;
      passePronto = false;
      driblePronto = false;
      chapeuPronto = false;
      if (botao) botao.classList.remove('apertado');
    }
  };

  window.Controles = Controles;
})();
