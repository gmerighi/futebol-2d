"""Salas para jogar com os amigos: um cria, passa o código, e até quatro pessoas jogam a mesma partida.

O jogo roda no aparelho de quem criou a sala. Aqui só se repassa texto entre ele e os amigos: nada vai para o banco nem para o
log, e nenhum aparelho recebe o endereço do outro. Não há conversa: o que passa são os comandos, o boneco e a posição de cada um.

Primeira letra de cada mensagem:
  s  do servidor (JSON);  h  do dono para todos;  e  do dono para todos, só a mais nova importa;
  x  do dono: acabou a sala;  m  do amigo para o dono;  c  do amigo para o dono, só a mais nova importa. Ao dono chega com o número do amigo na frente.
"""
import asyncio
import ipaddress
import json
import secrets
import time
from collections import deque
from urllib.parse import urlsplit

from fastapi import WebSocket, WebSocketDisconnect

LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'  # sem I, L, O, 0 e 1, que se confundem
PESSOAS = 4
SALAS = 60  # abertas ao mesmo tempo
POR_ENDERECO = 12  # conexões da mesma casa ou escola
SALAS_POR_ENDERECO = 6  # abertas ou à espera do dono: sozinho, ninguém ocupa todas as vagas
LARGADA = 60  # segundos sem dono e sem amigos para a sala poder dar lugar a outra do mesmo endereço
ERROS = 15  # códigos errados por minuto do mesmo endereço
RITMO = 50  # mensagens por segundo de cada um
TAMANHO = {'dono': 12000, 'amigo': 500}
ESPERA = 180  # segundos que a sala aguarda o dono voltar: ele sai da página para mandar o código
PARADA = 900  # sala sem mensagem nenhuma
DURA = 3 * 3600
FILA = 64


class Conexao:
    def __init__(self, ws, n):
        self.ws, self.n = ws, n
        self.fila, self.novas, self.tem = deque(), {}, asyncio.Event()

    def mandar(self, texto):
        if len(self.fila) >= FILA:  # parou de ler: solta, em vez de acumular
            self.fila.clear()
            self.fila.append(None)
        else:
            self.fila.append(texto)
        self.tem.set()

    def mandar_nova(self, de, texto):
        self.novas[de] = texto
        self.tem.set()

    def fechar(self):
        self.fila.append(None)
        self.tem.set()

    async def escrever(self):
        while True:
            await self.tem.wait()
            self.tem.clear()
            while self.fila or self.novas:
                m = self.fila.popleft() if self.fila else self.novas.pop(next(iter(self.novas)))
                if m is None:
                    await self.ws.close(1000)
                    return
                await asyncio.wait_for(self.ws.send_text(m), 10)


class Sala:
    def __init__(self, codigo, endereco):
        self.codigo, self.endereco = codigo, endereco
        self.chaves = {}  # chave de cada um para retomar o lugar quando a rede cai: 0 é o dono
        self.dono, self.amigos = None, {}
        self.criada = self.mexeu = self.sem_dono = time.monotonic()

    def chave_para(self, n):
        self.chaves = {c: i for c, i in self.chaves.items() if i != n}  # uma por lugar: a de quem saiu e perdeu a vaga não vale mais
        chave = secrets.token_urlsafe(16)
        self.chaves[chave] = n
        return chave

    def avisar(self, **m):
        for a in self.amigos.values():
            a.mandar(do_servidor(**m))


salas: dict[str, Sala] = {}
abertas: dict[str, int] = {}
erros: dict[str, deque] = {}


def do_servidor(**m):
    return 's' + json.dumps(m, separators=(',', ':'))


def errou_demais(endereco, errou=False):
    agora = time.monotonic()
    for e in [e for e, d in erros.items() if agora - d[-1] > 60]:
        del erros[e]
    d = erros.get(endereco, deque())
    while d and agora - d[0] > 60:
        d.popleft()
    if errou:
        d.append(agora)
        erros[endereco] = d
    return len(d) >= ERROS


def varrer():
    """Fecha as salas vencidas. Roda a cada entrada: sala esquecida não ocupa vaga."""
    agora = time.monotonic()
    for s in list(salas.values()):
        if agora - s.criada > DURA or agora - s.mexeu > PARADA or (s.dono is None and agora - s.sem_dono > ESPERA):
            encerrar(s)


def encerrar(sala):
    if salas.get(sala.codigo) is not sala:
        return
    del salas[sala.codigo]
    sala.avisar(t='fechou')
    for c in [*sala.amigos.values(), *([sala.dono] if sala.dono else [])]:
        c.fechar()


async def esperar_dono(sala, desde):
    await asyncio.sleep(ESPERA)
    if sala.dono is None and sala.sem_dono == desde:
        encerrar(sala)


def rede(endereco):
    """Em IPv6 cada casa recebe uma faixa /64 inteira: o limite vale para a faixa, e não para cada número dela."""
    try:
        ip = ipaddress.ip_address(endereco)
    except ValueError:
        return endereco
    return str(ipaddress.ip_network((ip, 64), strict=False)) if ip.version == 6 else endereco


def mesma_origem(ws):
    """Só a página do próprio jogo abre a conexão: outro site no navegador da pessoa é recusado."""
    return bool(ws.headers.get('host')) and urlsplit(ws.headers.get('origin', '')).netloc == ws.headers['host']


async def pedido(ws):
    try:
        m = json.loads((await asyncio.wait_for(ws.receive_text(), 10))[:300])
        return m if isinstance(m, dict) else {}
    except (ValueError, KeyError, RuntimeError, asyncio.TimeoutError):
        return {}


def entrar(ws, m, endereco):
    """Devolve (sala, conexão) ou o motivo da recusa."""
    varrer()
    texto = lambda k: m[k] if isinstance(m.get(k), str) else ''  # noqa: E731
    if m.get('t') == 'criar':
        minhas = [s for s in salas.values() if s.endereco == endereco]
        if len(minhas) >= SALAS_POR_ENDERECO:
            # endereço igual não quer dizer a mesma pessoa (escola, rede de celular): sala com gente ou recém-largada não se toca
            largadas = [s for s in minhas if s.dono is None and not s.amigos and time.monotonic() - s.sem_dono > LARGADA]
            if not largadas:
                return 'muitas'
            encerrar(min(largadas, key=lambda s: s.sem_dono))  # a largada há mais tempo dá lugar à nova
        if len(salas) >= SALAS:
            return 'lotado'
        codigo = next(c for c in iter(lambda: ''.join(secrets.choice(LETRAS) for _ in range(5)), '') if c not in salas)
        sala = salas[codigo] = Sala(codigo, endereco)
        sala.dono = Conexao(ws, 0)
        sala.dono.mandar(do_servidor(t='sala', codigo=codigo, chave=sala.chave_para(0), eu=0))
        return sala, sala.dono
    if errou_demais(endereco):
        return 'muitas'
    sala = salas.get(texto('codigo').upper()[:5])
    if m.get('t') == 'voltar' and sala:
        chave = texto('chave')
        n = next((i for c, i in sala.chaves.items() if secrets.compare_digest(c.encode(), chave.encode())), None)
        if n == 0:
            if sala.dono:
                sala.dono.fechar()  # a conexão antiga ficou presa no aparelho
            sala.dono = Conexao(ws, 0)
            sala.dono.mandar(do_servidor(t='sala', codigo=sala.codigo, chave=chave, eu=0, gente=sorted(sala.amigos)))
            return sala, sala.dono
        if n:
            antiga = sala.amigos.get(n)
            if antiga:
                antiga.fechar()
            return sala, sentar(sala, ws, n, chave, novo=not antiga)
    if m.get('t') != 'entrar' or not sala:
        errou_demais(endereco, errou=True)
        return 'nao-existe'
    n = next((i for i in range(1, PESSOAS) if i not in sala.amigos), None)
    return 'cheia' if n is None else (sala, sentar(sala, ws, n, sala.chave_para(n), novo=True))


def sentar(sala, ws, n, chave, novo):
    c = sala.amigos[n] = Conexao(ws, n)
    c.mandar(do_servidor(t='sala', codigo=sala.codigo, chave=chave, eu=n))
    if sala.dono and novo:
        sala.dono.mandar(do_servidor(t='entrou', n=n))
    return c


async def ler(sala, c):
    dono, saldo, antes = c.n == 0, float(RITMO), time.monotonic()
    while True:
        texto = await c.ws.receive_text()
        agora = time.monotonic()
        saldo, antes = min(RITMO, saldo + (agora - antes) * RITMO), agora
        if saldo < 1 or not texto or len(texto) > TAMANHO['dono' if dono else 'amigo']:
            continue
        saldo -= 1
        sala.mexeu = agora
        if agora - sala.criada > DURA:
            encerrar(sala)
            return
        if dono and texto == 'x':  # saiu de propósito: a sala acaba na hora
            encerrar(sala)
            return
        if dono and texto[0] == 'h':
            for a in sala.amigos.values():
                a.mandar(texto)
        elif dono and texto[0] == 'e':
            for a in sala.amigos.values():
                a.mandar_nova(0, texto)
        elif not dono and sala.dono and texto[0] == 'm':
            sala.dono.mandar(f'{c.n}{texto}')
        elif not dono and sala.dono and texto[0] == 'c':
            sala.dono.mandar_nova(c.n, f'{c.n}{texto}')


def sair(sala, c):
    if c.n == 0:
        if sala.dono is c:
            sala.dono, sala.sem_dono = None, time.monotonic()
            if salas.get(sala.codigo) is sala:
                t = asyncio.create_task(esperar_dono(sala, sala.sem_dono))
                esperas.add(t)
                t.add_done_callback(esperas.discard)
    elif sala.amigos.get(c.n) is c:
        del sala.amigos[c.n]
        if sala.dono:
            sala.dono.mandar(do_servidor(t='saiu', n=c.n))


esperas: set = set()


def montar(app):
    @app.websocket('/api/sala')
    async def sala(ws: WebSocket):
        # o nginx põe o endereço em X-Real-IP; serve só para os limites acima, na memória
        endereco = rede(ws.headers.get('x-real-ip') or (ws.client.host if ws.client else ''))
        if not mesma_origem(ws) or abertas.get(endereco, 0) >= POR_ENDERECO:
            await ws.close(1008)
            return
        abertas[endereco] = abertas.get(endereco, 0) + 1
        tarefas, onde = [], None
        try:
            await ws.accept()
            m = await pedido(ws)
            onde = entrar(ws, m, endereco)
            if isinstance(onde, str):
                await ws.send_text(do_servidor(t='erro', q=onde))
                onde = None
                await ws.close(1000)
                return
            tarefas = [asyncio.create_task(ler(*onde)), asyncio.create_task(onde[1].escrever())]
            await asyncio.wait(tarefas, return_when=asyncio.FIRST_COMPLETED)
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            for t in tarefas:
                t.cancel()
            await asyncio.gather(*tarefas, return_exceptions=True)
            if onde:
                sair(*onde)
            abertas[endereco] -= 1
            if not abertas[endereco]:
                del abertas[endereco]
