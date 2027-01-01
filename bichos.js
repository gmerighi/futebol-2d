// Bichos do modo Bolinha: cachorros, robôs, chefe e dragão-pato. Só desenho, sem regra de jogo.
// Tudo olha para a direita, com os pés na origem (0, 0); quem chama espelha, posiciona e aumenta.
const Bichos = (function () {
  "use strict";
  const TINTA = "#1a1a1a", VOLTA = Math.PI * 2;

  // ---------- ferramentas ----------
  const cache = {};
  function tom(cor, k) { // k < 1 escurece, k > 1 clareia
    const chave = cor + k;
    if (cache[chave]) return cache[chave];
    const n = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16)).map((v) => Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)));
    return cache[chave] = `rgb(${n.join(",")})`;
  }
  // forma cheia com contorno; "dentro" pinta sombra e manchas sem passar da borda
  function massa(c, desenho, cor, linha = 3, dentro) {
    c.beginPath(); desenho(); c.fillStyle = cor; c.fill();
    if (dentro) { c.save(); c.beginPath(); desenho(); c.clip(); dentro(); c.restore(); }
    if (linha) { c.beginPath(); desenho(); c.lineWidth = linha; c.lineJoin = "round"; c.strokeStyle = TINTA; c.stroke(); }
  }
  const oval = (c, x, y, rx, ry, a = 0) => c.ellipse(x, y, rx, ry, a, 0, VOLTA);
  function mancha(c, cor, desenho) { c.fillStyle = cor; c.beginPath(); desenho(); c.fill(); }
  function risco(c, cor, larg, desenho) { c.strokeStyle = cor; c.lineWidth = larg; c.lineCap = c.lineJoin = "round"; c.beginPath(); desenho(); c.stroke(); }
  // contorno em tufos: n pontas em volta da elipse. fundo é quanto entra entre um tufo e outro; ponta 0 é cacho redondo, 1 é bico
  function tufos(c, x, y, rx, ry, n, fundo, ponta, giro = 0) {
    for (let i = 0; i <= n; i++) {
      const a = giro + i / n * VOLTA, px = x + Math.cos(a) * rx * (1 - fundo), py = y + Math.sin(a) * ry * (1 - fundo);
      if (!i) { c.moveTo(px, py); continue; }
      const m = a - VOLTA / n * (ponta ? 0.35 : 0.5), k = 1 + fundo * (ponta ? 1 : 0.9), qx = x + Math.cos(m) * rx * k, qy = y + Math.sin(m) * ry * k;
      if (ponta) { c.lineTo(qx, qy); c.lineTo(px, py); } else c.quadraticCurveTo(qx, qy, px, py);
    }
    c.closePath();
  }
  function chama(c, x, y, alt, larg, t, semente = 0, giro = 0) {
    const b = Math.sin(t * 11 + semente * 2.1) * larg * 0.22, h = alt * (1 + Math.sin(t * 17 + semente) * 0.12);
    c.save(); c.translate(x, y); c.rotate(giro);
    const gota = (k) => { c.moveTo(-larg / 2 * k, 0); c.bezierCurveTo(-larg * 0.7 * k, -h * 0.45 * k, -larg * 0.1 * k + b, -h * 0.5 * k, b * 1.4, -h * k); c.bezierCurveTo(larg * 0.2 * k + b, -h * 0.6 * k, larg * 0.75 * k, -h * 0.4 * k, larg / 2 * k, 0); c.quadraticCurveTo(0, larg * 0.4 * k, -larg / 2 * k, 0); };
    massa(c, () => gota(1), "#e2461a", 2.5);
    mancha(c, "#f98a1c", () => gota(0.72)); mancha(c, "#ffe066", () => gota(0.42));
    c.restore();
  }
  // gota d'água com a ponta para cima: o que a chama é para o fogo
  function gota(c, x, y, alt, larg, t, semente = 0, giro = 0) {
    const b = Math.sin(t * 7 + semente * 2.1) * larg * 0.16, h = alt * (1 + Math.sin(t * 9 + semente) * 0.08);
    c.save(); c.translate(x, y); c.rotate(giro);
    massa(c, () => { c.moveTo(b, -h); c.bezierCurveTo(larg * 0.15, -h * 0.65, larg * 0.62, -h * 0.4, larg / 2, -h * 0.1); c.quadraticCurveTo(0, larg * 0.45, -larg / 2, -h * 0.1); c.bezierCurveTo(-larg * 0.62, -h * 0.4, -larg * 0.15, -h * 0.65, b, -h); c.closePath(); }, "#8ad4fb", 2.5);
    mancha(c, "#ffffff", () => oval(c, -larg * 0.16, -h * 0.28, larg * 0.11, h * 0.14, 0.3));
    c.restore();
  }
  function faisca(c, x, y, r, cor) { mancha(c, cor, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * VOLTA, k = i % 2 ? r * 0.35 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); }); }
  function raiozinho(c, x, y, k, giro) {
    c.save(); c.translate(x, y); c.rotate(giro); c.scale(k, k);
    massa(c, () => { c.moveTo(2, -10); c.lineTo(-6, 2); c.lineTo(-1, 2); c.lineTo(-3, 10); c.lineTo(6, -3); c.lineTo(1, -3); c.closePath(); }, "#ffffff", 2.2);
    c.restore();
  }

  // ---------- cachorros ----------
  // orelha: longa, caida, dobrada, empe, morcego, pompom · rabo: pluma, fino, enrolado, pompom, toco
  // marca: sela, pintas, mascara, shihtzu (preto e branco, com laço), olho · pelo: liso, tufo (comprido) ou cacho · perna e corpo: comprimento; foc: tamanho do focinho
  const RACAS = {
    bolinha: { cor: "#fbfaf5", claro: "#ffffff", orelha: "#ddd8ca", tipo: "longa", rabo: "pluma", pelo: "tufo", perna: 11, corpo: 1, foc: 0.9, barba: true },
    caramelo: { cor: "#d38a3f", claro: "#f6d9ae", orelha: "#a8652a", tipo: "dobrada", rabo: "fino", perna: 17, corpo: 1, foc: 1.1 },
    salsicha: { cor: "#7a4526", claro: "#c98a50", orelha: "#573019", tipo: "caida", rabo: "fino", perna: 8, corpo: 1.42, foc: 1.25 },
    dalmata: { cor: "#ffffff", claro: "#ffffff", orelha: "#2b2b2f", tipo: "caida", rabo: "fino", marca: "pintas", perna: 18, corpo: 1.02, foc: 1.1 },
    poodle: { cor: "#f3b6c4", claro: "#fbdde4", orelha: "#e795a9", tipo: "pompom", rabo: "pompom", pelo: "cacho", perna: 15, corpo: 0.9, foc: 0.95 },
    pug: { cor: "#e5c18c", claro: "#f3ddb8", orelha: "#38302d", tipo: "dobrada", rabo: "enrolado", marca: "mascara", perna: 10, corpo: 0.95, foc: 0.75 },
    husky: { cor: "#69788a", claro: "#ffffff", orelha: "#4b5968", tipo: "empe", rabo: "pluma", marca: "husky", perna: 16, corpo: 1.05, foc: 1.05, olho: "#4db4ea" },
    beagle: { cor: "#ffffff", claro: "#ffffff", orelha: "#a55e2b", tipo: "caida", rabo: "fino", marca: "sela", perna: 13, corpo: 1.02, foc: 1.05 },
    buldogue: { cor: "#4a4d56", claro: "#8d919c", orelha: "#383a42", tipo: "morcego", rabo: "toco", perna: 10, corpo: 0.98, foc: 0.75 },
    golden: { cor: "#eeb558", claro: "#fbe0a8", orelha: "#cf8f35", tipo: "caida", rabo: "pluma", pelo: "tufo", perna: 15, corpo: 1.08, foc: 1.1 },
    shihtzu: { cor: "#fbfaf5", claro: "#ffffff", orelha: "#37323a", tipo: "longa", rabo: "pluma", pelo: "tufo", marca: "shihtzu", perna: 9, corpo: 0.9, foc: 0.78, barba: true, olho: "#8a5226" },
  };
  // o Bolinha de cada elemento: mesmas medidas, outro pelo
  const ELEMENTOS = {
    fogo: { cor: "#ff9a2e", claro: "#ffe08a", orelha: "#e2461a", olho: "#7a1408", bandana: "#7a1408" },
    agua: { cor: "#55b9f3", claro: "#d3f1ff", orelha: "#2481d0", olho: "#0c3c78", bandana: "#ffffff" },
    gelo: { cor: "#dff5ff", claro: "#ffffff", orelha: "#8fd0f0", olho: "#2f7fb5", bandana: "#2f7fb5" },
    raio: { cor: "#ffdc2e", claro: "#fff6b8", orelha: "#f0a90c", olho: "#5a3a00", bandana: "#6d3bd1" },
    pedra: { cor: "#9a948c", claro: "#c9c3b8", orelha: "#6f6a64", olho: "#2f2b28", bandana: "#4f9a43" },
  };

  function rabo(c, r, cor, x, y, t, corre, el) {
    const abana = Math.sin(t * (corre ? 16 : 9)) * 0.32;
    c.save(); c.translate(x, y); c.rotate(-0.5 + abana);
    if (el === "fogo") chama(c, -4, 3, 32, 19, t, 4, -0.75);
    else if (el === "agua") massa(c, () => { c.moveTo(4, 5); c.bezierCurveTo(-10, 8, -26, -2, -22, -18); c.bezierCurveTo(-20, -27, -8, -26, -9, -18); c.bezierCurveTo(-14, -20, -14, -10, 5, -6); c.closePath(); }, cor, 3, () => mancha(c, "rgba(255,255,255,0.45)", () => oval(c, -17, -14, 3, 7)));
    else if (el === "gelo") for (const [a, h] of [[-1.25, 24], [-0.75, 30], [-0.25, 22]]) { c.save(); c.rotate(a); massa(c, () => { c.moveTo(-5, 2); c.lineTo(-3, -h * 0.7); c.lineTo(0, -h); c.lineTo(4, -h * 0.66); c.lineTo(5, 2); c.closePath(); }, "#bfe9fb", 2.6); c.restore(); }
    else if (el === "raio") massa(c, () => { c.moveTo(4, -5); c.lineTo(-9, -10); c.lineTo(-7, -17); c.lineTo(-24, -30); c.lineTo(-16, -14); c.lineTo(-19, -7); c.lineTo(2, 6); c.closePath(); }, cor, 2.8);
    else if (el === "pedra") { massa(c, () => { c.moveTo(3, 5); c.lineTo(-8, 5); c.lineTo(-13, -3); c.lineTo(-7, -10); c.lineTo(3, -7); c.closePath(); }, cor, 2.8); massa(c, () => { c.moveTo(-11, -3); c.lineTo(-19, -7); c.lineTo(-19, -16); c.lineTo(-10, -19); c.lineTo(-5, -11); c.closePath(); }, tom(cor, 1.15), 2.8); }
    else if (r.rabo === "pluma") massa(c, () => { c.moveTo(5, 5); c.quadraticCurveTo(-9, 9, -17, -1); c.lineTo(-22, -3); c.lineTo(-21, -10); c.lineTo(-27, -15); c.quadraticCurveTo(-19, -29, -10, -23); c.quadraticCurveTo(-13, -10, 5, -7); c.closePath(); }, r.marca === "husky" ? cor : cor, 3, () => mancha(c, r.marca === "husky" ? "#ffffff" : tom(cor, 0.9), () => oval(c, r.marca === "husky" ? -19 : -5, r.marca === "husky" ? -21 : 4, 11, 7)));
    else if (r.rabo === "enrolado") { risco(c, TINTA, 12, () => { c.moveTo(2, 0); c.quadraticCurveTo(-12, -2, -9, -12); c.quadraticCurveTo(-4, -19, 1, -11); }); risco(c, cor, 6.5, () => { c.moveTo(2, 0); c.quadraticCurveTo(-12, -2, -9, -12); c.quadraticCurveTo(-4, -19, 1, -11); }); }
    else if (r.rabo === "pompom") { risco(c, TINTA, 9, () => { c.moveTo(2, 0); c.lineTo(-8, -10); }); risco(c, cor, 4, () => { c.moveTo(2, 0); c.lineTo(-8, -10); }); massa(c, () => tufos(c, -12, -16, 10, 10, 8, 0.12, 0), cor, 2.8); }
    else if (r.rabo === "toco") massa(c, () => oval(c, -3, -2, 7, 6), cor, 2.8);
    else { const linha = () => { c.moveTo(3, 1); c.quadraticCurveTo(-13, 0, -17, -20); }; risco(c, TINTA, 11.5, linha); risco(c, r.marca === "sela" ? "#2f2a2a" : cor, 6, linha); if (r.marca === "sela") risco(c, "#ffffff", 6, () => { c.moveTo(-16.2, -14); c.lineTo(-17, -20); }); }
    c.restore();
  }

  function perna(c, x, y, comp, a, cor, pe, larg) {
    c.save(); c.translate(x, y); c.rotate(a);
    massa(c, () => c.roundRect(-larg / 2, -5, larg, comp + 5, larg / 2), cor, 2.8);
    massa(c, () => c.ellipse(2.2, comp, larg * 0.72, 4.6, 0, 0, VOLTA), pe, 2.8);
    c.restore();
  }

  function orelha(c, r, cor, frente, balanco, el) { // no lado de cá (frente) ou no de lá, com a origem no alto da cabeça
    const x = frente ? -11 : 11, s = frente ? -1 : 1;
    c.save(); c.translate(x, -11); c.rotate(s * -0.05 + balanco * s);
    const sombra = () => mancha(c, tom(cor, 0.86), () => oval(c, -s * 6, 20, 7, 22));
    if (el === "gelo") massa(c, () => { c.moveTo(-6, 0); c.lineTo(-9 + s * 3, 17); c.lineTo(s * 4, 32); c.lineTo(8 + s * 3, 15); c.lineTo(6, 0); c.closePath(); }, cor, 3, () => mancha(c, "rgba(255,255,255,0.55)", () => { c.moveTo(-2, 0); c.lineTo(s * 4 - 2, 26); c.lineTo(-7, 14); }));
    else if (el === "raio") massa(c, () => { c.moveTo(-6, 0); c.lineTo(s * 10 - 5, 9); c.lineTo(s * 5 - 6, 13); c.lineTo(s * 13, 28); c.lineTo(s * 4 + 6, 15); c.lineTo(s * 9 + 4, 10); c.lineTo(6, -2); c.closePath(); }, cor, 3);
    else if (el === "pedra") massa(c, () => { c.moveTo(-6, -2); c.lineTo(-8 + s * 3, 12); c.lineTo(-4 + s * 4, 25); c.lineTo(6 + s * 4, 23); c.lineTo(8 + s * 2, 8); c.lineTo(5, -3); c.closePath(); }, cor, 3, sombra);
    else if (r.tipo === "longa") massa(c, () => { c.moveTo(-6, -2); c.bezierCurveTo(-10 + s * 4, 8, -10 + s * 4, 20, -8 + s * 4, 27); c.lineTo(-3 + s * 4, 24); c.lineTo(s * 5, 31); c.lineTo(4 + s * 4, 24); c.lineTo(9 + s * 4, 26); c.bezierCurveTo(10 + s * 4, 16, 10 + s * 2, 6, 6, -2); c.closePath(); }, cor, 3, () => { sombra(); for (const k of [-3, 2]) risco(c, tom(cor, 0.8), 1.6, () => { c.moveTo(k, 6); c.quadraticCurveTo(k + s * 3, 14, k + s * 4, 22); }); });
    else if (r.tipo === "caida") massa(c, () => { c.moveTo(-6, -2); c.bezierCurveTo(-13 + s * 5, 8, -10 + s * 5, 25, s * 5, 26); c.bezierCurveTo(10 + s * 5, 25, 11 + s * 3, 8, 6, -2); c.closePath(); }, cor, 3, sombra);
    else if (r.tipo === "dobrada") massa(c, () => { c.moveTo(-7, 3); c.quadraticCurveTo(-8 + s * 2, -13, s * 4, -12); c.quadraticCurveTo(s * 17, -7, s * 16, 7); c.quadraticCurveTo(s * 8, 5, 6, 0); c.closePath(); }, cor, 3, () => mancha(c, tom(cor, 0.82), () => oval(c, s * 13, 6, 7, 8)));
    else if (r.tipo === "pompom") massa(c, () => tufos(c, s * 6, 11, 12, 15, 9, 0.12, 0), cor, 3, () => mancha(c, tom(cor, 0.9), () => oval(c, s * 3, 21, 13, 8)));
    else { const g = r.tipo === "morcego"; massa(c, () => { c.moveTo(-8, 4); c.quadraticCurveTo(-7 + s * 2, g ? -14 : -12, s * 5, g ? -21 : -20); c.quadraticCurveTo(g ? 11 + s * 3 : 8 + s, -10, 8, 3); c.closePath(); }, cor, 3, () => mancha(c, r.tipo === "morcego" ? "#e8a0a8" : "#f3c8c8", () => { c.moveTo(-4, 4); c.quadraticCurveTo(-3, -8, s * 4, -14); c.quadraticCurveTo(6, -6, 4, 4); })); }
    c.restore();
  }

  function laco(c, x, y, k = 1) {
    for (const s of [-1, 1]) massa(c, () => { c.moveTo(x, y); c.quadraticCurveTo(x + s * 5 * k, y - 8 * k, x + s * 11 * k, y - 5 * k); c.quadraticCurveTo(x + s * 9 * k, y, x + s * 11 * k, y + 5 * k); c.quadraticCurveTo(x + s * 5 * k, y + 6 * k, x, y); c.closePath(); }, "#f43f5e", 2.2);
    massa(c, () => oval(c, x, y, 3 * k, 3.2 * k), "#fda4af", 2);
  }

  function olhos(c, r, humor, pisca) {
    const fio = r.marca === "shihtzu" ? "#ffffff" : TINTA; // fechado, o olho some na máscara preta
    for (const [x, k] of [[-4, 1], [11, 0.94]]) {
      if (humor === "tonto") { risco(c, fio, 2.6, () => { c.moveTo(x - 3.4, -5.4); c.lineTo(x + 3.4, 1.4); c.moveTo(x + 3.4, -5.4); c.lineTo(x - 3.4, 1.4); }); continue; }
      if (humor === "festa" || pisca) { risco(c, fio, 2.6, () => { c.moveTo(x - 4, -1); c.quadraticCurveTo(x, humor === "festa" ? -7 : 2, x + 4, -1); }); continue; }
      mancha(c, TINTA, () => oval(c, x, -2, 4.4 * k, 5.6 * k));
      if (r.olho) mancha(c, r.olho, () => oval(c, x + 0.4, -1.6, 3 * k, 4 * k)), mancha(c, TINTA, () => oval(c, x + 0.6, -1.6, 1.7 * k, 2.4 * k));
      mancha(c, "#ffffff", () => oval(c, x + 1.4, -4.2, 1.7, 2)); mancha(c, "rgba(255,255,255,0.7)", () => oval(c, x - 1.4, 0.6, 0.9, 0.9));
    }
    if (humor === "bravo") risco(c, TINTA, 2.8, () => { c.moveTo(-9, -10); c.lineTo(-1, -7.4); c.moveTo(15.5, -9.6); c.lineTo(8, -7.4); });
  }

  // o: { raca, elemento, t, fase, corre 0 a 1, chute 0 a 1, humor, bandana, gorro(x, y, larg, linha) }
  function cachorro(c, o) {
    const el = o.elemento, r = el ? { ...RACAS.bolinha, ...ELEMENTOS[el] } : RACAS[o.raca] || RACAS.bolinha;
    const { t = 0, fase = 0, corre = 0, chute = 0 } = o, cor = r.cor, pl = r.perna, comprido = 21 * r.corpo;
    const liso = !r.pelo || el === "agua" || el === "pedra", yc = -(pl + 12), xc = -14, frente = xc + comprido - 5, tras = xc - comprido + 6;
    const galope = Math.sin(fase) * corre, sobe = Math.sin(fase * 2) * 1.6 * corre;
    c.save(); c.lineCap = "round";
    // atrás: rabo e pernas do lado de lá
    rabo(c, r, r.marca === "shihtzu" ? r.orelha : cor, xc - comprido + 3, yc - 5 + sobe, t, corre > 0.3, el);
    const escura = tom(r.marca === "pintas" || r.marca === "sela" ? "#ffffff" : cor, 0.82), pe = tom(r.claro, 0.88);
    perna(c, frente + 5, yc + 8, pl - 1, -galope * 0.95, escura, pe, 9); perna(c, tras + 6, yc + 8, pl - 1, galope * 0.95, escura, pe, 9);
    // corpo
    const corpo = () => el === "pedra" ? poligono(c, xc, yc + sobe, comprido + 1, 14.5, 9, 0.1) : liso ? oval(c, xc, yc + sobe, comprido, 14) : tufos(c, xc, yc + 1 + sobe, comprido + 1, 15.5, r.pelo === "cacho" ? 11 : 15, 0.09, r.pelo === "cacho" ? 0 : 1, 0.3);
    massa(c, corpo, cor, 3, () => {
      if (r.marca === "sela") mancha(c, "#2f2a2a", () => oval(c, xc - 5, yc - 7 + sobe, comprido * 0.8, 11)), mancha(c, "#a55e2b", () => oval(c, tras - 1, yc + 1, 9, 9));
      if (r.marca === "pintas") for (const [x, y, k] of [[-17, -5, 4], [-7, -9, 3], [-3, 2, 3.6], [-24, 3, 3], [-29, -6, 3.2], [-12, 5, 2.4]]) mancha(c, "#2b2b2f", () => oval(c, x, yc + y + sobe, k, k * 0.86));
      if (r.marca === "shihtzu") mancha(c, r.orelha, () => { oval(c, xc - 9, yc - 8 + sobe, comprido * 0.62, 13); });
      if (r.marca === "husky" || (r.claro !== cor && !r.marca && liso)) mancha(c, r.claro, () => oval(c, xc + 8, yc + 12 + sobe, comprido * 1.05, 8.5));
      mancha(c, "rgba(40,30,60,0.13)", () => c.rect(xc - 60, yc + 6 + sobe, 120, 30));
      mancha(c, "rgba(255,255,255,0.35)", () => oval(c, xc - 4, yc - 10 + sobe, comprido * 0.6, 3));
      if (el === "pedra") risco(c, "#5d5852", 2, () => { c.moveTo(-28, yc - 8); c.lineTo(-22, yc); c.lineTo(-25, yc + 7); c.moveTo(-10, yc - 13); c.lineTo(-7, yc - 5); c.lineTo(-13, yc + 1); });
      if (el === "agua") { const w = yc + 1 + Math.sin(t * 5) * 1.5; mancha(c, "rgba(24,110,190,0.4)", () => { c.moveTo(xc - 40, w); for (let i = 0; i < 6; i++) c.quadraticCurveTo(xc - 34 + i * 14, w + (i % 2 ? 5 : -5), xc - 27 + i * 14, w); c.lineTo(xc + 60, yc + 30); c.lineTo(xc - 40, yc + 30); }); for (let i = 0; i < 3; i++) { const s = (t * 0.6 + i * 0.37) % 1; risco(c, "rgba(255,255,255,0.8)", 1.4, () => oval(c, xc - 10 + i * 9, yc + 11 - s * 20, 1.8 + i * 0.4, 1.8 + i * 0.4)); } }
    });
    if (r.pelo === "tufo" && liso === false && el !== "gelo") for (const x of [-7, 2, 9]) risco(c, tom(cor, 0.8), 1.7, () => { c.moveTo(xc + x - 5, yc - 3 + sobe); c.quadraticCurveTo(xc + x - 3, yc + 4, xc + x - 7, yc + 8 + sobe); });
    // costas do elemento
    if (el === "fogo") for (const [x, h, i] of [[-27, 15, 1], [-17, 20, 2], [-7, 17, 3]]) chama(c, x, yc - 10 + sobe, h, 12, t, i, -0.45);
    if (el === "agua") for (const [x, h, i] of [[-27, 17, 1], [-17, 23, 2], [-7, 19, 3]]) gota(c, x, yc - 10 + sobe, h, 12, t, i, -0.55); // a crista nas costas
    if (el === "gelo") for (const [x, h, a] of [[-28, 14, -0.6], [-18, 19, -0.35], [-8, 15, -0.2]]) { c.save(); c.translate(x, yc - 10 + sobe); c.rotate(a); massa(c, () => { c.moveTo(-5, 3); c.lineTo(-2, -h); c.lineTo(5, 3); c.closePath(); }, "#a9e0f7", 2.6, () => mancha(c, "#ffffff", () => { c.moveTo(-5, 3); c.lineTo(-2, -h); c.lineTo(-1, 3); })); c.restore(); }
    if (el === "pedra") for (const [x, k] of [[-25, 4.5], [-14, 6], [-3, 4.5]]) massa(c, () => poligono(c, x, yc - 12 + sobe, k * 1.5, k, 6, 0.14), x === -14 ? "#6fb35a" : tom(cor, 0.86), 2.6);
    // pernas do lado de cá: na hora do chute a da frente vai até a bola
    const mexe = chute || typeof o.pata === "number", bate = typeof o.pata === "number" ? o.pata : chute < 0.35 ? 0.7 : -1.15;
    perna(c, tras - 1, yc + 9, pl, -galope * 0.95, r.marca === "sela" || r.marca === "pintas" ? "#ffffff" : cor, r.claro, 10);
    perna(c, frente, yc + 9, pl, mexe ? bate : galope * 0.95, r.marca === "sela" || r.marca === "pintas" ? "#ffffff" : cor, r.claro, 10);
    // bandana do time
    const lenco = o.bandana || r.bandana || "#2563eb";
    massa(c, () => { c.moveTo(frente - 13, yc - 11 + sobe); c.quadraticCurveTo(frente + 1, yc - 3 + sobe, frente + 12, yc - 9 + sobe); c.lineTo(frente + 8, yc + 1 + sobe); c.lineTo(frente - 2 + Math.sin(t * 8) * corre * 2, yc + 10 + sobe); c.closePath(); }, lenco, 2.8, () => { mancha(c, "rgba(255,255,255,0.75)", () => { oval(c, frente - 4, yc - 1 + sobe, 1.6, 1.6); oval(c, frente + 3, yc + 1 + sobe, 1.6, 1.6); }); });
    // cabeça
    const R = 18.5, balanca = Math.sin(t * 2.2) * 0.04 + Math.sin(fase * 2 + 0.6) * 0.07 * corre;
    c.translate(10, yc - 22 + sobe * 1.4); c.rotate(balanca - (o.humor === "festa" ? 0.12 : 0));
    const solta = Math.sin(t * 3) * 0.05 + Math.sin(fase * 2) * 0.28 * corre, atras = r.tipo !== "longa" && r.tipo !== "caida" && r.tipo !== "pompom";
    orelha(c, r, tom(r.orelha, 0.86), false, solta, el);
    if (atras) orelha(c, r, r.orelha, true, solta, el);
    if (el === "fogo") for (const [x, h, a, i] of [[-12, 17, -0.55, 5], [-3, 25, -0.15, 6], [7, 19, 0.3, 7]]) chama(c, x, -12, h, 14, t, i, a);
    if (el === "raio") massa(c, () => { c.moveTo(-14, -9); c.lineTo(-19, -23); c.lineTo(-8, -18); c.lineTo(-6, -32); c.lineTo(3, -19); c.lineTo(12, -28); c.lineTo(12, -9); c.closePath(); }, cor, 3);
    if (el === "gelo") for (const [x, h, a] of [[-9, 13, -0.4], [0, 20, 0], [9, 13, 0.4]]) { c.save(); c.translate(x, -14); c.rotate(a); massa(c, () => { c.moveTo(-5.5, 4); c.lineTo(0, -h); c.lineTo(5.5, 4); c.closePath(); }, "#a9e0f7", 2.6, () => mancha(c, "#ffffff", () => { c.moveTo(-5.5, 4); c.lineTo(0, -h); c.lineTo(-0.5, 4); })); c.restore(); }
    if (el === "agua") for (const [x, h, a, i] of [[-12, 18, -0.6, 5], [11, 17, 0.5, 7]]) gota(c, x, -12, h, 11, t, i, a);
    if (el === "agua") massa(c, () => { c.moveTo(-9, -13); c.bezierCurveTo(-15, -30, 2, -38, 12, -28); c.bezierCurveTo(5, -30, 1, -25, 8, -13); c.closePath(); }, "#8ad4fb", 3, () => mancha(c, "rgba(255,255,255,0.7)", () => oval(c, -5, -24, 2.2, 6, 0.3)));
    const cabeca = () => el === "pedra" ? poligono(c, 0, 0, R + 1.5, R, 8, 0.06) : r.pelo === "cacho" ? oval(c, 0, 1, R - 0.5, R - 1) : r.pelo && !liso ? tufos(c, 0, 0, R + 1.6, R + 0.8, 17, 0.06, 1, 0.1) : oval(c, 0, 0, R + 0.5, R - 0.5);
    massa(c, cabeca, r.marca === "sela" ? "#b56a33" : cor, 3, () => {
      if (r.marca === "sela") mancha(c, "#ffffff", () => { c.moveTo(1, -20); c.quadraticCurveTo(6, -6, 1, 4); c.lineTo(-7, 22); c.lineTo(26, 22); c.lineTo(20, 5); c.quadraticCurveTo(9, 0, 7, -20); });
      if (r.marca === "husky") mancha(c, "#ffffff", () => { oval(c, -4, 0, 8, 8); oval(c, 12, 0, 7.5, 8); }), mancha(c, "#ffffff", () => oval(c, 4, 13, 19, 11));
      if (r.marca === "shihtzu") mancha(c, r.orelha, () => { oval(c, -10, -3, 11.5, 13, 0.25); oval(c, 17, -3, 9.5, 12, -0.2); });
      if (r.marca === "mascara") mancha(c, "#38302d", () => { oval(c, 5, 9, 12.5, 10.5); oval(c, -5, -1, 6.5, 7); oval(c, 12, -1, 6, 7); });
      if (r.marca === "pintas") { mancha(c, "#2b2b2f", () => { oval(c, 11.5, -2, 7, 8.5); }); mancha(c, "#2b2b2f", () => { oval(c, -9, -11, 2.6, 2.2); }); mancha(c, "#2b2b2f", () => { oval(c, -12, 7, 2, 2); }); }
      if (!r.marca && liso) mancha(c, r.claro, () => oval(c, 5, 11, 13, 9));
      mancha(c, "rgba(40,30,60,0.10)", () => { c.rect(-24, -24, 10, 48); });
      if (el === "pedra") risco(c, "#5d5852", 2, () => { c.moveTo(-12, -14); c.lineTo(-8, -9); c.lineTo(-11, -5); c.moveTo(16, -12); c.lineTo(13, -9); });
    });
    // pelo do alto da cabeça
    if (r.pelo === "cacho") massa(c, () => tufos(c, 0, -14, 15, 11, 9, 0.13, 0), cor, 3, () => mancha(c, "rgba(255,255,255,0.4)", () => oval(c, -3, -19, 7, 3)));
    if (r.marca === "shihtzu") { if (!o.gorro) { // rabinho de cavalo no alto da cabeça
      massa(c, () => { c.moveTo(0, -19); c.quadraticCurveTo(-3, -29, -13, -27); c.quadraticCurveTo(-18, -25, -18, -17); c.quadraticCurveTo(-13, -22, -9, -20); c.quadraticCurveTo(-5, -20, 0, -19); c.closePath(); }, r.orelha, 2.6);
      massa(c, () => { c.moveTo(5, -19); c.quadraticCurveTo(8, -29, 18, -27); c.quadraticCurveTo(23, -25, 23, -17); c.quadraticCurveTo(18, -22, 14, -20); c.quadraticCurveTo(10, -20, 5, -19); c.closePath(); }, r.orelha, 2.6);
      massa(c, () => { c.moveTo(-1, -19); c.quadraticCurveTo(-7, -27, -5, -32); c.quadraticCurveTo(-1, -31, 1, -28); c.quadraticCurveTo(3, -35, 8, -34); c.quadraticCurveTo(7, -30, 8, -28); c.quadraticCurveTo(11, -30, 13, -29); c.quadraticCurveTo(11, -23, 6, -19); c.closePath(); }, "#ffffff", 2.6);
      laco(c, 2.5, -18, 0.85);
    } } else if (r.barba && !el) massa(c, () => { c.moveTo(-14, -9); c.quadraticCurveTo(-13, -21, -6, -20); c.quadraticCurveTo(-4, -28, 1, -21); c.quadraticCurveTo(6, -28, 8, -20); c.quadraticCurveTo(16, -19, 16, -9); c.quadraticCurveTo(12, -13, 9, -9); c.quadraticCurveTo(6, -14, 3, -9.5); c.quadraticCurveTo(-1, -14, -4, -9); c.quadraticCurveTo(-9, -14, -14, -9); c.closePath(); }, "#ffffff", 2.6, () => mancha(c, "rgba(120,110,90,0.14)", () => c.rect(-20, -13, 40, 6)));
    if (!atras) orelha(c, r, r.orelha, true, solta, el);
    olhos(c, r, o.humor, (t + (o.pisca || 0)) % 3.4 < 0.12);
    mancha(c, "rgba(240,110,120,0.35)", () => { oval(c, -10, 6, 3.6, 2.4); });
    // focinho, língua e nariz
    const f = r.foc, arfa = o.humor === "festa" ? 11 : 6 + corre * 3 + Math.sin(t * 9) * 1.6;
    if (o.humor !== "bravo") massa(c, () => c.roundRect(3.4, 10 + 2 * f, 6.8, arfa, 3.4), "#fb7185", 2.4, () => risco(c, "#c5304f", 1.2, () => { c.moveTo(6.8, 11); c.lineTo(6.8, 9 + arfa * 0.8); }));
    const boca = r.marca === "mascara" ? "#4a403c" : r.claro;
    if (r.barba && !liso) massa(c, () => { c.moveTo(-4, 6); c.quadraticCurveTo(1, 1, 7, 4); c.quadraticCurveTo(13, 1, 18, 6); c.lineTo(20, 13); c.lineTo(15, 12); c.lineTo(13, 17); c.lineTo(8.5, 12.5); c.lineTo(6.5, 13); c.lineTo(1, 17); c.lineTo(-0.5, 12.5); c.lineTo(-6, 13); c.closePath(); }, boca, 2.6);
    else massa(c, () => { oval(c, 7, 7.5, 10.5 * f, 6.8 * Math.sqrt(f)); }, boca, 2.6);
    risco(c, TINTA, 2, () => { c.moveTo(8, 6); c.lineTo(8, 8.5); c.quadraticCurveTo(5, 12, 1.5, 9.5); c.moveTo(8, 8.5); c.quadraticCurveTo(11, 12, 14, 9.5); });
    massa(c, () => oval(c, 8.6, 3.6, 4.4, 3.2), el === "gelo" ? "#2f7fb5" : "#26201f", 1.6); mancha(c, "rgba(255,255,255,0.8)", () => oval(c, 7.6, 2.6, 1.3, 0.8));
    if (o.gorro) o.gorro(-1, -13, 36, 7);
    if (el === "raio") for (let i = 0; i < 3; i++) if (Math.sin(t * 13 + i * 2.3) > 0) raiozinho(c, [-34, 25, -20][i], [2, -14, -26][i], 0.75, [0.4, -0.3, -0.8][i]);
    if (el === "gelo") for (let i = 0; i < 3; i++) { const s = (t * 0.35 + i / 3) % 1; c.globalAlpha = 1 - s; faisca(c, -34 + i * 22, -20 + s * 40, 4, "#ffffff"); c.globalAlpha = 1; }
    if (el === "agua") for (let i = 0; i < 2; i++) { const s = (t * 0.8 + i / 2) % 1; mancha(c, "#8ad4fb", () => oval(c, -26 - i * 7, 8 + s * 26, 2.6, 3.6 * (1 - s * 0.5))); }
    c.restore();
    return -(yc - 22 - R - (atras || el ? 14 : 8)); // altura, para o nome ficar em cima
  }
  function poligono(c, x, y, rx, ry, n, treme) {
    for (let i = 0; i < n; i++) { const a = (i + 0.35) / n * VOLTA, k = 1 + ((i * 37 % 10) / 10 - 0.5) * 2 * treme; c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); }
    c.closePath();
  }

  // de cima: a cabeça vai na frente
  function cachorroDeCima(c, o) {
    const el = o.elemento, r = el ? { ...RACAS.bolinha, ...ELEMENTOS[el] } : RACAS[o.raca] || RACAS.bolinha, { t = 0, fase = 0, corre = 0 } = o, comp = 23 * r.corpo, anda = Math.sin(fase) * corre;
    c.save(); c.lineCap = "round";
    for (const [x, y, s] of [[9, 10, 1], [9, -10, -1], [-comp + 5, 10, -1], [-comp + 5, -10, 1]]) massa(c, () => oval(c, x + s * anda * 8, y, 7, 4.6), r.claro, 2.4);
    c.save(); c.translate(-comp, 0); c.rotate(Math.sin(t * 12) * 0.5);
    if (el === "fogo") chama(c, 2, 0, 24, 14, t, 1, -Math.PI / 2); else if (el === "agua") gota(c, 0, 0, 26, 15, t, 1, -Math.PI / 2); else massa(c, () => oval(c, -9, 0, 12, r.rabo === "pluma" ? 6 : 3.6), r.marca === "shihtzu" ? r.orelha : r.cor, 2.6);
    c.restore();
    massa(c, () => r.pelo && el !== "agua" ? tufos(c, -5, 0, comp + 1, 14.5, 14, 0.08, r.pelo === "cacho" ? 0 : 1) : oval(c, -5, 0, comp, 13), r.cor, 3, () => {
      if (r.marca === "sela") mancha(c, "#2f2a2a", () => oval(c, -9, 0, comp * 0.7, 11));
      if (r.marca === "shihtzu") mancha(c, r.orelha, () => oval(c, -14, 0, comp * 0.55, 13));
      if (r.marca === "pintas") for (const [x, y] of [[-20, 5], [-12, -5], [-3, 6], [-24, -4], [2, -4]]) mancha(c, "#2b2b2f", () => oval(c, x, y, 3.2, 2.8));
      mancha(c, "rgba(255,255,255,0.35)", () => oval(c, -6, -5, comp * 0.6, 3));
    });
    if (el === "fogo") for (let i = 0; i < 3; i++) chama(c, -2 - i * 9, 0, 17, 11, t, i, -Math.PI / 2);
    if (el === "agua") for (let i = 0; i < 3; i++) gota(c, -2 - i * 9, 0, 18, 11, t, i, -Math.PI / 2);
    massa(c, () => c.roundRect(6, -11, 7, 22, 3.5), o.bandana || r.bandana || "#2563eb", 2.4);
    massa(c, () => oval(c, 32, 0, 9 * r.foc, 6.6), r.marca === "mascara" ? "#4a403c" : r.claro, 2.6);
    massa(c, () => oval(c, 20, 0, 14.5, 14.5), r.marca === "sela" ? "#b56a33" : r.cor);
    for (const s of [-1, 1]) massa(c, () => oval(c, 16 - Math.sin(fase * 2) * corre * 2, s * 14, 10, 5.4, s * 0.45), r.orelha, 2.6);
    if (r.marca === "shihtzu") { c.save(); c.translate(17, 0); c.rotate(Math.PI / 2); laco(c, 0, 0, 0.9); c.restore(); }
    mancha(c, TINTA, () => { oval(c, 38 * (0.62 + r.foc * 0.38), 0, 3, 3.2); });
    mancha(c, TINTA, () => oval(c, 28, -6, 2, 2.4)); mancha(c, TINTA, () => oval(c, 28, 6, 2, 2.4));
    c.restore();
  }

  // ---------- robôs ----------
  const LATAS = [{ cor: "#9fb0bf", luz: "#ff4d3d", detalhe: "#f07a1c" }, { cor: "#c9a94e", luz: "#ff4d3d", detalhe: "#5a4a3a" }, { cor: "#7f8f7a", luz: "#ffcf3d", detalhe: "#d23a2a" }];
  // o: { tipo 0 a 2, t, fase, corre, chute, humor }
  function robo(c, o) {
    const l = LATAS[o.tipo % 3], { t = 0, fase = 0, corre = 0, chute = 0 } = o, anda = Math.sin(fase) * corre, treme = Math.sin(t * 24 + o.tipo) * 0.4;
    c.save(); c.lineCap = "round";
    const brilho = (x, y, w, h) => { mancha(c, "rgba(255,255,255,0.4)", () => c.roundRect(x, y, w, h, 2)); };
    let base = -15;
    if (o.tipo % 3 === 0) { // duas pernas
      for (const s of [1, -1]) { c.save(); c.translate(-2 + s * 7, -17); c.rotate(s < 0 && chute ? (chute < 0.35 ? 0.6 : -1.1) : s * anda * 0.8); massa(c, () => c.roundRect(-3.5, 0, 7, 13, 3), "#5b6672", 2.6); massa(c, () => c.roundRect(-6, 10, 15, 7, 3), tom(l.cor, s > 0 ? 0.8 : 1), 2.6); c.restore(); }
    } else if (o.tipo % 3 === 1) { // esteira
      base = -16; massa(c, () => c.roundRect(-23, -16, 44, 16, 8), "#3c4048", 3);
      for (const x of [-14, -1, 12]) { massa(c, () => oval(c, x, -8, 5, 5), "#8a929c", 2.2); risco(c, TINTA, 1.6, () => { const a = fase * 1.5; c.moveTo(x - Math.cos(a) * 4, -8 - Math.sin(a) * 4); c.lineTo(x + Math.cos(a) * 4, -8 + Math.sin(a) * 4); }); }
    } else { // roda só
      massa(c, () => oval(c, -1, -10, 11, 11), "#3c4048", 3); massa(c, () => oval(c, -1, -10, 4.5, 4.5), "#b9c1ca", 2.2);
      risco(c, "#b9c1ca", 2, () => { for (let i = 0; i < 3; i++) { const a = fase * 1.5 + i * VOLTA / 3; c.moveTo(-1 + Math.cos(a) * 5, -10 + Math.sin(a) * 5); c.lineTo(-1 + Math.cos(a) * 8.5, -10 + Math.sin(a) * 8.5); } }); base = -19;
    }
    const y = base + treme;
    // boia de pato na cintura: a metade de trás antes do tronco, a da frente depois
    const boia = (de, ate) => { for (const [cor, larg] of [[TINTA, 13], ["#ffd21f", 8]]) risco(c, cor, larg, () => c.ellipse(-1, y - 4, 22, 7.5, 0, de, ate)); };
    if (o.agua) boia(Math.PI, VOLTA);
    // braço de lá, tronco, braço de cá
    const braco = (x, cor, a) => { c.save(); c.translate(x, y - 20); c.rotate(a); massa(c, () => c.roundRect(-3, 0, 6, 15, 3), "#5b6672", 2.4); massa(c, () => { c.arc(0, 17, 6, 0.6, Math.PI - 0.6, true); c.lineTo(-2, 17); c.lineTo(2, 17); c.closePath(); }, cor, 2.4); c.restore(); };
    braco(13, tom(l.cor, 0.8), -0.5 - anda * 0.6);
    massa(c, () => c.roundRect(-17, y - 25, 33, 27, 7), l.cor, 3, () => { mancha(c, "rgba(0,0,0,0.16)", () => c.rect(-20, y - 7, 40, 12)); brilho(-13, y - 22, 16, 3.5); });
    massa(c, () => c.roundRect(-1, y - 17, 12, 10, 3), "#2b2f36", 2.2); mancha(c, Math.sin(t * 6 + o.tipo) > 0 ? l.luz : tom(l.luz, 0.6), () => oval(c, 5, y - 12, 3, 3));
    for (const x of [-12, -7]) mancha(c, tom(l.cor, 0.6), () => oval(c, x, y - 3, 1.5, 1.5));
    if (o.agua) {
      boia(0, Math.PI);
      risco(c, "rgba(255,255,255,0.8)", 2, () => c.ellipse(-1, y - 5, 21, 7, 0, 1.9, 2.7));
      massa(c, () => oval(c, 21, y - 12, 7.5, 7), "#ffd21f", 2.4); massa(c, () => { c.moveTo(27, y - 13); c.lineTo(35, y - 10); c.lineTo(27, y - 8); c.closePath(); }, "#f98a1c", 2.2); mancha(c, TINTA, () => oval(c, 23, y - 14, 1.6, 1.9));
    }
    braco(-13, l.cor, 0.35 + anda * 0.6);
    // cabeça
    c.translate(2, y - 26); c.rotate(anda * 0.05 + (o.humor === "tonto" ? Math.sin(t * 14) * 0.25 : 0));
    risco(c, TINTA, 4.5, () => { c.moveTo(-6, -20); c.lineTo(-9 - corre * 3, -31); }); risco(c, "#b9c1ca", 1.8, () => { c.moveTo(-6, -20); c.lineTo(-9 - corre * 3, -31); });
    massa(c, () => oval(c, -9 - corre * 3, -33, 4, 4), l.luz, 2.4);
    massa(c, () => c.roundRect(-19, -23, 38, 24, 9), l.cor, 3, () => { mancha(c, "rgba(0,0,0,0.13)", () => c.rect(-20, -5, 42, 10)); brilho(-14, -20.5, 20, 3.4); });
    massa(c, () => c.roundRect(-8, -16, 27, 11, 5.5), "#20242b", 2.6);
    if (o.humor === "tonto") risco(c, l.luz, 2.2, () => { for (const x of [-1, 11]) { c.moveTo(x - 3, -13.5); c.lineTo(x + 3, -7.5); c.moveTo(x + 3, -13.5); c.lineTo(x - 3, -7.5); } });
    else { mancha(c, l.luz, () => { c.moveTo(-5, -14); c.lineTo(3, -11.5); c.lineTo(3, -7.5); c.lineTo(-4, -7.5); c.closePath(); }); mancha(c, l.luz, () => { c.moveTo(16, -14); c.lineTo(8, -11.5); c.lineTo(8, -7.5); c.lineTo(15, -7.5); c.closePath(); }); }
    massa(c, () => oval(c, -14, -10, 4.4, 5.6), l.detalhe, 2.4);
    if (o.agua) { // óculos de mergulho por cima do visor, com a lente clara para os olhos aparecerem
      risco(c, TINTA, 5.5, () => { c.moveTo(-19, -11); c.lineTo(-8, -11); }); risco(c, "#1663b5", 3, () => { c.moveTo(-19, -11); c.lineTo(-8, -11); });
      for (const x of [-1, 11.5]) { mancha(c, "rgba(150,225,255,0.38)", () => oval(c, x, -10.5, 6.6, 6.8)); for (const [cor, larg] of [[TINTA, 4.6], ["#1e9be0", 2.4]]) risco(c, cor, larg, () => oval(c, x, -10.5, 6.6, 6.8)); risco(c, "#ffffff", 1.5, () => c.arc(x, -10.5, 4, 3.6, 4.6)); }
    }
    c.restore();
    return 78;
  }
  function roboDeCima(c, o) {
    const l = LATAS[o.tipo % 3], { t = 0, fase = 0, corre = 0 } = o, anda = Math.sin(fase) * corre;
    c.save();
    for (const s of [-1, 1]) massa(c, () => c.roundRect(-12 + s * anda * 6, s * 12 - 5, 24, 10, 5), "#3c4048", 2.6);
    for (const s of [-1, 1]) massa(c, () => c.roundRect(4 - s * anda * 5, s * 19 - 3.5, 15, 7, 3.5), tom(l.cor, 0.8), 2.4);
    massa(c, () => c.roundRect(-15, -17, 29, 34, 8), l.cor, 3, () => mancha(c, "rgba(255,255,255,0.35)", () => c.rect(-11, -14, 5, 28)));
    massa(c, () => c.roundRect(-9, -13, 25, 26, 8), tom(l.cor, 1.2), 3); massa(c, () => c.roundRect(10, -9, 7, 18, 3), "#20242b", 2.4);
    mancha(c, l.luz, () => { oval(c, 14, -5, 2, 2.6); }); mancha(c, l.luz, () => { oval(c, 14, 5, 2, 2.6); });
    massa(c, () => oval(c, -3, 0, 4, 4), Math.sin(t * 6) > 0 ? l.luz : tom(l.luz, 0.6), 2.2);
    if (o.agua) { // boia em volta, cabeça do pato de lado, e as lentes dos óculos
      for (const [cor, larg] of [[TINTA, 13], ["#ffd21f", 8]]) risco(c, cor, larg, () => oval(c, -3, 0, 19, 21));
      massa(c, () => oval(c, 11, 22, 7, 7), "#ffd21f", 2.4); massa(c, () => { c.moveTo(16, 19); c.lineTo(25, 22); c.lineTo(16, 26); c.closePath(); }, "#f98a1c", 2.2); mancha(c, TINTA, () => oval(c, 12, 20, 1.7, 1.7));
      for (const s of [-1, 1]) { mancha(c, "rgba(150,225,255,0.5)", () => oval(c, 14, s * 5.5, 4.6, 5)); for (const [cor, larg] of [[TINTA, 4], ["#1e9be0", 2]]) risco(c, cor, larg, () => oval(c, 14, s * 5.5, 4.6, 5)); }
    }
    c.restore();
  }

  // ---------- chefe de água: robô-aquário ----------
  const PETROLEO = "#1d6673", LATAO = "#d3a046", CIANO = "#5ff2ff";
  // peixinho laranja, com o centro na origem, olhando para onde "lado" aponta
  function peixe(c, x, y, lado, t, tonto, k = 1) {
    c.save(); c.translate(x, y); c.scale(lado * k, k);
    const rabinho = Math.sin(t * (tonto ? 18 : 9)) * 3.5;
    massa(c, () => { c.moveTo(-9, 0); c.lineTo(-19, -8 + rabinho); c.quadraticCurveTo(-15, rabinho * 0.5, -19, 8 + rabinho); c.closePath(); }, "#ff7a12", 2.4);
    massa(c, () => { c.moveTo(-4, -8); c.quadraticCurveTo(1, -16, 7, -8); c.closePath(); }, "#ff7a12", 2.2);
    massa(c, () => oval(c, 1, 0, 13, 9.5), "#ff9a1f", 2.6, () => mancha(c, "#ffd27a", () => oval(c, 3, 7, 11, 5)));
    massa(c, () => oval(c, 6, -2, 4.8, 5), "#ffffff", 1.8);
    if (tonto) risco(c, TINTA, 1.8, () => { c.moveTo(3.4, -4.6); c.lineTo(8.6, 0.6); c.moveTo(8.6, -4.6); c.lineTo(3.4, 0.6); });
    else mancha(c, TINTA, () => oval(c, 7.2, -1.8, 2.4, 2.8));
    risco(c, TINTA, 1.6, () => { c.moveTo(10, 4); c.quadraticCurveTo(12, 5.5, 13.4, 3.4); });
    c.restore();
  }
  // o vidro cheio d'água com o peixe nadando; "forma" desenha o contorno, (x, y) é o meio e rx, ry o tamanho
  function aquario(c, forma, x, y, rx, ry, t, tonto) {
    massa(c, forma, "#d6f4ff", 0, () => {
      const onda = tonto ? 9 : 2.8, nivel = y - ry * 0.55, inclina = Math.sin(t * (tonto ? 10 : 2.6)) * (tonto ? 11 : 3);
      mancha(c, "#2f9fd8", () => { c.moveTo(x - rx - 2, nivel + inclina); c.quadraticCurveTo(x - rx * 0.5, nivel + inclina - onda * 2, x, nivel); c.quadraticCurveTo(x + rx * 0.5, nivel - inclina + onda * 2, x + rx + 2, nivel - inclina); c.lineTo(x + rx + 2, y + ry + 2); c.lineTo(x - rx - 2, y + ry + 2); c.closePath(); });
      for (let i = 0; i < 3; i++) { const s = (t * 0.55 + i * 0.34) % 1; risco(c, "rgba(255,255,255,0.85)", 1.4, () => oval(c, x - rx * 0.55 + i * rx * 0.55, y + ry - s * ry * 1.4, 2 + i * 0.5, 2 + i * 0.5)); }
      const vai = Math.sin(t * 1.7);
      peixe(c, x + vai * (rx - 17), y + ry * 0.2 + Math.sin(t * 3.4) * (tonto ? 8 : 2.5), Math.cos(t * 1.7) >= 0 ? 1 : -1, t, tonto);
    });
    for (const [cor, larg] of [[TINTA, 8], [LATAO, 4]]) { c.beginPath(); forma(); c.lineWidth = larg; c.lineJoin = "round"; c.strokeStyle = cor; c.stroke(); }
    risco(c, "rgba(255,255,255,0.8)", 3, () => { c.moveTo(x - rx + 6, y + ry * 0.15); c.quadraticCurveTo(x - rx + 6, y - ry + 7, x - rx * 0.25, y - ry + 6); });
  }
  // esguicho: gotas saindo em arco da boca do cano, na direção "a"
  function esguicho(c, x, y, a, t, semente) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(1.3, 1.3);
    gota(c, 0, 0, 17, 13, t, semente);
    for (let i = 0; i < 3; i++) { const s = (t * 1.5 + i / 3 + semente * 0.17) % 1; mancha(c, "#8ad4fb", () => oval(c, -s * 20 + Math.sin(i * 2.4) * 3, -15 - s * 22 + s * s * 20, 3.6 * (1 - s * 0.5), 4.4 * (1 - s * 0.5))); }
    c.restore();
  }
  // braço de mangueira: gomos até a luva grande
  function mangueira(c, comp) {
    risco(c, TINTA, 17, () => { c.moveTo(0, 0); c.lineTo(0, comp); });
    risco(c, "#2b8a96", 11, () => { c.moveTo(0, 0); c.lineTo(0, comp); });
    for (let y = 6; y < comp; y += 7) risco(c, TINTA, 2.2, () => { c.moveTo(-6.5, y); c.quadraticCurveTo(0, y + 3, 6.5, y); });
  }
  function chefeAgua(c, o) {
    const { t = 0, fase = 0, corre = 0, abre = 0 } = o, anda = Math.sin(fase) * corre, tonto = o.humor === "tonto";
    c.save(); c.lineCap = "round";
    for (const s of [1, -1]) { c.save(); c.translate(s * 15 - 2, -28); c.rotate(s * anda * 0.4); massa(c, () => c.roundRect(-8, 0, 16, 20, 5), tom(PETROLEO, 0.75), 3); massa(c, () => c.roundRect(-12, 16, 28, 13, 5), s > 0 ? tom(LATAO, 0.82) : LATAO, 3.2); c.restore(); }
    // canos nas costas, soltando água
    esguicho(c, -41, -118, -0.6, t, 1); esguicho(c, -18, -128, -0.12, t, 5);
    for (const [x, y, a] of [[-38, -113, -0.55], [-18, -121, -0.1]]) { c.save(); c.translate(x, y); c.rotate(a); massa(c, () => c.roundRect(-7, -2, 14, 36, 3), tom(LATAO, 0.85), 3); massa(c, () => c.roundRect(-11, -9, 22, 10, 4), LATAO, 3); c.restore(); }
    const braco = (x, a, cor) => { c.save(); c.translate(x, -76); c.rotate(a); mangueira(c, 30); massa(c, () => c.roundRect(-11, 27, 22, 8, 3), LATAO, 2.8); massa(c, () => { c.moveTo(-11, 36); c.bezierCurveTo(-18, 62, 18, 62, 11, 36); c.closePath(); }, cor, 3.2, () => mancha(c, "rgba(255,255,255,0.3)", () => oval(c, -6, 42, 3, 7, 0.3))); massa(c, () => oval(c, x > 0 ? -12 : 12, 43, 5, 8, x > 0 ? 0.5 : -0.5), cor, 2.8); c.restore(); };
    const alto = abre * 2.2;
    braco(30, -0.55 - alto - anda * 0.15, "#c9432f");
    massa(c, () => { c.moveTo(-34, -78); c.quadraticCurveTo(-34, -92, -20, -92); c.lineTo(24, -92); c.quadraticCurveTo(38, -92, 38, -78); c.lineTo(32, -34); c.quadraticCurveTo(30, -24, 20, -24); c.lineTo(-18, -24); c.quadraticCurveTo(-28, -24, -30, -34); c.closePath(); }, PETROLEO, 3.6, () => { mancha(c, "rgba(0,0,0,0.2)", () => c.rect(-40, -40, 90, 20)); mancha(c, "rgba(255,255,255,0.22)", () => c.roundRect(-28, -88, 34, 5, 2.5)); });
    massa(c, () => c.roundRect(-22, -30, 46, 8, 4), LATAO, 2.8); // cinto
    // barriga de vidro
    aquario(c, () => c.roundRect(-22, -82, 52, 48, 19), 4, -58, 26, 24, t, tonto);
    for (const [x, y] of [[-28, -80], [-26, -36], [33, -80], [28, -36]]) mancha(c, LATAO, () => oval(c, x, y, 3, 3));
    braco(-31, 0.55 + alto + anda * 0.15, "#e2563b");
    // cabeça: capacete redondo de mergulho
    c.translate(8, -92 + Math.sin(t * 3)); c.rotate(tonto ? Math.sin(t * 12) * 0.2 : 0);
    massa(c, () => c.roundRect(-20, -8, 42, 12, 5), tom(LATAO, 0.82), 3);
    massa(c, () => c.roundRect(-6, -53, 14, 9, 3), tom(LATAO, 0.82), 2.8); risco(c, TINTA, 4, () => { c.moveTo(-10, -53); c.lineTo(12, -53); });
    massa(c, () => oval(c, 1, -25, 23, 23), LATAO, 3.6, () => { mancha(c, "rgba(0,0,0,0.16)", () => oval(c, -4, -4, 26, 12)); mancha(c, "rgba(255,255,255,0.4)", () => oval(c, -9, -40, 9, 4, -0.5)); });
    massa(c, () => oval(c, -16, -23, 5, 7), tom(LATAO, 0.78), 2.6);
    massa(c, () => oval(c, 6, -23, 16, 15), "#0e2b3a", 3, () => mancha(c, "rgba(255,255,255,0.18)", () => oval(c, 0, -33, 9, 3, -0.5)));
    if (tonto) risco(c, CIANO, 3.2, () => { for (const x of [-1, 13]) { c.moveTo(x - 4, -27); c.lineTo(x + 4, -19); c.moveTo(x + 4, -27); c.lineTo(x - 4, -19); } });
    else for (const [a, b] of [[-7, 4], [20, 9]]) massa(c, () => { c.moveTo(a, -29); c.lineTo(b, -23); c.lineTo(b, -17); c.lineTo(a + (a < 0 ? 2 : -2), -17); c.closePath(); }, CIANO, 2);
    for (const x of [-4, 16]) mancha(c, TINTA, () => oval(c, x, -6, 1.8, 1.8));
    c.restore();
    return 142;
  }
  function chefeAguaDeCima(c, o) {
    const { t = 0, abre = 0 } = o, tonto = o.humor === "tonto";
    c.save(); c.lineCap = "round";
    for (const s of [-1, 1]) {
      c.save(); c.translate(abre * 6, s * 26); c.rotate(s > 0 ? 0 : Math.PI); mangueira(c, 22 + abre * 8); c.restore();
      massa(c, () => oval(c, abre * 10, s * (56 + abre * 8), 13, 12), "#e2563b", 3);
      massa(c, () => oval(c, 10 + abre * 10, s * (48 + abre * 8), 6, 5), "#e2563b", 2.6);
    }
    massa(c, () => c.roundRect(-27, -33, 48, 66, 16), PETROLEO, 3.6, () => mancha(c, "rgba(255,255,255,0.18)", () => c.rect(-22, -29, 6, 58)));
    for (const s of [-1, 1]) { esguicho(c, -30, s * 23, -Math.PI / 2 - s * 0.3, t, s + 2); massa(c, () => oval(c, -23, s * 23, 8, 8), LATAO, 3); mancha(c, "#0e2b3a", () => oval(c, -23, s * 23, 3.6, 3.6)); }
    aquario(c, () => oval(c, -7, 0, 22, 26), -7, 0, 22, 26, t, tonto);
    massa(c, () => oval(c, 26, 0, 12, 15), LATAO, 3.4, () => mancha(c, "rgba(255,255,255,0.35)", () => oval(c, 22, -8, 5, 3.5)));
    massa(c, () => oval(c, 31, 0, 6.5, 11), "#0e2b3a", 2.6);
    for (const s of [-1, 1]) mancha(c, CIANO, () => oval(c, 32.5, s * 4.6, 2.6, 3.6));
    c.restore();
  }

  // chefe de fogo: fornalha com braços compridos. o: { t, fase, corre, abre 0 a 1 (mergulho), humor }
  function chefe(c, o) {
    if (o.agua) return chefeAgua(c, o);
    const { t = 0, fase = 0, corre = 0, abre = 0 } = o, anda = Math.sin(fase) * corre, aco = "#4b4653", quente = 0.5 + Math.sin(t * 5) * 0.5;
    c.save(); c.lineCap = "round";
    for (const s of [1, -1]) { c.save(); c.translate(s * 15 - 2, -28); c.rotate(s * anda * 0.4); massa(c, () => c.roundRect(-8, 0, 16, 20, 5), "#38343f", 3); massa(c, () => c.roundRect(-12, 16, 28, 13, 5), s > 0 ? tom(aco, 0.85) : aco, 3.2); c.restore(); }
    chama(c, -25, -92, 30, 18, t, 1, -0.15); chama(c, -10, -100, 24, 15, t, 5, 0);
    for (const [x, y] of [[-25, -92], [-10, -100]]) massa(c, () => c.roundRect(x - 9, y - 1, 18, 22, 3), "#38343f", 3);
    const braco = (x, a, cor) => { c.save(); c.translate(x, -76); c.rotate(a); massa(c, () => c.roundRect(-6, 0, 12, 34, 6), "#38343f", 3); massa(c, () => c.roundRect(-10, 26, 20, 22, 7), cor, 3.2, () => mancha(c, "rgba(255,140,40,0.55)", () => c.rect(-10, 30, 20, 5))); for (const k of [-7, 0, 7]) massa(c, () => c.roundRect(k - 3, 45, 6, 12, 3), cor, 2.6); c.restore(); };
    const alto = abre * 2.2;
    braco(30, -0.55 - alto - anda * 0.15, tom(aco, 0.85));
    massa(c, () => { c.moveTo(-34, -78); c.quadraticCurveTo(-34, -92, -20, -92); c.lineTo(24, -92); c.quadraticCurveTo(38, -92, 38, -78); c.lineTo(32, -34); c.quadraticCurveTo(30, -24, 20, -24); c.lineTo(-18, -24); c.quadraticCurveTo(-28, -24, -30, -34); c.closePath(); }, aco, 3.6, () => { mancha(c, "rgba(0,0,0,0.2)", () => c.rect(-40, -46, 90, 26)); mancha(c, "rgba(255,255,255,0.22)", () => c.roundRect(-28, -88, 34, 5, 2.5)); });
    // boca da fornalha
    massa(c, () => c.roundRect(-13, -66, 42, 30, 12), "#1f1a20", 3.4, () => { mancha(c, `rgba(255,${110 + quente * 60 | 0},30,0.9)`, () => c.rect(-14, -46, 46, 14)); for (const [x, h, i] of [[-6, 20, 1], [4, 27, 2], [14, 23, 3], [23, 18, 4]]) chama(c, x, -34, h, 13, t, i); });
    risco(c, TINTA, 5, () => { for (const x of [-1, 8, 17]) { c.moveTo(x, -64); c.lineTo(x, -38); } }); risco(c, "#6b6574", 2.2, () => { for (const x of [-1, 8, 17]) { c.moveTo(x, -64); c.lineTo(x, -38); } });
    for (const [x, y] of [[-26, -80], [-22, -32], [30, -80], [26, -32]]) mancha(c, "#8c8597", () => oval(c, x, y, 2.4, 2.4));
    braco(-29, 0.45 + alto + anda * 0.15, aco);
    // cabeça
    c.translate(10, -92 + Math.sin(t * 3)); c.rotate(o.humor === "tonto" ? Math.sin(t * 12) * 0.2 : 0);
    for (const s of [-1, 1]) massa(c, () => { c.moveTo(s * 14 - 5, -26); c.quadraticCurveTo(s * 24, -32, s * 25, -45); c.quadraticCurveTo(s * 12, -42, s * 14 + (s < 0 ? 9 : -7), -28); c.closePath(); }, "#f07a1c", 3);
    massa(c, () => c.roundRect(-22, -31, 46, 32, 10), tom(aco, 1.12), 3.4, () => { mancha(c, "rgba(0,0,0,0.18)", () => c.rect(-24, -9, 50, 12)); mancha(c, "rgba(255,255,255,0.25)", () => c.roundRect(-16, -28, 24, 4, 2)); });
    const luz = `rgb(255,${150 + quente * 70 | 0},40)`;
    if (o.humor === "tonto") risco(c, luz, 3.4, () => { for (const x of [-4, 14]) { c.moveTo(x - 4, -22); c.lineTo(x + 4, -14); c.moveTo(x + 4, -22); c.lineTo(x - 4, -14); } });
    else for (const [a, b] of [[-11, 3], [21, 8]]) massa(c, () => { c.moveTo(a, -24); c.lineTo(b, -19); c.lineTo(b, -13); c.lineTo(a + (a < 0 ? 2 : -2), -13); c.closePath(); }, luz, 2.6);
    massa(c, () => { c.moveTo(-8, -8); for (let i = 0; i < 6; i++) c.lineTo(-8 + (i + 0.5) * 5, i % 2 ? -8 : -4); c.lineTo(22, -8); c.lineTo(20, -2); c.lineTo(-6, -2); c.closePath(); }, luz, 2.2);
    c.restore();
    return 142;
  }
  function chefeDeCima(c, o) {
    if (o.agua) return chefeAguaDeCima(c, o);
    const { t = 0, abre = 0 } = o, aco = "#4b4653";
    c.save();
    for (const s of [-1, 1]) { massa(c, () => c.roundRect(-8 + abre * 6, s > 0 ? 20 : -50 - abre * 8, 16, 30 + abre * 8, 7), "#38343f", 3); massa(c, () => c.roundRect(-11 + abre * 8, s > 0 ? 40 + abre * 8 : -58 - abre * 8, 24, 18, 6), aco, 3); }
    massa(c, () => c.roundRect(-22, -30, 42, 60, 12), aco, 3.6, () => mancha(c, "rgba(255,255,255,0.18)", () => c.rect(-17, -26, 6, 52)));
    for (const s of [-1, 1]) { massa(c, () => oval(c, -15, s * 15, 9, 9), "#38343f", 3); chama(c, -13, s * 15, 26, 13, t, s + 2, -Math.PI / 2); }
    massa(c, () => c.roundRect(-8, -19, 32, 38, 10), tom(aco, 1.15), 3.4);
    for (const s of [-1, 1]) { massa(c, () => { c.moveTo(2, s * 18); c.lineTo(8, s * 32); c.lineTo(14, s * 17); c.closePath(); }, "#f07a1c", 2.8); mancha(c, "#ffb02e", () => oval(c, 18, s * 8, 3.4, 4.6)); }
    c.restore();
  }

  // ---------- dragão-pato ----------
  // voa com a origem no meio do corpo. o: { t, sopra 0 a 1 }
  function dragao(c, o) {
    const { t = 0, sopra = 0 } = o, bate = Math.sin(t * 9), verde = o.agua ? "#1c9aa6" : "#2f9e5b", asa = o.agua ? "#2f6fd6" : "#d8432b";
    c.save(); c.lineCap = "round"; c.translate(0, -bate * 4);
    const desenharAsa = (x, k, cor) => { c.save(); c.translate(x, -10); c.scale(1, -(0.35 + bate * 0.65) * k); massa(c, () => { c.moveTo(14, 0); c.quadraticCurveTo(10, 36, -14, 54); c.quadraticCurveTo(-14, 38, -24, 34); c.quadraticCurveTo(-28, 24, -40, 24); c.quadraticCurveTo(-34, 10, -16, 0); c.closePath(); }, cor, 3, () => risco(c, "rgba(0,0,0,0.35)", 2, () => { c.moveTo(6, 2); c.lineTo(-13, 50); c.moveTo(2, 2); c.lineTo(-38, 24); })); c.restore(); };
    desenharAsa(6, 0.9, tom(asa, 0.75));
    // cauda de dragão com ponta de flecha
    const cauda = () => { c.moveTo(-26, 2); c.bezierCurveTo(-46, 14, -50, -10, -66, -4 + bate * 4); };
    risco(c, TINTA, 15, cauda); risco(c, verde, 9, cauda);
    massa(c, () => { c.moveTo(-63, -13 + bate * 4); c.lineTo(-82, -8 + bate * 4); c.lineTo(-65, 6 + bate * 4); c.closePath(); }, asa, 3);
    // corpo de pato, barriga clara e espinhos
    for (const [x, y] of [[-26, -13], [-15, -18], [-3, -20]]) massa(c, () => { c.moveTo(x - 6, y + 4); c.lineTo(x - 5, y - 10); c.lineTo(x + 6, y + 2); c.closePath(); }, "#f5c518", 2.6);
    massa(c, () => { c.moveTo(-36, -4); c.quadraticCurveTo(-20, -20, 6, -17); c.quadraticCurveTo(30, -14, 28, 4); c.quadraticCurveTo(20, 22, -6, 20); c.quadraticCurveTo(-30, 17, -36, -4); c.closePath(); }, verde, 3.2, () => { mancha(c, "#f8e7b0", () => oval(c, 6, 18, 28, 12)); risco(c, "#d9bf74", 2, () => { for (const x of [-10, 0, 10, 20]) { c.moveTo(x, 8); c.lineTo(x + 2, 20); } }); mancha(c, "rgba(255,255,255,0.3)", () => oval(c, -6, -12, 18, 3)); });
    // pés de pato, para trás
    for (const [x, y] of [[-12, 19], [0, 20]]) { risco(c, TINTA, 6, () => { c.moveTo(x, y); c.lineTo(x - 7, y + 7); }); risco(c, "#f07a1c", 2.6, () => { c.moveTo(x, y); c.lineTo(x - 7, y + 7); }); massa(c, () => { c.moveTo(x - 5, y + 5); c.lineTo(x - 20, y + 5); c.lineTo(x - 16, y + 10); c.lineTo(x - 18, y + 15); c.lineTo(x - 6, y + 10); c.closePath(); }, "#f07a1c", 2.4); }
    // pescoço com o colar branco do pato
    massa(c, () => { c.moveTo(10, -10); c.quadraticCurveTo(20, -24, 18, -36); c.lineTo(38, -34); c.quadraticCurveTo(40, -12, 27, 4); c.closePath(); }, verde, 3, () => mancha(c, "#ffffff", () => { c.moveTo(10, -21); c.lineTo(44, -15); c.lineTo(44, -8); c.lineTo(8, -14); }));
    // cabeça
    c.save(); c.translate(30, -44); c.rotate(-sopra * 0.12);
    for (const [x, a] of [[-7, -0.5], [4, -0.15]]) { c.save(); c.translate(x, -13); c.rotate(a); massa(c, () => { c.moveTo(-4.5, 3); c.quadraticCurveTo(-6, -10, -10, -16); c.quadraticCurveTo(4, -13, 5, 3); c.closePath(); }, "#f8e7b0", 2.6); c.restore(); }
    massa(c, () => oval(c, 0, 0, 17, 16), o.agua ? "#147f8c" : "#1f8a4c", 3.2, () => mancha(c, "rgba(255,255,255,0.28)", () => oval(c, -3, -10, 9, 3.5)));
    const abre = sopra * 9;
    massa(c, () => { c.moveTo(9, 6); c.quadraticCurveTo(24, 6 + abre, 34, 7 + abre); c.quadraticCurveTo(32, 13 + abre, 10, 12); c.closePath(); }, "#d9680f", 2.8);
    massa(c, () => { c.moveTo(9, -4); c.quadraticCurveTo(20, -5, 27, 0); c.quadraticCurveTo(39, -1, 38, 5); c.quadraticCurveTo(26, 9, 9, 7); c.closePath(); }, "#f98a1c", 3, () => mancha(c, "rgba(255,255,255,0.4)", () => oval(c, 18, -1, 8, 1.8)));
    mancha(c, TINTA, () => oval(c, 20, 1, 1.6, 1.2));
    massa(c, () => oval(c, 4, -5, 5.6, 6.4), "#fff3b0", 2.4); mancha(c, TINTA, () => oval(c, 6, -4.6, 1.9, 4)); risco(c, TINTA, 3, () => { c.moveTo(-3, -12); c.lineTo(9, -10); });
    c.restore();
    desenharAsa(-4, 1, asa);
    c.restore();
  }

  // bola especial de cada elemento, com o centro na origem
  function bola(c, el, r, t) {
    const [cor, claro, escuro] = { fogo: ["#f07a1c", "#ffe066", "#c22a12"], agua: ["#38a5ea", "#d3f1ff", "#1663b5"], gelo: ["#bfe9fb", "#ffffff", "#5fb4dc"], raio: ["#ffdc2e", "#fff9c9", "#6d3bd1"], pedra: ["#9a948c", "#d6d0c5", "#5d5852"] }[el];
    c.save(); c.scale(r / 20, r / 20);
    const brilho = c.createRadialGradient(0, 0, 12, 0, 0, 38); brilho.addColorStop(0, claro); brilho.addColorStop(1, "rgba(255,255,255,0)");
    c.globalAlpha = 0.55 + Math.sin(t * 4) * 0.15; mancha(c, brilho, () => oval(c, 0, 0, 38, 38)); c.globalAlpha = 1;
    if (el === "fogo") for (const [x, h, a, i] of [[-10, 20, -0.35, 1], [0, 27, 0, 2], [10, 20, 0.35, 3]]) chama(c, x, -10, h, 15, t, i, a);
    massa(c, () => oval(c, 0, 0, 20, 20), cor, 3.4, () => {
      mancha(c, escuro, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * VOLTA - Math.PI / 2; c.lineTo(Math.cos(a) * 7.5, Math.sin(a) * 7.5); } c.closePath(); });
      for (let i = 0; i < 5; i++) { const a = i / 5 * VOLTA - Math.PI / 2; risco(c, escuro, 2.4, () => { c.moveTo(Math.cos(a) * 7.5, Math.sin(a) * 7.5); c.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); }); mancha(c, escuro, () => oval(c, Math.cos(a) * 20, Math.sin(a) * 20, 6.5, 6.5)); }
      mancha(c, "rgba(255,255,255,0.6)", () => oval(c, -7, -10, 6, 3.6, -0.6));
    });
    c.restore();
  }

  return { RACAS, ELEMENTOS, cachorro, cachorroDeCima, robo, roboDeCima, chefe, chefeDeCima, dragao, bola, chama };
})();
