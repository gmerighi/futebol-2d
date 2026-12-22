/* Controles: stick virtual, botões de chute e passe, e teclado (script clássico, global) */
(function () {
  'use strict';

  var RAIO = 36;        // deslocamento máximo da imagem do stick (px)
  var ZONA_MORTA = 0.15;
  var CARGA_MAX = 0.6;  // segundos para força máxima

  var tela, stick, img, botao, botaoPasse;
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

  // passe
  var passePronto = false;

  function agora() { return performance.now() / 1000; }

  function soltarChute() {
    if (!chuteInicio) return;
    var t = agora() - chuteInicio;
    chuteInicio = 0;
    chutePronto = 0.35 + 0.65 * Math.min(t / CARGA_MAX, 1);
    if (botao) botao.classList.remove('apertado');
  }

  function iniciarChute() {
    if (chuteInicio) return;
    chuteInicio = agora();
    apertoPronto = true;
    if (botao) botao.classList.add('apertado');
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
      passePronto = true; // sai na hora, sem carregar força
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
    if (e.pointerId === stickId) {
      toqueX = e.clientX; toqueY = e.clientY;
      atualizarStick();
      e.preventDefault();
    }
  }

  function aoSubir(e) {
    if (e.pointerId === stickId) soltarStick();
    if (e.pointerId === botaoId) { botaoId = null; soltarChute(); }
  }

  function aoTecla(e, baixo) {
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') {
      e.preventDefault();
      if (baixo) { if (!e.repeat) iniciarChute(); } else soltarChute();
      return;
    }
    if (k === 'x' || k === 'X') {
      if (baixo && !e.repeat) passePronto = true;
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

    // força do chute (0.35..1) uma única vez, ou null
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

    // pedido de passe, uma única vez
    pegarPasse: function () {
      var p = passePronto;
      passePronto = false;
      return p;
    },

    carregando: function () { return chuteInicio !== 0; },

    // solta tudo (pausa, troca de tela)
    zerar: function () {
      soltarStick();
      botaoId = null;
      teclas = {};
      chuteInicio = 0;
      chutePronto = null;
      apertoPronto = false;
      passePronto = false;
      if (botao) botao.classList.remove('apertado');
    }
  };

  window.Controles = Controles;
})();
