// Conta as partidas sem identificar a pessoa, só o tipo de aparelho: avisa o servidor no começo, a cada 30 segundos e no fim.
// Os códigos são sorteados e só existem enquanto a página está aberta. Se o aviso falhar, o jogo segue igual.
window.Partidas = (() => {
  const LIGADO = location.hostname === "futebol.glamos.online" && location.hash !== "#teste";
  const codigo = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const visita = codigo();
  // Tipo de aparelho, sem código que reconheça a pessoa. O iPhone não informa o modelo; o Android informa no Chrome, no Edge e no Samsung.
  const aparelho = (() => {
    const u = navigator.userAgent, toque = navigator.maxTouchPoints > 1;
    const sistema = /iPhone|iPod/.test(u) ? "iPhone" : /iPad/.test(u) || (/Macintosh/.test(u) && toque) ? "iPad" : /Android/.test(u) ? "Android"
      : /CrOS/.test(u) ? "ChromeOS" : /Windows/.test(u) ? "Windows" : /Macintosh/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "Outro";
    const navegador = /SamsungBrowser/.test(u) ? "Samsung" : /OPR\/|OPT\//.test(u) ? "Opera" : /Edg|EdgiOS/.test(u) ? "Edge" : /Firefox|FxiOS/.test(u) ? "Firefox"
      : /Chrome|CriOS/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "Outro";
    const antigo = u.match(/Android [\d.]+; ([^;]+?)(?: Build\/[^;)]*)?(?:; wv)?\) AppleWebKit/)?.[1] ?? "";
    const versao = sistema === "iPhone" || sistema === "iPad" ? (u.match(/ OS (\d+)_/) ?? u.match(/Version\/(\d+)/))?.[1] ?? "" : sistema === "Android" ? u.match(/Android (\d+)/)?.[1] ?? "" : "";
    return { sistema, versao, modelo: limpo(antigo === "K" ? "" : antigo), navegador };
  })();
  function limpo(texto) { return String(texto).replace(/[^\p{L}\d_ .,()+/-]/gu, "").trim().slice(0, 40); }
  navigator.userAgentData?.getHighEntropyValues?.(["model", "platformVersion"]).then((d) => {
    if (d.model) aparelho.modelo = limpo(d.model);
    if (aparelho.sistema === "Android" && d.platformVersion) aparelho.versao = d.platformVersion.split(".")[0].replace(/\D/g, "").slice(0, 3);
  }).catch(() => {});
  let atual = null, relogio = 0;
  function avisar() {
    fetch("/api/partida", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(atual), keepalive: true }).catch(() => {});
  }
  function comecar(modo) {
    if (!LIGADO) return;
    clearInterval(relogio);
    atual = { id: codigo(), visita, modo, aparelho };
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
