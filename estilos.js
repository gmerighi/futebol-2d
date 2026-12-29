// Estilos do desenho: um filtro na placa de vídeo por cima do jogo pronto. O jogo continua desenhando em 2D; aqui só muda a aparência.
// Sem WebGL, ou aberto direto do disco (o navegador não deixa ler o canvas), tudo segue no desenho original.
const Estilos = (function () {
  "use strict";
  // cel: tamanho do quadradinho (ou do ponto) em medidas do mundo; menor: o mínimo em pixels da página, para aparecer no celular
  const lista = [
    { id: "original", nome: "Original" },
    { id: "videogame", nome: "Videogame", n: 1, cel: 2.6, menor: 1.6 },
    { id: "quadrinhos", nome: "Quadrinhos", n: 2, cel: 6, menor: 4 },
    { id: "blocos", nome: "Blocos", n: 3, cel: 5, menor: 3.4 },
    { id: "neon", nome: "Neon", n: 4, cel: 4, menor: 1 },
    { id: "lapis", nome: "Lápis", n: 5, cel: 4, menor: 1 },
  ];
  // cores das peças de montar
  const PECAS = [[242,245,245],[28,25,25],[205,40,40],[15,90,200],[70,150,52],[112,184,74],[95,185,235],[250,205,25],[235,170,128],[110,60,35],[105,105,105],[165,165,165],[240,120,30],[205,228,240],[60,45,70],[205,170,105]];
  const VERTICE = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";
  const FRAGMENTO = `
    precision highp float;
    uniform sampler2D jogo; uniform vec2 tam, origem; uniform float cel, un; uniform int estilo; uniform vec3 pecas[${PECAS.length}];
    vec3 cor(vec2 p) { return texture2D(jogo, clamp(p / tam, 0.001, 0.999)).rgb; }
    float luz(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
    vec3 media(vec2 c) { float q = cel * 0.25; return (cor(c + vec2(-q, -q)) + cor(c + vec2(q, -q)) + cor(c + vec2(-q, q)) + cor(c + vec2(q, q))) * 0.25; }
    float acaso(vec2 q) { return fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453); }
    // contorno e grama, para o neon e o lápis
    float risco(vec2 p, float r) { vec2 x = vec2(r, 0.0), y = vec2(0.0, r); return length(cor(p + x) - cor(p - x)) + length(cor(p + y) - cor(p - y)); }
    bool gramado(vec3 c) { return c.g > c.r * 1.12 && c.g > c.b * 1.45 && c.g > 0.3; }
    void main() {
      vec2 p = vec2(gl_FragCoord.x, tam.y - gl_FragCoord.y);
      vec2 g = (p - origem) / cel, dentro = fract(g), meio = (floor(g) + 0.5) * cel + origem;
      vec3 s;
      if (estilo == 1) {
        // quatro tons, como videogame portátil antigo
        vec3 c = media(meio); float l = luz(c);
        if (c.b > c.r * 1.7 && c.b > c.g * 1.5) l = min(l, 0.3);                                  // camisa azul: escura
        if (c.r > 0.45 && c.g < c.r * 0.42 && c.b < c.r * 0.45) l = 0.9;                         // camisa vermelha: clara, para não confundir os times
        s = l < 0.227 ? vec3(0.063, 0.188, 0.078) : l < 0.34 ? vec3(0.204, 0.408, 0.204) : l < 0.714 ? vec3(0.518, 0.675, 0.329) : vec3(0.886, 0.957, 0.745);
        float borda = 1.0 / cel; if (cel > 2.5 && (dentro.x < borda || dentro.y < borda)) s *= 0.94;
      } else if (estilo == 2) {
        // traço grosso, cor chapada e retícula; a grama vira papel amarelo
        vec3 c = cor(p); float r = 1.25 * un, escuro = luz(c);
        for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; escuro = min(escuro, luz(cor(p + r * vec2(cos(a), sin(a))))); }
        vec2 v = p - origem; v = vec2(v.x + v.y, v.x - v.y) * 0.7071; float ponto = length(fract(v / cel) - 0.5) * cel;
        bool grama = c.g > c.r * 1.12 && c.g > c.b * 1.45 && c.g > 0.3;
        if (grama) {
          float claro = luz((cor(p + vec2(9.0, 0.0) * un) + cor(p - vec2(9.0, 0.0) * un) + cor(p + vec2(0.0, 9.0) * un) + cor(p - vec2(0.0, 9.0) * un)) * 0.25);
          s = ponto < cel * clamp((0.68 - claro) * 2.2, 0.08, 0.34) ? vec3(0.98, 0.55, 0.16) : vec3(1.0, 0.84, 0.27);
        } else {
          float l = luz(c); s = clamp(mix(vec3(l), c, 1.35) * 1.06, 0.0, 1.0); s *= max(0.12, floor(l * 7.0 + 0.5) / 7.0) / max(l, 0.12);
          if (ponto < cel * clamp((0.9 - l) * 0.42, 0.0, 0.34)) s *= 0.78;
        }
        s = mix(vec3(0.07, 0.07, 0.11), s, smoothstep(0.15, 0.21, escuro));
      } else if (estilo == 4) {
        // campo escuro e contorno aceso, com o brilho em volta
        vec3 viva = cor(p); for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; vec3 q = cor(p + 2.6 * un * vec2(cos(a), sin(a))); if (!gramado(q) && dot(q, q) > dot(viva, viva) || gramado(viva)) viva = q; }
        if (gramado(viva)) viva = vec3(0.1, 0.9, 0.5);
        float l = luz(viva); viva = clamp(mix(vec3(l), viva, 2.2), 0.0, 1.0); if (max(viva.r, max(viva.g, viva.b)) - min(viva.r, min(viva.g, viva.b)) < 0.25) viva = vec3(0.35, 0.9, 1.0);
        viva /= max(0.35, max(viva.r, max(viva.g, viva.b)));
        float e = smoothstep(0.42, 0.85, risco(p, 0.9 * un)), brilho = 0.0;
        for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236, r = (mod(float(i), 3.0) + 1.0) * 2.3 * un; brilho += smoothstep(0.45, 0.95, risco(p + r * vec2(cos(a), sin(a)), 1.1 * un)); }
        s = vec3(0.035, 0.02, 0.09) + viva * brilho * 0.075 + mix(viva, vec3(1.0), 0.45) * e;
        vec3 chao = cor(p); // a lava queima: fica acesa por dentro, e não só no contorno
        if (chao.r > 0.8 && chao.g > 0.24 && chao.g < 0.7 && chao.b < 0.22) s += vec3(0.75, 0.24, 0.03) * chao.r;
      } else if (estilo == 5) {
        // papel, hachura de lápis de cor e contorno a grafite
        vec2 v = (p - origem) / un; vec3 c = cor(p); float po = acaso(v * 2.0), l = luz(c), e = smoothstep(0.28, 0.7, risco(p, 0.85 * un));
        s = vec3(0.97, 0.955, 0.915) - 0.03 * po; float h = abs(fract((v.x * 0.8 + v.y) / 3.6 + 0.12 * sin(v.x * 0.11)) - 0.5) * 2.0;
        float forca = gramado(c) ? 0.5 : 1.0; s = mix(s, clamp(mix(vec3(l), c, 1.45), 0.0, 1.0), smoothstep(0.25, 0.75, h) * forca * (0.65 + 0.35 * po) * (1.0 - smoothstep(0.86, 0.97, l)));
        s = mix(s, vec3(0.13, 0.13, 0.17), e * (0.7 + 0.3 * po));
      } else {
        // peças de montar: a cor mais próxima da caixa, com o pino e a luz de cada peça
        vec3 c = media(meio); float l = luz(c), melhor = 9.0; c = clamp(mix(vec3(l), c, 1.15), 0.0, 1.0); s = c;
        for (int i = 0; i < ${PECAS.length}; i++) { vec3 d = (c - pecas[i]) * vec3(0.9, 1.2, 0.8); float e = dot(d, d); if (e < melhor) { melhor = e; s = pecas[i]; } }
        vec2 q = dentro - 0.5; float d = length(q), b = 1.0 / cel, f = 1.0;
        if (dentro.x > 1.0 - b || dentro.y > 1.0 - b) f = 0.76; else if (dentro.x < b || dentro.y < b) f = 1.1;
        if (length(q - 0.09) < 0.35) f = 0.8;
        if (d < 0.32) f = d > 0.32 - 1.3 * b ? (q.x + q.y < 0.0 ? 1.22 : 0.92) : 1.05;
        s *= f;
      }
      gl_FragColor = vec4(s, 1.0);
    }`;
  const canvas = document.getElementById("estilo");
  let gl = null, onde = null, quebrado = false;
  function preparar() {
    gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
    if (!gl) return false;
    const prog = gl.createProgram();
    for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    onde = {}; for (const u of ["tam", "origem", "cel", "un", "estilo"]) onde[u] = gl.getUniformLocation(prog, u);
    gl.uniform3fv(gl.getUniformLocation(prog, "pecas"), new Float32Array(PECAS.flat().map((v) => v / 255)));
    return true;
  }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onde = null; });
  // fonte: canvas já desenhado; un: pixels de saída por medida do mundo; cel: tamanho do quadradinho em pixels; x e y: onde o mundo começa
  function aplicar(e, fonte, w, h, un, cel, x, y) {
    if (quebrado || (gl && gl.isContextLost())) return false;
    try {
      if (!onde && !preparar()) { quebrado = true; return false; }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, fonte);
      gl.uniform2f(onde.tam, w, h); gl.uniform2f(onde.origem, x, y); gl.uniform1f(onde.cel, cel); gl.uniform1f(onde.un, un); gl.uniform1i(onde.estilo, e.n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    } catch (erro) { quebrado = true; return false; }
  }
  return { lista, canvas, aplicar, get quebrado() { return quebrado; } };
})();
