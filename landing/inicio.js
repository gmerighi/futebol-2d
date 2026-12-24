// Natal: mesma data do jogo, de 1º de dezembro a 6 de janeiro; "?natal=0" e "?natal=1" forçam
(() => {
  const forca = new URLSearchParams(location.search).get('natal'), d = new Date(), mes = d.getMonth() + 1;
  if (forca !== null ? forca !== '0' : mes === 12 || (mes === 1 && d.getDate() <= 6)) document.documentElement.classList.add('natal');
})();
// sem JavaScript, ou com "reduzir movimento" ligado, a página fica parada e completa
if (matchMedia('(prefers-reduced-motion: no-preference)').matches) document.documentElement.classList.add('anim');
// tela de "fora do ar" guardada no aparelho
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('fora.js').catch(() => {});
// instalar no Android: o navegador avisa quando dá para instalar, e só então o botão aparece; já instalado, ele some
(() => {
  let convite = null;
  const mostrar = () => { const b = document.getElementById('instalar'); if (b) b.hidden = !convite; };
  addEventListener('beforeinstallprompt', (e) => {
    if (!/Android/i.test(navigator.userAgent)) return;
    e.preventDefault(); convite = e; mostrar();
  });
  addEventListener('appinstalled', () => { convite = null; mostrar(); });
  addEventListener('DOMContentLoaded', () => {
    mostrar();
    document.getElementById('instalar')?.addEventListener('click', async () => {
      if (!convite) return;
      const c = convite; convite = null; // cada convite só pode ser usado uma vez
      await c.prompt(); await c.userChoice; mostrar();
    });
  });
})();
