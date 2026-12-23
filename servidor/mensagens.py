"""Os e-mails do jogo. Nada do que a pessoa digitou entra no corpo."""
from email.message import EmailMessage

MOLDE = """<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#3dae4a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#3dae4a"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#fff7e8" style="max-width:560px;border:4px solid #1a1a1a;border-radius:18px">
<tr><td style="padding:28px;font-family:'Trebuchet MS',Verdana,sans-serif;font-size:17px;line-height:1.5;color:#1a1a1a">
<h1 style="margin:0 0 18px;font-size:27px;line-height:1.15">{titulo}</h1>
{paragrafos}
<p style="margin:26px 0 0"><a href="{link}" style="display:inline-block;background:#f5c518;color:#1a1a1a;font-weight:700;text-decoration:none;padding:13px 28px;border:3px solid #1a1a1a;border-radius:14px">{botao}</a></p>
{rodape}</td></tr></table></td></tr></table></body></html>
"""


def montar(titulo, paragrafos, botao, link, cancelar=None):
    m = EmailMessage()
    m['Subject'] = f'{titulo}: Futebol'
    m['Auto-Submitted'] = 'auto-generated'
    texto, pe = [titulo, *paragrafos, f'{botao}: {link}'], ''
    if cancelar:
        texto.append(f'{cancelar[0]}: {cancelar[1]}')
        pe = f'<p style="margin:30px 0 0;font-size:14px"><a href="{cancelar[1]}" style="color:#1a1a1a">{cancelar[0]}</a></p>\n'
    m.set_content('\n\n'.join(texto) + '\n')
    m.add_alternative(MOLDE.format(titulo=titulo, botao=botao, link=link, rodape=pe,
                                   paragrafos='\n'.join(f'<p style="margin:0 0 14px">{p}</p>' for p in paragrafos)), subtype='html')
    return m


PRAZO = 'O link vale por 48 horas. Se não foi você, ignore este e-mail.'


def confirmar_novidades(site, token):
    return montar('Confirme sua inscrição', ['Falta um passo para receber as novidades do jogo.', PRAZO], 'Confirmar', f'{site}/confirmar.html#confirmar={token}')


def confirmar_jogador(site, token):
    return montar('Confirme o jogador', ['Alguém pediu um jogador no Futebol com este e-mail como responsável.', PRAZO], 'Confirmar', f'{site}/confirmar.html#confirmar={token}')


def jogador_recebido(site, codigo):
    return montar('Jogador recebido', ['Vamos conferir o pedido antes de colocar o jogador no jogo.'], 'Jogar', f'{site}/jogar/', ('Apagar o jogador', f'{site}/confirmar.html#cancelar={codigo}'))


def aviso_ao_dono(numero):
    m = EmailMessage()
    m['Subject'] = 'Novo jogador para aprovar: Futebol'
    m['Auto-Submitted'] = 'auto-generated'
    m.set_content(f'Um responsável confirmou um jogador. Ele só entra no jogo depois da sua aprovação.\n\nNúmero do pedido: {numero}\n')
    return m


def boas_vindas(site, codigo):
    return montar('Inscrição confirmada', ['A partir de agora, você recebe aqui as novidades do jogo.'], 'Jogar', f'{site}/jogar/', ('Cancelar inscrição', f'{site}/confirmar.html#cancelar={codigo}'))
