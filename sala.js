// Conexão da sala para jogar com amigos: abre, manda, recebe e tenta voltar quando a rede cai ou a pessoa troca de aplicativo.
window.Sala = (() => {
  const TENTA = 1500, DESISTE = 90000; // milissegundos entre as tentativas e até desistir
  function ligar(pedido, ouvir, acabou) {
    let ws = null, fim = false, dentro = false, volta = null, caiu = 0, relogio = 0;
    function abrir() {
      clearTimeout(relogio);
      if (fim || (ws && ws.readyState < 2)) return;
      dentro = false; // antes de o servidor confirmar o lugar, nada mais é mandado
      // sem criptografia só quando a própria página está em http, no teste local; o site é https e usa sempre wss
      // nosemgrep: javascript.lang.security.detect-insecure-websocket.detect-insecure-websocket
      const este = ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/sala");
      este.onopen = () => este.send(JSON.stringify(volta || pedido));
      este.onmessage = (e) => {
        if (fim || este !== ws || typeof e.data !== "string") return;
        if (e.data[0] !== "s") { ouvir(e.data, null); return; }
        let m; try { m = JSON.parse(e.data.slice(1)); } catch (x) { return; }
        if (m.t === "sala") { dentro = true; caiu = 0; volta = { t: "voltar", codigo: m.codigo, chave: m.chave }; }
        if (m.t === "erro" || m.t === "fechou") { fim = true; este.close(); acabou(m.t === "erro" && !volta ? m.q : "fechou"); return; }
        ouvir("", m);
      };
      este.onclose = () => {
        if (fim || este !== ws) return;
        caiu = caiu || Date.now();
        if (!volta || Date.now() - caiu > DESISTE) { fim = true; acabou("rede"); return; }
        relogio = setTimeout(abrir, TENTA);
      };
    }
    const voltou = () => { if (!document.hidden) abrir(); };
    document.addEventListener("visibilitychange", voltou);
    abrir();
    return {
      // o retrato da partida pode se perder: com a rede lenta, espera o próximo em vez de fazer fila
      mandar(texto, perde = false) { if (dentro && ws.readyState === 1 && !(perde && ws.bufferedAmount > 20000)) ws.send(texto); },
      fechar(tudo) { if (tudo) this.mandar("x"); fim = true; clearTimeout(relogio); document.removeEventListener("visibilitychange", voltou); if (ws) ws.close(); },
    };
  }
  return { ligar, pode: () => location.protocol.startsWith("http") && "WebSocket" in window };
})();
