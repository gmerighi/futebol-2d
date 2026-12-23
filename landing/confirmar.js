// Página dos links do e-mail. A chave vem depois do #, que não chega ao log do servidor; e só vale com o toque no botão,
// porque programas de e-mail abrem os links sozinhos para verificar.
(() => {
  const ACOES = { confirmar: ['Confirmar', 'Confirmado'], cancelar: ['Apagar', 'Apagado'] };
  const [, acao, chave] = location.hash.match(/^#(confirmar|cancelar)=([\w-]{20,100})$/) ?? [];
  const botao = document.querySelector('.botao'), retorno = document.querySelector('.retorno');
  const dizer = (texto, erro) => { retorno.textContent = texto; retorno.classList.toggle('erro', !!erro); };
  if (!acao) { dizer('Link inválido', true); return; }
  botao.textContent = ACOES[acao][0];
  botao.hidden = false;
  botao.addEventListener('click', async () => {
    botao.disabled = true;
    dizer('');
    try {
      const r = await fetch(`api/${acao}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chave }) });
      if (r.ok) { botao.hidden = true; dizer(ACOES[acao][1]); } else dizer(r.status === 410 ? 'Link vencido ou já usado' : 'Não foi possível concluir. Tente de novo.', true);
    } catch { dizer('Sem conexão. Tente de novo.', true); }
    botao.disabled = false;
  });
})();
