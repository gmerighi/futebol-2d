"""Futebol 2D: novidades por e-mail e "Seu jogador no jogo".

O e-mail é opcional no jogador: com ele, só vale o que se confirma pelo link recebido; sem ele, o pedido já entra na
fila. Nos dois casos, o jogador espera a aprovação do dono do jogo (aprovar.py) antes de aparecer. Cancelar apaga o
cadastro. Não guarda IP.
"""
import hashlib
import logging
import os
import re
import secrets
import smtplib
import sqlite3
import ssl
from contextlib import closing
from typing import Literal

from fastapi import BackgroundTasks, FastAPI, HTTPException
from pydantic import BaseModel, Field

import salas
from mensagens import aviso_ao_dono, boas_vindas, confirmar_jogador, confirmar_novidades, jogador_recebido
from partidas import montar

BANCO = os.environ.get('FUTEBOL_BANCO', '/var/lib/futebol/inscritos.db')
SITE = os.environ.get('FUTEBOL_SITE', 'https://futebol.glamos.online')
# sem = nem ?: "=?utf-8?q?...?=" seria decodificado no cabeçalho e viraria outro destinatário
EMAIL = re.compile(r"(?=[^@]{1,64}@)[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}")
NOME = re.compile(r'[A-Za-zÀ-ÖØ-öø-ÿ]+(?:[ -][A-Za-zÀ-ÖØ-öø-ÿ]+){0,2}')
VALE = '-48 hours'  # validade do link
POR_PESSOA = 3  # e-mails de confirmação por dia para a mesma caixa
TETO = 200  # por dia no total, para ninguém usar o serviço para encher caixas alheias
POR_EMAIL = 5  # jogadores por responsável
SEM_EMAIL = 50  # jogadores sem e-mail por dia no total: cada um vira um aviso ao dono

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
log = logging.getLogger('uvicorn.error')


def abrir():
    con = sqlite3.connect(BANCO, timeout=5)
    con.executescript("""
    CREATE TABLE IF NOT EXISTS inscritos (email TEXT PRIMARY KEY, codigo TEXT NOT NULL UNIQUE, confirmado_em TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS jogadores (id INTEGER PRIMARY KEY, email TEXT NOT NULL, codigo TEXT NOT NULL UNIQUE,
      nome TEXT NOT NULL, posicao TEXT NOT NULL, numero INTEGER NOT NULL, pele INTEGER NOT NULL, cabelo TEXT NOT NULL, cor INTEGER NOT NULL,
      novidades INTEGER NOT NULL, criado_em TEXT NOT NULL DEFAULT (datetime('now')), confirmado_em TEXT, situacao TEXT NOT NULL DEFAULT 'novo');
    CREATE TABLE IF NOT EXISTS pedidos (chave TEXT PRIMARY KEY, email TEXT NOT NULL, jogador INTEGER, em TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS envios (caixa TEXT NOT NULL, em TEXT NOT NULL DEFAULT (datetime('now')));
    """)
    return con


def caixa_de(email):
    """A caixa que recebe de fato: nome+1@ e nome+2@ são a mesma, e o Gmail ignora os pontos. Só para contar."""
    nome, dominio = email.split('@')
    nome = nome.split('+')[0] or nome
    if dominio in ('gmail.com', 'googlemail.com'):
        nome, dominio = nome.replace('.', ''), 'gmail.com'
    return f'{nome}@{dominio}'


def resumo(token):
    return hashlib.sha256(token.encode()).hexdigest()  # o banco guarda só o resumo: quem ler o arquivo não confirma por ninguém


def enviar(email, m):
    """O endereço não vai para o log."""
    m['From'] = os.environ['SMTP_FROM']
    m['To'] = email
    try:
        with smtplib.SMTP_SSL(os.environ['SMTP_HOST'], int(os.environ.get('SMTP_PORT', '465')), timeout=20, context=ssl.create_default_context()) as s:
            s.login(os.environ['SMTP_USER'], os.environ['SMTP_PASS'])
            s.send_message(m, from_addr=os.environ['SMTP_USER'], to_addrs=[email])
    except (OSError, smtplib.SMTPException) as e:
        log.error('e-mail não enviado: %s', type(e).__name__)


class Novidades(BaseModel):
    email: str = Field(max_length=254)
    site: str = Field(default='', max_length=200)  # campo escondido: só robô preenche


class Jogador(Novidades):
    email: str = Field(default='', max_length=254)  # vazio: sem link de confirmação
    nome: str = Field(max_length=40)
    posicao: Literal['atacante', 'goleiro']
    numero: int = Field(ge=1, le=99)
    pele: int = Field(ge=0, le=5)
    cabelo: Literal['curto', 'espetado', 'topete', 'franja', 'cacheado']
    cor: int = Field(ge=0, le=5)
    responsavel: Literal[True]
    novidades: bool = False


class Chave(BaseModel):
    chave: str = Field(min_length=20, max_length=100)


def endereco(p):
    email = p.email.strip().lower()
    if not EMAIL.fullmatch(email):
        raise HTTPException(422, 'E-mail inválido')
    return email


def conferir_teto(con):
    """Antes de qualquer consulta pelo e-mail: no limite, todo endereço recebe a mesma resposta."""
    if con.execute("SELECT count(*) FROM envios WHERE em > datetime('now', '-1 day')").fetchone()[0] >= TETO:
        raise HTTPException(503, 'Muitos pedidos hoje')


def registrar(con, email, jogador=None):
    """Conta o envio e devolve o token do link, ou None quando a caixa já recebeu os de hoje."""
    if con.execute("SELECT count(*) FROM envios WHERE caixa = ? AND em > datetime('now', '-1 day')", (caixa_de(email),)).fetchone()[0] >= POR_PESSOA:
        return None
    token = secrets.token_urlsafe(32)
    con.execute('INSERT INTO envios (caixa) VALUES (?)', (caixa_de(email),))
    con.execute('INSERT INTO pedidos (chave, email, jogador) VALUES (?, ?, ?)', (resumo(token), email, jogador))
    return token


def conferir_envio():
    if not all(os.environ.get(v) for v in ('SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM')):
        raise HTTPException(503, 'Envio não configurado')


@app.post('/api/inscrever')
def inscrever(p: Novidades, depois: BackgroundTasks):
    email = endereco(p)
    if p.site:
        return {'ok': True}
    conferir_envio()
    with closing(abrir()) as con, con:
        con.execute('BEGIN IMMEDIATE')
        conferir_teto(con)
        ja = con.execute('SELECT 1 FROM inscritos WHERE email = ?', (email,)).fetchone()
        token = None if ja else registrar(con, email)
    if token:
        depois.add_task(enviar, email, confirmar_novidades(SITE, token))
    return {'ok': True}  # a mesma resposta em todos os casos: não revela quem é inscrito


def guardar(con, p, email, nome):
    # número sorteado: o de um cadastro apagado não volta em outro, e a aprovação vale só para quem foi visto
    return con.execute('INSERT INTO jogadores (id, email, codigo, nome, posicao, numero, pele, cabelo, cor, novidades) VALUES (?,?,?,?,?,?,?,?,?,?)',
                       (10**8 + secrets.randbelow(9 * 10**8), email, secrets.token_urlsafe(24), nome, p.posicao, p.numero, p.pele, p.cabelo, p.cor, p.novidades)).lastrowid


def sem_email(p, nome, depois):
    """Sem link a confirmar: vai direto para a fila de aprovação."""
    with closing(abrir()) as con, con:
        con.execute('BEGIN IMMEDIATE')
        if con.execute("SELECT count(*) FROM jogadores WHERE email = '' AND criado_em > datetime('now', '-1 day')").fetchone()[0] >= SEM_EMAIL:
            raise HTTPException(503, 'Muitos pedidos hoje')
        novo = guardar(con, p, '', nome)
        con.execute("UPDATE jogadores SET confirmado_em = datetime('now') WHERE id = ?", (novo,))
    if os.environ.get('AVISO_EMAIL'):
        depois.add_task(enviar, os.environ['AVISO_EMAIL'], aviso_ao_dono(novo))
    return {'ok': True}


@app.post('/api/jogador')
def jogador(p: Jogador, depois: BackgroundTasks):
    # as novidades precisam de um endereço; o jogador, não
    email, nome = endereco(p) if p.novidades or p.email.strip() else '', ' '.join(p.nome.split())
    if len(nome) > 16 or not NOME.fullmatch(nome):
        raise HTTPException(422, 'Nome inválido')
    if p.site:
        return {'ok': True}
    if not email:
        return sem_email(p, nome, depois)
    conferir_envio()
    token = None
    with closing(abrir()) as con, con:
        con.execute('BEGIN IMMEDIATE')
        conferir_teto(con)
        if con.execute('SELECT count(*) FROM jogadores WHERE email = ? AND confirmado_em IS NOT NULL', (email,)).fetchone()[0] < POR_EMAIL:
            novo = guardar(con, p, email, nome)
            token = registrar(con, email, novo)
            if not token:
                con.execute('DELETE FROM jogadores WHERE id = ?', (novo,))  # sem link não há como confirmar: não guarda
    if token:
        depois.add_task(enviar, email, confirmar_jogador(SITE, token))
    return {'ok': True}


@app.post('/api/confirmar')
def confirmar(c: Chave, depois: BackgroundTasks):
    with closing(abrir()) as con, con:
        con.execute('BEGIN IMMEDIATE')
        quem = con.execute("SELECT email, jogador FROM pedidos WHERE chave = ? AND em > datetime('now', ?)", (resumo(c.chave), VALE)).fetchone()
        if not quem:
            raise HTTPException(410, 'Link vencido ou já usado')
        email, qual = quem
        con.execute('DELETE FROM pedidos WHERE chave = ?', (resumo(c.chave),))
        novidades = qual is None
        if qual is not None:
            feito = con.execute("UPDATE jogadores SET confirmado_em = datetime('now') WHERE id = ? RETURNING codigo, novidades", (qual,)).fetchone()
            if not feito:
                raise HTTPException(410, 'Link vencido ou já usado')
            depois.add_task(enviar, email, jogador_recebido(SITE, feito[0]))
            if os.environ.get('AVISO_EMAIL'):  # depois do e-mail da pessoa: se este falhar, o dela já saiu
                depois.add_task(enviar, os.environ['AVISO_EMAIL'], aviso_ao_dono(qual))
            novidades = bool(feito[1])
        if novidades and con.execute('INSERT INTO inscritos (email, codigo) VALUES (?, ?) ON CONFLICT (email) DO NOTHING', (email, secrets.token_urlsafe(24))).rowcount:
            depois.add_task(enviar, email, boas_vindas(SITE, con.execute('SELECT codigo FROM inscritos WHERE email = ?', (email,)).fetchone()[0]))
    return {'ok': True}


@app.post('/api/cancelar')
def cancelar(c: Chave):
    with closing(abrir()) as con, con:
        if not (con.execute('DELETE FROM inscritos WHERE codigo = ?', (c.chave,)).rowcount + con.execute('DELETE FROM jogadores WHERE codigo = ?', (c.chave,)).rowcount):
            raise HTTPException(410, 'Link inválido')
    return {'ok': True}


@app.get('/api/jogadores')
def jogadores():
    """Lista pública: só os aprovados, sem e-mail."""
    with closing(abrir()) as con:
        r = con.execute("SELECT id, nome, posicao, numero, pele, cabelo, cor FROM jogadores WHERE situacao = 'aprovado' AND confirmado_em IS NOT NULL ORDER BY confirmado_em, id").fetchall()
    return [dict(zip(('id', 'nome', 'posicao', 'numero', 'pele', 'cabelo', 'cor'), x)) for x in r]


montar(app, abrir, modos=('1x1', '2x2', '3x3', '4x4', '5x5', '7x7', '10x10', 'goleiro', 'time', 'copa', 'maluca', 'amigos', 'bolinha'), fora=('amigo',))  # 'amigo' é quem entrou na sala: a partida já conta para quem criou
salas.montar(app)
