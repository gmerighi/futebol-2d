"""Uso: uv run --with-requirements servidor/requirements.txt --with httpx python servidor/testar.py"""
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
from contextlib import closing

BANCO = os.environ['FUTEBOL_BANCO'] = os.path.join(tempfile.mkdtemp(), 't.db')
from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

caixa = []


class Correio:  # no lugar do servidor de e-mail
    __init__ = lambda self, *a, **k: None
    __enter__ = lambda self: self
    __exit__ = lambda self, *a: None
    login = lambda self, *a: None

    def send_message(self, m, from_addr, to_addrs):
        t = m.get_body(('plain',)).get_content()
        assert 'Bryan' not in m.as_string()
        caixa.append((to_addrs[0], m['Subject'], *(re.findall(r'#(confirmar|cancelar)=(\S+)', t) or [('', '')])[0]))


main.smtplib.SMTP_SSL = Correio
c = TestClient(main.app)


def sql(q, *a):
    with closing(main.abrir()) as con, con:
        return con.execute(q, a).fetchall()


BASE = dict(email='mae@exemplo.com', nome='Bryan', posicao='goleiro', numero=1, pele=2, cabelo='curto', cor=1, responsavel=True)
pede = lambda **k: c.post('/api/jogador', json={**BASE, **k}).status_code
chave = lambda rota, k: c.post(f'/api/{rota}', json={'chave': k}).status_code
publica = lambda: c.get('/api/jogadores').json()

assert pede() == 503  # sem conta de envio não promete e-mail
os.environ.update(SMTP_HOST='h', SMTP_USER='u', SMTP_PASS='p', SMTP_FROM='jogo@exemplo.com')
for ruim in (dict(responsavel=False), dict(numero=0), dict(numero=100), dict(pele=6), dict(cabelo='x'), dict(posicao='juiz'), dict(email='a@b'), dict(nome=''), dict(nome='<b>oi</b>'), dict(nome='a' * 17), dict(nome='www.x.com'), dict(nome='um dois três quatro')):
    assert pede(**ruim) == 422, ruim
sem = dict(BASE); del sem['responsavel']
assert c.post('/api/jogador', json=sem).status_code == 422
assert pede(site='robo') == 200 and not caixa and not sql('SELECT * FROM jogadores')

# pedir, confirmar, aprovar, apagar
assert pede() == 200 and caixa[-1][2] == 'confirmar' and publica() == []
t = caixa[-1][3]
assert t not in str(sql('SELECT * FROM pedidos'))
assert chave('confirmar', 'x' * 43) == 410 and chave('confirmar', t) == 200 and chave('confirmar', t) == 410
assert publica() == [] and not sql('SELECT * FROM inscritos')  # confirmado não é aprovado; sem a caixa marcada não entra nas novidades
assert 'Bryan' in subprocess.run([sys.executable, 'aprovar.py'], cwd=os.path.dirname(os.path.abspath(__file__)), capture_output=True, text=True, check=True).stdout
ID = sql('SELECT id FROM jogadores')[0][0]
assert ID >= 10**8
subprocess.run([sys.executable, 'aprovar.py', 'sim', str(ID)], cwd=os.path.dirname(os.path.abspath(__file__)), check=True, capture_output=True)
assert publica() == [dict(id=ID, nome='Bryan', posicao='goleiro', numero=1, pele=2, cabelo='curto', cor=1)]  # sem e-mail
assert caixa[-1][2] == 'cancelar' and chave('cancelar', caixa[-1][3]) == 200 and publica() == [] and not sql('SELECT * FROM jogadores')

# com novidades: um link confirma os dois; limite de três por dia na mesma caixa, sem guardar o que passou
assert pede(novidades=True, email='pai@exemplo.com') == 200 and chave('confirmar', caixa[-1][3]) == 200
assert sql('SELECT email FROM inscritos') == [('pai@exemplo.com',)] and [m[1] for m in caixa[-2:]] == ['Jogador recebido: Futebol', 'Inscrição confirmada: Futebol']
assert pede(email='pai+a@exemplo.com') == 200 and pede(email='pai+b@exemplo.com') == 200
n, j = len(caixa), len(sql('SELECT * FROM jogadores'))
assert pede(email='pai+c@exemplo.com') == 200 and len(caixa) == n and len(sql('SELECT * FROM jogadores')) == j

# aviso ao dono: só na confirmação do jogador, uma vez, sem os dados da pessoa
os.environ['AVISO_EMAIL'] = 'dono@exemplo.com'
assert pede(email='avo@exemplo.com') == 200 and caixa[-1][0] == 'avo@exemplo.com'
t = caixa[-1][3]
assert chave('confirmar', t) == 200 and [m[0] for m in caixa[-2:]] == ['avo@exemplo.com', 'dono@exemplo.com']
n = len(caixa)
assert chave('confirmar', t) == 410 and len(caixa) == n

# sem e-mail: direto para a fila, só o dono é avisado, e ainda depende da aprovação
n = len(caixa)
assert pede(email='', novidades=True) == 422 and pede(email='', responsavel=False) == 422 and pede(email='', site='robo') == 200 and len(caixa) == n
semmail = {k: v for k, v in BASE.items() if k != 'email'}
assert c.post('/api/jogador', json=semmail).status_code == 200 and pede(email=' ') == 200 and [m[0] for m in caixa[n:]] == ['dono@exemplo.com'] * 2
novos = sql("SELECT id, situacao, confirmado_em IS NOT NULL FROM jogadores WHERE email = ''")
assert len(novos) == 2 and all(x[1:] == ('novo', 1) for x in novos) and publica() == []
subprocess.run([sys.executable, 'aprovar.py', 'sim', str(novos[0][0])], cwd=os.path.dirname(os.path.abspath(__file__)), check=True, capture_output=True)
assert [x['id'] for x in publica()] == [novos[0][0]]
main.SEM_EMAIL = 2
assert pede(email='') == 503 and pede(email='prima@exemplo.com') == 200

# só novidades; repetir não manda de novo; link vencido
assert c.post('/api/inscrever', json={'email': ' Tia@Exemplo.com '}).status_code == 200 and caixa[-1][0] == 'tia@exemplo.com'
sql("UPDATE pedidos SET em = datetime('now', '-3 days') WHERE email = 'tia@exemplo.com'")
assert chave('confirmar', caixa[-1][3]) == 410
assert c.post('/api/inscrever', json={'email': 'tia@exemplo.com'}).status_code == 200 and chave('confirmar', caixa[-1][3]) == 200
n = len(caixa)
assert c.post('/api/inscrever', json={'email': 'tia@exemplo.com'}).status_code == 200 and len(caixa) == n
main.TETO = 1
assert c.post('/api/inscrever', json={'email': 'outra@exemplo.com'}).status_code == 503 and c.post('/api/inscrever', json={'email': 'tia@exemplo.com'}).status_code == 503 and pede() == 503  # inscrito ou não, a mesma resposta
assert c.get('/docs').status_code == 404
print('servidor: ok')

# partidas: começa, avisa, termina; código de outra visita não mexe; explorar não conta como partida
from fastapi import FastAPI  # noqa: E402

import partidas  # noqa: E402

relogio = [1_800_000_000]
partidas.time.time = lambda: relogio[0]
A, B, V, W = ('a' * 32, 'b' * 32, 'c' * 32, 'd' * 32)
joga = lambda **k: c.post('/api/partida', json={'id': A, 'visita': V, 'modo': '1x1', **k}).status_code
ve = lambda: c.get('/api/painel').json()
for ruim in (dict(modo='x'), dict(id='1'), dict(visita='<b>'), dict(fim='x'), dict(meus=100), dict(meus=-1)):
    assert joga(**ruim) == 422, ruim
assert ve()['agora'] == 0 and joga() == 204 and ve()['agora'] == 1
relogio[0] += 30
assert joga() == 204 and joga(visita=W, fim='derrota') == 204 and ve()['total'] == dict(partidas=1, visitas=1, terminadas=0, segundos=30)
relogio[0] += 3600  # aba escondida por uma hora
assert ve()['agora'] == 0 and joga(fim='vitoria', meus=3, deles=1) == 204
assert ve()['total'] == dict(partidas=1, visitas=1, terminadas=1, segundos=75) and ve()['agora'] == 0
assert joga(fim='derrota') == 204 and ve()['modos'][0]['vitorias'] == 1  # terminada não muda mais
partidas.TETO = 1
assert joga(id=B) == 503
partidas.TETO = 5000
outro = FastAPI()
partidas.montar(outro, main.abrir, modos=('1x1',), fora=('explorar',))
o = TestClient(outro)
assert o.post('/api/partida', json=dict(id=B, visita=W, modo='explorar')).status_code == 204
r = o.get('/api/painel').json()
assert r['agora'] == 1 and r['total']['partidas'] == 1 and r['total']['visitas'] == 2 and [m['modo'] for m in r['modos']] == ['1x1']
print('partidas ok')

# aparelho: um por visita, lista fechada, e o modelo que chega depois completa sem apagar
AP = dict(sistema='Android', versao='15', modelo='', navegador='Chrome')
novo = dict(id='e' * 32, visita='f' * 32, modo='1x1')
manda_ap = lambda a, **k: c.post('/api/partida', json={**novo, 'aparelho': a, **k}).status_code
for ruim in (dict(sistema='<b>'), dict(modelo='<img>'), dict(modelo='x' * 41), dict(versao='abc'), dict(navegador='x')):
    assert manda_ap({**AP, **ruim}) == 422, ruim
vistos = lambda: [(a['sistema'], a['modelo'], a['visitas'], a['partidas']) for a in c.get('/api/painel').json()['aparelhos'] if a['sistema']]
assert vistos() == [] and manda_ap(AP) == 204 and vistos() == [('Android', '', 1, 1)]
assert manda_ap({**AP, 'modelo': 'SM-A546E'}) == 204 and manda_ap(AP) == 204 and vistos() == [('Android', 'SM-A546E', 1, 1)]
assert manda_ap({**AP, 'sistema': 'iPhone'}, visita='0' * 32) == 204 and len(vistos()) == 1  # partida de outra visita não grava aparelho
assert c.get('/api/painel').json()['aparelhos'][-1]['sistema'] in ('', 'Android')
print('aparelhos ok')

# números da página inicial: só os dois totais, iguais aos do painel, e guardados por um minuto
r = c.get('/api/numeros')
total = c.get('/api/painel').json()['total']
assert r.status_code == 200 and r.json() == {'partidas': total['partidas'], 'segundos': total['segundos']}
assert r.headers['cache-control'] == 'public, max-age=60' and c.post('/api/numeros').status_code == 405
arq = os.path.join(tempfile.mkdtemp(), 'n.db')


def novo_site():  # outro app no mesmo banco, sem nada guardado
    outro = FastAPI()
    partidas.montar(outro, lambda: sqlite3.connect(arq), modos=('1x1',), fora=('amigo',))
    return TestClient(outro)


n = novo_site()
assert n.get('/api/numeros').json() == {'partidas': 0, 'segundos': 0}
for letra, modo in (('1', '1x1'), ('2', '1x1'), ('3', 'amigo')):
    assert n.post('/api/partida', json={'id': letra * 32, 'visita': '4' * 32, 'modo': modo}).status_code == 204
with closing(sqlite3.connect(arq)) as con, con:
    con.execute('UPDATE partidas SET segundos = 100')
assert n.get('/api/numeros').json() == {'partidas': 0, 'segundos': 0}  # ainda o guardado
assert novo_site().get('/api/numeros').json() == {'partidas': 2, 'segundos': 300}  # 'amigo' conta no tempo, não nas partidas
print('números ok')
