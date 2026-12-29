"""Uso: uv run --with-requirements servidor/requirements.txt --with httpx python servidor/testar_salas.py"""
import json
import os
import socket
import subprocess
import sys
import tempfile
import time

from websockets.exceptions import ConnectionClosed, InvalidStatus
from websockets.sync.client import connect

with socket.socket() as s:
    s.bind(('127.0.0.1', 0))
    PORTA = s.getsockname()[1]
AQUI = os.path.dirname(os.path.abspath(__file__))
env = {**os.environ, 'FUTEBOL_BANCO': os.path.join(tempfile.mkdtemp(), 't.db')}
# espera curta pelo dono, para o teste não levar três minutos
srv = subprocess.Popen([sys.executable, '-c', f'import salas, main, uvicorn; salas.ESPERA = 2; salas.LARGADA = 0.5; uvicorn.run(main.app, port={PORTA}, log_level="warning")'], cwd=AQUI, env=env)


def abrir(ip='1.1.1.1', origem=f'http://127.0.0.1:{PORTA}', **m):
    c = connect(f'ws://127.0.0.1:{PORTA}/api/sala', origin=origem, additional_headers={'X-Real-IP': ip})
    if m:
        c.send(json.dumps(m))
        return c, ler(c)
    return c


def ler(c, t=2):
    m = c.recv(timeout=t)
    return json.loads(m[1:]) if m[0] == 's' else m


def fechou(c):
    try:
        while True:
            c.recv(timeout=3)
    except ConnectionClosed:
        return True


try:
    for _ in range(100):
        try:
            socket.create_connection(('127.0.0.1', PORTA), 0.2).close()
            break
        except OSError:
            time.sleep(0.1)
    # outro site não abre conexão
    for origem in ('https://outro.site', None):
        try:
            abrir(origem=origem)
            raise SystemExit('aceitou outra origem')
        except InvalidStatus as e:
            assert e.response.status_code == 403
    dono, s = abrir(t='criar')
    assert s['eu'] == 0 and len(s['codigo']) == 5 and len(s['chave']) >= 20
    cod = s['codigo']
    a, r = abrir(t='entrar', codigo=cod.lower())
    assert r['eu'] == 1 and r['chave'] != s['chave'] and ler(dono) == {'t': 'entrou', 'n': 1}  # cada um só conhece a sua chave
    chave_a = r['chave']
    b, r = abrir(t='entrar', codigo=cod)
    d, r = abrir(t='entrar', codigo=cod)
    assert r['eu'] == 3
    ler(dono), ler(dono)
    assert abrir(t='entrar', codigo=cod)[1] == {'t': 'erro', 'q': 'cheia'}
    # repasse: o amigo não fala com outro amigo nem se passa por ele
    dono.send('hOI')
    assert [ler(x) for x in (a, b, d)] == ['hOI'] * 3
    a.send('m2mfalso')
    assert ler(dono) == '1m2mfalso'
    b.send('cX')
    assert ler(dono) == '2cX'
    a.send('hnao')
    a.send('enao')
    a.send('x')
    a.send('s{"t":"fechou"}')
    a.send('m' + 'z' * 600)
    a.send('mfim')
    assert ler(dono) == '1mfim'
    # quem não lê recebe só o retrato mais novo
    for i in range(30):
        dono.send(f'e{i}')
    time.sleep(0.4)
    vistos = [ler(a)]
    while vistos[-1] != 'e29':
        vistos.append(ler(a))
    # ritmo: acima do limite se perde
    time.sleep(1.1)
    for i in range(300):
        a.send(f'm{i}')
    a_chegou = 0
    try:
        while True:
            assert dono.recv(timeout=0.6).startswith('1m')
            a_chegou += 1
    except TimeoutError:
        pass
    assert 45 <= a_chegou <= 90, a_chegou
    # amigo sai e a vaga reabre
    b.close()
    assert ler(dono) == {'t': 'saiu', 'n': 2}
    b, r = abrir(t='entrar', codigo=cod)
    assert r['eu'] == 2 and ler(dono) == {'t': 'entrou', 'n': 2}
    # a rede do amigo troca e a conexão antiga ainda está presa: com a sala cheia, ele retoma o mesmo lugar
    a2, r = abrir(t='voltar', codigo=cod, chave=chave_a)
    assert r['eu'] == 1 and fechou(a)
    a = a2
    a.send('mvoltei')
    assert ler(dono) == '1mvoltei'  # para o dono, ele nunca saiu
    # dono some e volta com a chave; sem a chave certa não toma a sala
    dono.close()
    assert abrir(t='voltar', codigo=cod, chave='errada')[1]['q'] == 'nao-existe'
    dono, r = abrir(t='voltar', codigo=cod, chave=s['chave'])
    assert r['eu'] == 0 and r['gente'] == [1, 2, 3]
    time.sleep(2.5)
    dono.send('hainda')
    while ler(d) != 'hainda':  # antes dela estão os retratos
        pass
    # dono sai de propósito: todos são avisados
    dono.send('x')
    assert all(fechou(x) for x in (a, b, d))
    assert abrir(t='entrar', codigo=cod)[1]['q'] == 'nao-existe'
    # dono some e não volta: a sala acaba sozinha
    dono, s = abrir(t='criar')
    a, _ = abrir(t='entrar', codigo=s['codigo'])
    dono.close()
    assert ler(a, 5) == {'t': 'fechou'} and fechou(a)
    # chute de código: trava depois de quinze erros, só para aquele endereço
    r = [abrir('9.9.9.9', t='entrar', codigo='AAAAA')[1]['q'] for _ in range(17)]
    assert r[0] == 'nao-existe' and r[-1] == 'muitas'
    # pedido estranho não derruba
    for m in ('[]', '{', '"x"', '{"t":5,"codigo":[1]}', '{"t":"voltar"}'):
        c = abrir('8.8.8.8')
        c.send(m)
        assert ler(c)['q'] == 'nao-existe'
    # conexões da mesma casa
    muitas = [abrir('7.7.7.7') for _ in range(12)]
    try:
        abrir('7.7.7.7')
        raise SystemExit('passou do limite por endereço')
    except InvalidStatus:
        pass
    for c in muitas:
        c.close()
    time.sleep(0.3)
    c, s = abrir('7.7.7.7', t='criar')
    c.send('x')
    # criar e largar salas não ocupa as vagas dos outros (IPv6 conta pela faixa /64): recém-largada fica, a esquecida dá lugar à nova
    largadas = []
    for i in range(6):
        c, s = abrir(f'2001:db8:1:1::{i + 1}', t='criar')
        if i == 0:
            amigo, _ = abrir('3.3.3.3', t='entrar', codigo=s['codigo'])
        c.close()
        largadas.append(s)
    time.sleep(0.1)
    assert abrir('2001:db8:1:1::99', t='criar')[1]['q'] == 'muitas'
    time.sleep(0.6)
    c, s = abrir('2001:db8:1:1::99', t='criar')
    assert s['eu'] == 0
    c.send('x')
    volta = [abrir('3.3.3.3', t='voltar', codigo=x['codigo'], chave=x['chave'])[1] for x in largadas[:3]]
    assert volta[0]['gente'] == [1] and volta[1].get('q') == 'nao-existe' and volta[2]['eu'] == 0  # a que tem amigo dentro não cai
    # com o dono presente, a sala não é tomada: o pedido novo é que é recusado
    vivas = [abrir('6.6.6.6', t='criar') for _ in range(6)]
    assert abrir('6.6.6.6', t='criar')[1]['q'] == 'muitas'
    assert abrir('5.5.5.5', t='criar')[1]['eu'] == 0
    vivas[0][0].send('hoi')
    assert abrir('5.5.5.5', t='entrar', codigo=vivas[0][1]['codigo'])[1]['eu'] == 1
    assert srv.poll() is None
    print('salas: tudo certo')
finally:
    srv.terminate()
