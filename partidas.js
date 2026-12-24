// Conta as partidas sem identificar ninguém: avisa o servidor no começo, a cada 30 segundos e no fim.
// Os códigos são sorteados e só existem enquanto a página está aberta. Se o aviso falhar, o jogo segue igual.
window.Partidas = (() => {
  const LIGADO = location.hostname === "futebol.glamos.online" && location.hash !== "#teste";
  const codigo = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const visita = codigo();
  let atual = null, relogio = 0;
  function avisar() {
    fetch("/api/partida", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(atual), keepalive: true }).catch(() => {});
  }
  function comecar(modo) {
    if (!LIGADO) return;
    clearInterval(relogio);
    atual = { id: codigo(), visita, modo };
    avisar();
    relogio = setInterval(() => { if (!document.hidden) avisar(); }, 30000);
  }
  function terminar(meus, deles) {
    if (!atual) return;
    clearInterval(relogio);
    Object.assign(atual, { fim: meus > deles ? "vitoria" : meus < deles ? "derrota" : "empate", meus, deles });
    avisar();
    atual = null;
  }
  return { comecar, terminar };
})();
