"""Gera as imagens da landing a partir do próprio jogo.
Uso: uv run --with playwright python landing/gerar.py folhas|fotos|campos|natal|antes [pasta das versões antigas]"""
import base64, functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).resolve().parent
RAIZ, IMG = AQUI.parent, AQUI / "img"

http.server.ThreadingHTTPServer.request_queue_size = 64

def servir(pasta, natal=0, campo="estadio"):
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(pasta)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{s.server_port}/index.html?natal={natal}&campo={campo}#teste"

# abre as funções de desenho do jogo só para esta geração
EXTRA = """window.__arte = { elenco, animarMembros, desenharPessoa, desenharLuzia, desenharBolinha, desenharGol, luzia, bolinha, estado, VAO, bola, desenharBola,
  get fundo() { return fundo; }, usar(c) { ctx = c; }, calar() { rotulo = () => {}; desenharFala = () => {}; } };"""

FOLHAS = """() => {
  const A = __arte, LQ = 480, AQ = 440, saida = {};
  A.calar(); A.estado.tela = 'inicio';
  const folha = (n, l, a, f) => { const c = document.createElement('canvas'); c.width = n * l; c.height = a; const x = c.getContext('2d'); A.usar(x);
    for (let i = 0; i < n; i++) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.rect(i * l, 0, l, a); x.clip(); f(i, i * l, x); x.restore(); } return c.toDataURL('image/webp', .9); };
  const nomes = ['miguel', 'joao', 'guilherme', 'pai', 'matheus', 'paulo'], K = 320 / 96;
  A.elenco.forEach((p, j) => {
    const gol = p.papel === 'goleiro';
    // quadros: 0 parado, 1 a 8 correndo, 9 a 16 chute ou pulo, 17 festa
    saida[nomes[j]] = folha(18, LQ, AQ, (i, x0, x) => {
      Object.assign(p, { x: 0, y: 0, dir: 1, vx: 0, vy: 0, mergulho: 0, chuteT: 0, m: null }); A.estado.t = 0;
      const rodar = (t) => { for (let k = 0; k < Math.round(t * 240); k++) { if (p.mergulho > 0) p.mergulho -= 1 / 240; A.animarMembros(p, 1 / 240); } };
      if (i >= 1 && i <= 8) { p.vx = 230; const T = Math.PI * 2 / (4 + 230 * .045); rodar(T * 3 + T * (i - 1) / 8); }
      else if (i >= 9 && i <= 16) { rodar(.3); if (gol) p.mergulho = .5; else p.chuteT = .32; rodar((i - 8) * (gol ? .055 : .042)); }
      else { rodar(.3); if (i === 17) p.m.bracos.forEach((b, k) => { b.a = gol ? -1.2 + k * .3 : 2.5; }); }
      x.setTransform(K, 0, 0, K, x0 + 220, 405); A.desenharPessoa(p);
    });
  });
  A.luzia.fumaca = []; A.luzia.dir = 1;
  if (__teste.NATAL) {
    saida.noel = folha(8, 700, 310, (i, x0, x) => { A.estado.t = i * .0714; A.luzia.x = 0; A.luzia.y = 0; x.setTransform(2.4, 0, 0, 2.4, x0 + 196, 212); A.desenharLuzia(); });
    saida['bola-neve'] = folha(1, 256, 256, (i, x0, x) => { Object.assign(A.bola, { x: 0, y: 0, z: 30, giro: 0 }); x.setTransform(7.6, 0, 0, 7.6, 128, 128 + 44 * 7.6); A.desenharBola(); });
  } else saida.luzia = folha(8, 520, 320, (i, x0, x) => { A.estado.t = i * .157; A.luzia.x = 0; A.luzia.y = 0; x.setTransform(3, 0, 0, 3, x0 + 260, 215); A.desenharLuzia(); });
  Object.assign(A.bolinha, { x: 0, y: 0 });
  saida.bolinha = folha(8, 260, 260, (i, x0, x) => { A.estado.t = i * .262; x.setTransform(3, 0, 0, 3, x0 + 130, 225); A.desenharBolinha(); });
  return saida; }"""

LIMPO = "#tela-cheia,#dica,#voltar,#stick{display:none!important}*{transition:none!important}"
SEM = LIMPO + "#chute,#passe,#drible{display:none!important}"
INI = """window.requestAnimationFrame=()=>0;window.semear=s=>{Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}};semear(5);"""

def pagina(b, pasta, css, gancho=False, ini=INI, natal=0, campo="estadio"):
    pg = b.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
    pg.on("pageerror", lambda e: print("ERRO", e))
    pg.add_init_script(ini)
    # a versão mais antiga do jogo expõe menos coisas no gancho de teste
    velho = 'window.__teste = { estado, bola, azul, vermelho, gVermelho };'
    js = (pasta / "jogo.js").read_text()
    if velho in js:
        js = js.replace(velho, "window.__teste = { estado, bola, azul, vermelho, gAzul, gVermelho, todos, comecar, desenhar, atualizar };")
        pg.route("**/jogo.js", lambda r: r.fulfill(body=js, content_type="text/javascript"))
    if gancho:
        i = js.rindex("})();")
        pg.route("**/jogo.js", lambda r: r.fulfill(body=js[:i] + EXTRA + js[i:], content_type="text/javascript"))
    pg.goto(servir(pasta, natal, campo)); pg.wait_for_function("()=>window.__teste", polling=100); pg.wait_for_timeout(900)
    pg.add_style_tag(content=css)
    pg.evaluate("()=>window.dispatchEvent(new Event('resize'))")
    return pg

def foto(pg, nome):
    dados = pg.screenshot(type="png")
    # o próprio Chrome converte para webp
    url = pg.evaluate("""async d=>{const i=new Image();i.src='data:image/png;base64,'+d;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/webp',.86)}""", base64.b64encode(dados).decode())
    gravar(nome, url)

def gravar(nome, url):
    d = base64.b64decode(url.split(",")[1]); (IMG / f"{nome}.webp").write_bytes(d); print(nome, len(d) // 1024, "KB")

# quatro bonecos de lado, no mesmo lugar nas duas versões (medidas em fração da tela)
FILA = """(cam)=>{const T=__teste;T.comecar();const f=T.vermelho&&T.joao?[T.azul,T.vermelho,T.gAzul,T.gVermelho]:[T.azul,T.vermelho,T.todos.find(p=>p.papel==='goleiro'&&p.time==='azul'),T.gVermelho];
 T.todos.forEach(p=>{p.x=-900;p.y=430});T.bola.x=-900;T.luzia&&(T.luzia.espera=999);const x0=cam?1130:480;f.forEach((p,i)=>{p.x=x0+(i-1.5)*112;p.y=440;p.dir=1;p.vx=p.vy=0;p.m=null});if(cam)T.camera.x=1130-T.VISTA/2;
 T.desenhar();document.querySelectorAll('.hud').forEach(e=>e.style.display='none');const j=document.getElementById('jogo'),k=j.offsetWidth/(cam?T.VISTA:960),z=(cam?T.VISTA/960:1)*2.05;
 j.style.transformOrigin='0 0';j.style.transform=`translate(${640-(cam?T.VISTA/2:480)*k*z}px,${(cam?391:375)-385*k*z}px) scale(${z})`}"""
# partida em andamento: posições fixas, para a foto sair sempre igual
CENA = """(o)=>{const T=__teste;T.escolherTamanho&&T.escolherTamanho(o.n||2);T.escolher&&T.escolher(T[o.eu||'azul']);T.comecar();T.luzia.espera=999;
 for(const k in o.p){Object.assign(T[k],{x:o.p[k][0],y:o.p[k][1],dir:o.p[k][2],vx:o.p[k][3]||0,vy:0})}
 const L=o.p,fixa=()=>{for(const k in L){T[k].x=L[k][0];T[k].y=L[k][1];T[k].dir=L[k][2];T[k].vx=L[k][3]||0;T[k].vy=0;T[k].mergulho=L[k][4]?.25:0;T[k].roubo=9}Object.assign(T.bola,{x:o.b[0],y:o.b[1],z:o.b[2]||0,vx:0,vy:0,vz:0,dono:null})};
 for(let k=0;k<(o.q||26);k++){fixa();T.atualizar(1/60)}fixa();if(T.camera)T.camera.x=Math.max(0,Math.min(2260-T.VISTA,o.cx-T.VISTA/2));T.desenhar()}"""

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    oque = sys.argv[1]
    if oque == "folhas":
        for nome, url in pagina(b, RAIZ, SEM, True).evaluate(FOLHAS).items(): gravar(nome, url)
    if oque == "fotos":
        pg = pagina(b, RAIZ, SEM); pg.evaluate(FILA, True); foto(pg, "cabelo-depois")
        jogo = {"p": {"azul": [1180, 420, 1, 230], "joao": [1330, 300, 1, 230], "vermelho": [1290, 520, -1, -230], "tharcisio": [1490, 380, -1, -200], "gVermelho": [1876, 440, -1], "gAzul": [384, 440, 1]}, "b": [1210, 422], "cx": 1230}
        pg = pagina(b, RAIZ, SEM); pg.evaluate(CENA, jogo); foto(pg, "campo-depois")
        pg = pagina(b, RAIZ, LIMPO)
        pg.evaluate(CENA, {"n": 1, "p": {"azul": [1540, 450, 1, 230], "vermelho": [1650, 400, -1, -230], "gVermelho": [1876, 430, -1], "gAzul": [384, 440, 1]}, "b": [1566, 452], "cx": 1560}); foto(pg, "modo-1x1")
        pg = pagina(b, RAIZ, LIMPO)
        pg.evaluate(CENA, {**jogo, "cx": 1300}); foto(pg, "modo-2x2")
        defesa = {"eu": "gAzul", "p": {"gAzul": [400, 375, 1, 0, 1], "vermelho": [690, 430, -1, -230], "tharcisio": [800, 300, -1, -230], "azul": [760, 540, 1, 0], "joao": [980, 420, 1, 0], "gVermelho": [1876, 440, -1]}, "b": [452, 350, 34], "cx": 640}
        pg = pagina(b, RAIZ, LIMPO); pg.evaluate(CENA, defesa); foto(pg, "modo-goleiro")
    if oque == "campos":
        dupla = {"azul": [1180, 420, 1, 230], "joao": [1330, 300, 1, 230], "vermelho": [1290, 520, -1, -230], "tharcisio": [1490, 380, -1, -200], "gVermelho": [1876, 440, -1], "gAzul": [384, 440, 1]}
        pg = pagina(b, RAIZ, LIMPO); pg.evaluate("()=>{[__teste.reforcoAzul,__teste.reforcoVermelho]=__teste.reforcos}")
        pg.evaluate(CENA, {"n": 3, "p": {**dupla, "reforcoAzul": [1060, 530, 1, 230], "reforcoVermelho": [1420, 500, -1, -200]}, "b": [1210, 422], "cx": 1270}); foto(pg, "modo-3x3")
        for campo in ("rua", "gelo", "vulcao", "mar"):
            pg = pagina(b, RAIZ, LIMPO, campo=campo); pg.evaluate(CENA, {"p": dupla, "b": [1210, 422], "cx": 1300, "q": 200}); foto(pg, "campo-" + campo)
    if oque == "natal":
        (IMG / "natal").mkdir(exist_ok=True)
        for nome, url in pagina(b, RAIZ, SEM, True, natal=1).evaluate(FOLHAS).items():
            gravar("natal/" + nome, url)
        cena = {"p": {"azul": [1180, 420, 1, 230], "joao": [1330, 300, 1, 230], "vermelho": [1290, 520, -1, -230], "tharcisio": [1490, 380, -1, -200], "gVermelho": [1876, 440, -1], "gAzul": [384, 440, 1]}, "b": [1210, 422], "cx": 1230}
        pg = pagina(b, RAIZ, SEM, natal=1); pg.evaluate(CENA, cena)
        pg.evaluate("()=>{const T=__teste;Object.assign(T.luzia,{x:800,y:112,dir:1});T.desenhar()}"); foto(pg, "natal-depois")
        cena["p"]["vermelho"] = [1238, 440, -1]
        pg = pagina(b, RAIZ, SEM, natal=1); pg.evaluate(CENA, cena)
        pg.evaluate("()=>{const T=__teste,x=T.camera.x;T.marcarFalta(T.vermelho,T.azul);for(let i=0;i<50;i++)T.atualizar(1/60);T.camera.x=x;T.desenhar()}"); foto(pg, "falta-depois")
    if oque == "antes":
        V = pathlib.Path(sys.argv[2])
        pg = pagina(b, V / "versao-antes", SEM); pg.evaluate(FILA, False); foto(pg, "cabelo-antes")
        pg = pagina(b, V / "versao-antes", SEM)
        pg.evaluate("""()=>{const T=__teste;T.comecar();T.azul.x=560;T.azul.y=400;T.vermelho.x=640;T.vermelho.y=370;T.bola.x=590;T.bola.y=402;T.desenhar()}"""); foto(pg, "jogadores-antes")
        # a fase "muito caótica" (seis no campo pequeno) só existe na gravação do segundo Short
        import subprocess
        q = subprocess.run(["ffmpeg", "-v", "error", "-ss", "1.05", "-i", str(V / "short2/cenas/n-partida.mp4"), "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], capture_output=True, check=True).stdout
        pg.unroute_all(); gravar("campo-antes", pg.evaluate("""async d=>{const i=new Image();i.src='data:image/png;base64,'+d;await i.decode();const c=document.createElement('canvas');c.width=1280;c.height=720;c.getContext('2d').drawImage(i,0,0,1280,720);return c.toDataURL('image/webp',.86)}""", base64.b64encode(q).decode()))
        pg = pagina(b, V / "versao-antes-20261222", LIMPO)
        pg.evaluate(CENA, {"p": {"azul": [1180, 420, 1, 230], "joao": [1330, 300, 1, 230], "vermelho": [1290, 520, -1, -230], "tharcisio": [1490, 380, -1, -200], "gVermelho": [1876, 440, -1], "gAzul": [384, 440, 1]}, "b": [1210, 422], "cx": 1230}); foto(pg, "goleiro-antes")
    b.close()
