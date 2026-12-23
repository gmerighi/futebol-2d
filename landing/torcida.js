// "Seu jogador no jogo" e novidades por e-mail: envia para o serviço em servidor/main.py e mostra os jogadores aprovados.
(() => {
  const marcar = (campo, erro) => (campo.closest('fieldset') || campo).setAttribute('aria-invalid', String(erro));
  for (const f of document.querySelectorAll('.ficha')) {
    const botao = f.querySelector('button'), retorno = f.querySelector('.retorno');
    const dizer = (texto, erro) => { retorno.textContent = texto; retorno.classList.toggle('erro', !!erro); };
    f.addEventListener('input', (e) => { marcar(e.target, false); dizer(''); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (f.dataset.rota === 'jogador') f.elements.email.required = f.elements.novidades.checked; // só as novidades precisam de endereço
      const campos = [...f.elements].filter((c) => c.willValidate && c.name !== 'site'), ruins = campos.filter((c) => !c.checkValidity());
      for (const c of campos) marcar(c, false);
      for (const c of ruins) marcar(c, true);
      if (ruins.length) { dizer('Confira os campos marcados', true); ruins[0].focus(); return; }
      const d = Object.fromEntries(new FormData(f));
      if (f.dataset.rota === 'jogador') {
        for (const k of ['numero', 'pele', 'cor']) d[k] = Number(d[k]);
        d.responsavel = f.elements.responsavel.checked; d.novidades = f.elements.novidades.checked;
      }
      botao.disabled = true;
      dizer('');
      try {
        const r = await fetch(`api/${f.dataset.rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
        if (r.ok) { f.reset(); dizer(d.email ? 'Abra o e-mail que enviamos para confirmar.' : 'Jogador recebido'); } else dizer(r.status === 422 ? 'Confira o nome e o e-mail' : 'Não foi possível enviar. Tente de novo.', true);
      } catch { dizer('Sem conexão. Tente de novo.', true); }
      botao.disabled = false;
    });
  }
  // a lista só aparece quando há alguém nela
  fetch('api/jogadores').then((r) => (r.ok ? r.json() : [])).then((lista) => {
    const caixa = document.querySelector('.aprovados'), ul = caixa.querySelector('ul');
    for (const j of lista) {
      const li = document.createElement('li'), n = document.createElement('b'), nome = document.createElement('span');
      n.textContent = j.numero; nome.textContent = j.nome;
      li.append(n, nome); ul.append(li);
    }
    caixa.hidden = !lista.length;
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }).catch(() => {});
})();
