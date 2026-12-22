// sem JavaScript, ou com "reduzir movimento" ligado, a página fica parada e completa
if (matchMedia('(prefers-reduced-motion: no-preference)').matches) document.documentElement.classList.add('anim');
