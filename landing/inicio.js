// Natal: mesma data do jogo, de 1º de dezembro a 6 de janeiro; "?natal=0" e "?natal=1" forçam
(() => {
  const forca = new URLSearchParams(location.search).get('natal'), d = new Date(), mes = d.getMonth() + 1;
  if (forca !== null ? forca !== '0' : mes === 12 || (mes === 1 && d.getDate() <= 6)) document.documentElement.classList.add('natal');
})();
// sem JavaScript, ou com "reduzir movimento" ligado, a página fica parada e completa
if (matchMedia('(prefers-reduced-motion: no-preference)').matches) document.documentElement.classList.add('anim');
// tela de "fora do ar" guardada no aparelho
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('fora.js').catch(() => {});
