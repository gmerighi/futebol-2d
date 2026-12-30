/* Som: efeitos sintetizados com Web Audio, sem arquivos (script clássico, global) */
(function () {
  'use strict';

  var ctx = null, master = null, comp = null;
  var bufRuido = null;
  var torcidaNo = null;   // { ganho, fonte, lfo }
  var torcidaQuer = false;
  var zunido = null;      // ganho do som de carga do super chute

  function ok() { return ctx && ctx.state !== 'closed'; }

  // buffer de ruído branco de 2s (reaproveitado)
  function criarRuido() {
    var n = ctx.sampleRate * 2;
    var b = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function fonteRuido() {
    var s = ctx.createBufferSource();
    s.buffer = bufRuido;
    s.loop = true;
    return s;
  }

  // envelope simples: ataque rápido, decaimento exponencial
  function env(g, t, pico, atk, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  function osc(tipo, f0, f1, t, dur, pico, destino) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, pico, 0.005, dur);
    o.connect(g); g.connect(destino || master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function ruido(tipoFiltro, freq, q, t, dur, pico, atk) {
    var s = fonteRuido(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = tipoFiltro; f.frequency.value = freq; f.Q.value = q || 1;
    env(g, t, pico, atk || 0.005, dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // um trinado de apito: tom ~2.9kHz com vibrato rápido
  function trino(t, dur, pico) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    var lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 2900;
    lfo.frequency.value = 38; lg.gain.value = 110;
    lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + 0.015);
    g.gain.setValueAtTime(pico, t + dur - 0.03);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
    // sopro de ar junto
    ruido('bandpass', 3200, 2, t, dur, pico * 0.15, 0.02);
  }

  var efeitos = {
    apito: function (t) { trino(t, 0.22, 0.3); trino(t + 0.3, 0.32, 0.3); },
    'apito-fim': function (t) {
      trino(t, 0.22, 0.3); trino(t + 0.32, 0.22, 0.3); trino(t + 0.64, 0.9, 0.3);
    },
    chute: function (t) {
      osc('sine', 170, 55, t, 0.14, 0.9);
      ruido('lowpass', 500, 1, t, 0.05, 0.35);
    },
    raio: function (t) {
      [660, 880, 1320].forEach(function (f, i) { osc('square', f, f, t + i * 0.07, 0.12, 0.14); });
    },
    // campainha de bicicleta: trim-trim
    campainha: function (t) {
      [0, 0.24].forEach(function (d) {
        for (var i = 0; i < 6; i++) osc('triangle', i % 2 ? 2640 : 2210, 0, t + d + i * 0.03, 0.11, 0.16);
        osc('sine', 3320, 0, t + d + 0.15, 0.4, 0.08);
      });
    },
    // sobe enquanto a força do super chute carrega; "carga-fim" corta
    carga: function (t) {
      var o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.Q.value = 6;
      o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(720, t + 0.95);
      o2.frequency.setValueAtTime(91.5, t); o2.frequency.exponentialRampToValueAtTime(1090, t + 0.95);
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(4200, t + 0.95);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.95);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(master);
      o.start(t); o2.start(t); o.stop(t + 6); o2.stop(t + 6);
      zunido = g;
    },
    'carga-fim': function (t) {
      if (!zunido) return;
      zunido.gain.cancelScheduledValues(t);
      zunido.gain.setTargetAtTime(0, t, 0.02);
      zunido = null;
    },
    // o jogador arma a perna: sopro e tom que sobem até a explosão
    arma: function (t) {
      osc('sawtooth', 90, 520, t, 0.7, 0.14);
      osc('sine', 60, 240, t, 0.7, 0.5);
      ruido('bandpass', 800, 0.8, t, 0.7, 0.6, 0.6);
    },
    // explosão: estalo, grave que desce e o vento da bola passando
    super: function (t) {
      ruido('highpass', 2500, 0.7, t, 0.09, 1);
      osc('sine', 190, 28, t, 1.1, 1.8);
      osc('triangle', 95, 24, t, 0.8, 1.2);
      osc('sawtooth', 1500, 60, t, 0.5, 0.35);
      ruido('lowpass', 420, 0.8, t, 0.9, 1.5);
      ruido('bandpass', 1500, 1.2, t + 0.12, 0.9, 0.7, 0.25);
    },
    // a bola leva o goleiro: pancada e um assobio de desenho animado caindo
    pancada: function (t) {
      ruido('highpass', 1800, 0.7, t, 0.07, 0.9);
      osc('sine', 240, 38, t, 0.45, 1.8);
      osc('square', 320, 60, t, 0.16, 0.4);
      ruido('lowpass', 700, 0.8, t, 0.35, 1.2);
      osc('triangle', 1900, 260, t + 0.1, 0.75, 0.4);
      [1568, 2093, 1760, 2349].forEach(function (f, i) { osc('sine', f, f, t + 0.95 + i * 0.11, 0.16, 0.18); });
    },
    trave: function (t) {
      // parciais inarmônicas de metal
      [830, 1370, 2210, 3470].forEach(function (f, i) {
        osc('sine', f, f * 0.99, t, 0.7 - i * 0.1, 0.22 / (i + 1));
      });
      ruido('highpass', 3000, 1, t, 0.05, 0.25);
    },
    defesa: function (t) {
      osc('sine', 120, 60, t, 0.16, 0.7);
      ruido('lowpass', 350, 0.7, t, 0.1, 0.4);
    },
    gol: function (t) {
      // rugido de torcida com subida do filtro
      var s = fonteRuido(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.Q.value = 0.8;
      f.frequency.setValueAtTime(500, t);
      f.frequency.exponentialRampToValueAtTime(2200, t + 1.2);
      f.frequency.exponentialRampToValueAtTime(900, t + 3.2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.9, t + 0.5);
      g.gain.setValueAtTime(0.9, t + 1.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t, Math.random()); s.stop(t + 3.5);
      // subida de tom (comemoração)
      osc('triangle', 300, 900, t, 0.9, 0.12);
      ruido('highpass', 4000, 0.7, t, 0.5, 0.1, 0.05);
    },
    luva: function (t) {
      [988, 1319, 1760].forEach(function (f, i) { osc('sine', f, f, t + i * 0.06, 0.18, 0.16); });
    },
    // a luva segura o super chute: estalo, grave e um brilho que sobe
    superdefesa: function (t) {
      ruido('highpass', 2200, 0.7, t, 0.08, 0.8);
      osc('sine', 210, 45, t, 0.5, 1.6);
      ruido('lowpass', 600, 0.8, t, 0.3, 0.9);
      [784, 988, 1175, 1568].forEach(function (f, i) { osc('square', f, f, t + 0.12 + i * 0.07, 0.18, 0.13); });
    },
    rasteira: function (t) {
      ruido('bandpass', 1400, 0.8, t, 0.4, 0.55, 0.03);
      ruido('lowpass', 500, 0.8, t, 0.3, 0.3);
    },
    // pisou na lava: chiado e um assobio curto para cima
    queima: function (t) {
      ruido('highpass', 2600, 0.7, t, 0.45, 0.4, 0.02);
      osc('triangle', 420, 1500, t, 0.28, 0.35);
    },
    // a onda do mar chega e passa
    onda: function (t) {
      ruido('lowpass', 700, 0.7, t, 3.2, 0.7, 1.4);
      ruido('bandpass', 2200, 0.7, t + 0.8, 2.4, 0.25, 1);
    },
    // a bolha pega alguém: três gluglus subindo
    bolha: function (t) {
      [0, 0.09, 0.2].forEach(function (d, i) { osc('sine', 260 + i * 90, 700 + i * 180, t + d, 0.1, 0.35); });
    },
    // a bolha estoura: estalo seco e água caindo
    estoura: function (t) {
      osc('sine', 900, 200, t, 0.08, 0.5);
      ruido('highpass', 1800, 0.7, t, 0.25, 0.35);
    },
    // dragão-pato: dois grasnados roucos
    quack: function (t) {
      [0, 0.2].forEach(function (d) { osc('sawtooth', 520, 250, t + d, 0.15, 0.3); osc('square', 260, 180, t + d, 0.15, 0.12); ruido('bandpass', 1500, 2.5, t + d, 0.13, 0.35); });
    },
    latido: function (t) {
      [0, 0.17].forEach(function (d) { osc('sawtooth', 720, 330, t + d, 0.11, 0.35); ruido('bandpass', 1100, 1.5, t + d, 0.09, 0.4); });
    },
    // a torcida pula o alambrado: burburinho que cresce e uma corneta desafinada
    invasao: function (t) {
      ruido('bandpass', 900, 0.8, t, 2.6, 0.8, 0.5);
      [392, 494, 587, 494, 587].forEach(function (f, i) { osc('square', f, f * 0.98, t + i * 0.14, 0.15, 0.16); });
    },
    toque: function (t) {
      osc('square', 1200, 900, t, 0.04, 0.12);
    }
  };

  // ---------- estilo cartucho (16 bits): pulso, triângulo e ruído ----------
  var ondas = {};
  function pulso(duty) {
    if (ondas[duty]) return ondas[duty];
    var n = 40, re = new Float32Array(n), im = new Float32Array(n);
    for (var k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    ondas[duty] = ctx.createPeriodicWave(re, im);
    return ondas[duty];
  }
  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function nota(midi, t, dur, pico, tipo, destino) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    if (tipo === 'tri') o.type = 'triangle'; else o.setPeriodicWave(pulso(tipo || 0.25));
    o.frequency.setValueAtTime(hz(midi), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + 0.006);
    g.gain.setValueAtTime(pico * 0.7, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(destino || master);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function deslize(f0, f1, t, dur, pico, duty) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.setPeriodicWave(pulso(duty || 0.5));
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, pico, 0.004, dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }
  // apito de cartucho: pulso fino trinando
  function trinoRetro(t, dur) {
    for (var x = 0; x < dur; x += 0.045) nota(x % 0.09 < 0.045 ? 98 : 97, t + x, 0.05, 0.11, 0.125);
  }

  efeitos.apito = function (t) { trinoRetro(t, 0.2); trinoRetro(t + 0.28, 0.34); };
  efeitos['apito-fim'] = function (t) {
    trinoRetro(t, 0.18); trinoRetro(t + 0.3, 0.18); trinoRetro(t + 0.6, 0.6);
    // vinheta de encerramento
    [72, 76, 79, 84, 79, 84].forEach(function (m, i) { nota(m, t + 1.35 + i * 0.11, i === 5 ? 0.5 : 0.12, 0.13, 0.25); });
  };
  efeitos.chute = function (t) {
    deslize(260, 55, t, 0.12, 0.35, 0.5);
    ruido('bandpass', 1800, 1.2, t, 0.05, 0.2);
  };
  efeitos.trave = function (t) {
    nota(93, t, 0.09, 0.16, 0.125); nota(88, t + 0.07, 0.22, 0.13, 0.125);
  };
  efeitos.defesa = function (t) {
    deslize(700, 160, t, 0.14, 0.22, 0.25);
    ruido('lowpass', 900, 0.8, t, 0.08, 0.25);
  };
  // flash da torcida: dois cliques de câmera
  efeitos.foto = function (t) { ruido('highpass', 3500, 0.8, t, 0.03, 0.3); ruido('highpass', 2200, 0.8, t + 0.07, 0.05, 0.25); };
  efeitos.toque = function (t) { nota(84, t, 0.05, 0.12, 0.5); nota(91, t + 0.05, 0.07, 0.12, 0.5); };
  var golAntigo = efeitos.gol;
  efeitos.gol = function (t) {
    golAntigo(t);
    // fanfarra de gol: arpejo subindo e acorde final
    var seq = [60, 64, 67, 72, 64, 67, 72, 76, 67, 72, 76, 79];
    seq.forEach(function (m, i) { nota(m + 12, t + i * 0.06, 0.08, 0.13, 0.25); });
    [72, 76, 79, 84].forEach(function (m) { nota(m, t + 0.75, 0.7, 0.07, 0.5); });
    nota(48, t + 0.75, 0.7, 0.25, 'tri');
  };

  // ---------- música em loop (composição própria) ----------
  // 64 colcheias; 0 = pausa, -1 = segura a nota anterior
  var MELODIA = [
    72, 0, 76, 79, 84, -1, 79, 76,   77, -1, 81, 84, 81, 77, 76, 74,
    74, 79, 83, 86, 83, -1, 79, 0,   84, -1, -1, 79, 76, 72, 74, 76,
    76, -1, 81, 76, 72, -1, 76, 81,  84, -1, 81, 77, 81, -1, 77, 74,
    79, -1, 83, 86, 88, 86, 83, 79,  86, -1, -1, -1, 83, 0, 79, 0
  ];
  var BAIXO = [48, 53, 55, 48, 45, 53, 55, 55]; // um por compasso
  var BPM = 138, COLCHEIA = 60 / BPM / 2;
  var musica = { quer: false, ganho: null, passo: 0, prox: 0, timer: null };

  // trilha gravada (Google Flow Music), repetida sem emenda: o arquivo tem 0,25 s de folga em cada ponta.
  // A melodia sintetizada acima fica de reserva, para quando o arquivo não carrega (página aberta direto do disco)
  var base = (document.currentScript && document.currentScript.src) || location.href;
  var faixa = { url: new URL('musica/flash-da-torcida.mp3', base).href, inicio: 0.25, dura: 30, volume: 0.8, pedida: false, falhou: false, buf: null, fonte: null };
  function carregarFaixa() {
    if (faixa.pedida) return;
    faixa.pedida = true;
    var falhou = function () { faixa.falhou = true; if (musica.quer) aplicarMusica(volMusica); };
    fetch(faixa.url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function (a) { return new Promise(function (sim, nao) { ctx.decodeAudioData(a, sim, nao); }); })
      .then(function (b) { faixa.buf = b; if (musica.quer) aplicarMusica(volMusica); })
      .catch(falhou);
  }
  function tocarFaixa() {
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = faixa.buf; s.loop = true;
    s.loopStart = faixa.inicio; s.loopEnd = faixa.inicio + faixa.dura;
    g.gain.value = faixa.volume;
    s.connect(g); g.connect(musica.ganho);
    s.start(ctx.currentTime + 0.02, faixa.inicio);
    faixa.fonte = s;
  }

  function agendar() {
    if (!ok() || !musica.quer) return;
    while (musica.prox < ctx.currentTime + 0.15) {
      var i = musica.passo % 64, t = musica.prox, m = MELODIA[i];
      if (m > 0) {
        var dur = 1; while (MELODIA[(i + dur) % 64] === -1 && dur < 8) dur++;
        nota(m, t, dur * COLCHEIA * 0.95, 0.1, 0.25, musica.ganho);
        nota(m - 12, t + 0.012, dur * COLCHEIA * 0.9, 0.035, 0.125, musica.ganho); // eco grave
      }
      var raiz = BAIXO[Math.floor(i / 8)];
      nota(raiz + (i % 2 ? 12 : 0), t, COLCHEIA * 0.85, 0.22, 'tri', musica.ganho);
      // bateria de ruído: chimbal em toda colcheia, bumbo no 1 e 5, caixa no 3 e 7
      var b = i % 8;
      ruidoEm('highpass', 7000, t, 0.03, 0.04);
      if (b === 0 || b === 4) { var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.1); env(g, t, 0.35, 0.003, 0.12); o.connect(g); g.connect(musica.ganho); o.start(t); o.stop(t + 0.15); }
      if (b === 2 || b === 6) ruidoEm('bandpass', 1900, t, 0.1, 0.16);
      musica.passo++; musica.prox += COLCHEIA;
    }
  }
  function ruidoEm(tipo, freq, t, dur, pico) {
    var s = fonteRuido(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = tipo; f.frequency.value = freq;
    env(g, t, pico, 0.002, dur);
    s.connect(f); f.connect(g); g.connect(musica.ganho);
    s.start(t, Math.random()); s.stop(t + dur + 0.03);
  }
  function aplicarMusica(vol) {
    if (!ok()) return;
    if (!musica.ganho) { musica.ganho = ctx.createGain(); musica.ganho.gain.value = 0.0001; musica.ganho.connect(master); }
    var g = musica.ganho.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(Math.max(g.value, 0.0001), t);
    g.linearRampToValueAtTime(musica.quer ? vol : 0.0001, t + 0.4);
    if (faixa.buf) {
      if (musica.quer && !faixa.fonte) tocarFaixa();
      if (!musica.quer && faixa.fonte) { faixa.fonte.stop(t + 0.5); faixa.fonte = null; }
      return;
    }
    if (musica.quer && !faixa.falhou) return; // ainda carregando: entra assim que chegar
    if (musica.quer && !musica.timer) {
      musica.passo = 0; musica.prox = t + 0.05;
      musica.timer = setInterval(agendar, 40);
    }
    if (!musica.quer && musica.timer) { var tm = musica.timer; musica.timer = null; setTimeout(function () { if (!musica.timer) clearInterval(tm); }, 500); }
  }
  var volMusica = 0.55;

  // murmúrio contínuo: ruído filtrado com modulação lenta de volume
  function criarTorcida() {
    var s = fonteRuido(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    var lfo = ctx.createOscillator(), lg = ctx.createGain(), base = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 0.5;
    g.gain.value = 0.0001;
    lfo.frequency.value = 0.18; lg.gain.value = 0.25;
    base.gain.value = 1;
    lfo.connect(lg); lg.connect(base.gain);
    s.connect(f); f.connect(base); base.connect(g); g.connect(master);
    s.start(0, Math.random()); lfo.start();
    return { ganho: g, fonte: s, lfo: lfo };
  }

  function aplicarTorcida() {
    if (!ok()) return;
    if (!torcidaNo) torcidaNo = criarTorcida();
    var t = ctx.currentTime, g = torcidaNo.ganho.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(g.value, 0.0001), t);
    g.linearRampToValueAtTime(torcidaQuer ? 0.16 : 0.0001, t + 0.8);
  }

  var Som = {
    ligar: function () {
      try {
        if (!ctx) {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          ctx = new AC();
          // compressor evita clipping; ganho master moderado
          comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -14; comp.ratio.value = 6;
          master = ctx.createGain();
          master.gain.value = 0.5;
          master.connect(comp); comp.connect(ctx.destination);
          bufRuido = criarRuido();
          carregarFaixa();
        }
        if (ctx.state === 'suspended') ctx.resume();
        if (torcidaQuer) aplicarTorcida();
        if (musica.quer) aplicarMusica(volMusica);
      } catch (e) { /* áudio indisponível: segue mudo */ }
    },

    tocar: function (nome) {
      if (!ok() || !efeitos[nome]) return;
      try {
        if (ctx.state === 'suspended') ctx.resume();
        efeitos[nome](ctx.currentTime + 0.01);
      } catch (e) { /* ignora */ }
    },

    // musica(true|false, volume 0..1): trilha em loop
    musica: function (ligada, vol) {
      musica.quer = !!ligada;
      if (vol !== undefined) volMusica = vol;
      try { aplicarMusica(volMusica); } catch (e) { /* ignora */ }
    },

    torcida: function (ligada) {
      torcidaQuer = !!ligada;
      try { aplicarTorcida(); } catch (e) { /* ignora */ }
    }
  };

  window.Som = Som;
})();
