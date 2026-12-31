"""Contagem anônima de partidas. O jogo avisa quando uma partida começa, a cada 30 segundos e quando termina.

Cada partida leva dois códigos sorteados: o dela e o da visita, que só existe enquanto a página está aberta.
Guarda o tipo de aparelho (sistema, modelo e navegador), e nunca nome, IP ou código que reconheça a pessoa em outra visita. O mesmo arquivo serve o Futebol 2D e A Última Forja.
"""
import time
from contextlib import closing
from typing import Literal

from fastapi import HTTPException, Response
from pydantic import BaseModel, Field

SINAL = 30  # segundos entre dois avisos do jogo
TETO = 5000  # partidas novas por dia: acima disso é abuso, e não gente jogando
DIAS = 30  # quantos dias o painel mostra, no horário de Brasília
GUARDA = 60  # segundos em que os números da página inicial valem sem nova consulta ao banco


class Aparelho(BaseModel):
    sistema: Literal['iPhone', 'iPad', 'Android', 'Windows', 'Mac', 'Linux', 'ChromeOS', 'Outro']
    versao: str = Field(default='', pattern=r'^[0-9.]{0,12}$')
    modelo: str = Field(default='', pattern=r'^[\w .,()+/-]{0,40}$')
    navegador: Literal['Chrome', 'Safari', 'Samsung', 'Firefox', 'Edge', 'Opera', 'Outro'] = 'Outro'


class Partida(BaseModel):
    id: str = Field(pattern=r'^[0-9a-f]{32}$')
    visita: str = Field(pattern=r'^[0-9a-f]{32}$')
    modo: str = Field(max_length=20)
    fim: Literal['vitoria', 'empate', 'derrota'] | None = None
    meus: int | None = Field(default=None, ge=0, le=99)
    deles: int | None = Field(default=None, ge=0, le=99)
    aparelho: Aparelho | None = None


def montar(app, abrir, modos, fora=()):
    """`modos`: os aceitos. `fora`: aceitos que valem como tempo de jogo, mas não como partida."""

    def banco():
        con = abrir()
        con.execute("""CREATE TABLE IF NOT EXISTS partidas (id TEXT PRIMARY KEY, visita TEXT NOT NULL, modo TEXT NOT NULL,
            inicio INTEGER NOT NULL, ultimo INTEGER NOT NULL, segundos INTEGER NOT NULL DEFAULT 0, fim TEXT, meus INTEGER, deles INTEGER,
            conta INTEGER NOT NULL DEFAULT 1)""")
        con.execute('CREATE INDEX IF NOT EXISTS partidas_inicio ON partidas (inicio)')
        con.execute("""CREATE TABLE IF NOT EXISTS aparelhos (visita TEXT PRIMARY KEY, sistema TEXT NOT NULL, versao TEXT NOT NULL,
            modelo TEXT NOT NULL, navegador TEXT NOT NULL)""")
        return con

    @app.post('/api/partida', status_code=204)
    def partida(p: Partida):
        if p.modo not in modos and p.modo not in fora:
            raise HTTPException(422, 'Modo inválido')
        agora = int(time.time())
        with closing(banco()) as con, con:
            con.execute('BEGIN IMMEDIATE')
            novo = not con.execute('SELECT 1 FROM partidas WHERE id = ?', (p.id,)).fetchone()
            # aba escondida não avisa: o intervalo conta só até um sinal e meio, para a pausa não virar tempo de jogo
            con.execute("""UPDATE partidas SET segundos = segundos + min(? - ultimo, ?), ultimo = ?, fim = ?, meus = ?, deles = ?
                WHERE id = ? AND visita = ? AND fim IS NULL""", (agora, SINAL * 3 // 2, agora, p.fim, p.meus, p.deles, p.id, p.visita))
            if novo and con.execute('SELECT count(*) FROM partidas WHERE inicio > ?', (agora - 86400,)).fetchone()[0] >= TETO:
                raise HTTPException(503, 'Muitas partidas hoje')
            if novo:
                con.execute('INSERT INTO partidas (id, visita, modo, inicio, ultimo, fim, meus, deles, conta) VALUES (?,?,?,?,?,?,?,?,?)',
                            (p.id, p.visita, p.modo, agora, agora, p.fim, p.meus, p.deles, p.modo in modos))
            # o aparelho é da visita, e só entra se ela tiver partida guardada
            if p.aparelho and con.execute('SELECT 1 FROM partidas WHERE id = ? AND visita = ?', (p.id, p.visita)).fetchone():
                a = p.aparelho
                con.execute("""INSERT INTO aparelhos (visita, sistema, versao, modelo, navegador) VALUES (?,?,?,?,?)
                    ON CONFLICT (visita) DO UPDATE SET versao = excluded.versao, modelo = excluded.modelo WHERE modelo = '' AND excluded.modelo <> ''""",
                            (p.visita, a.sistema, a.versao, a.modelo, a.navegador))

    guardado = {'ate': 0.0}

    @app.get('/api/numeros')
    def numeros(r: Response):
        """Público, para a página inicial: só o total de partidas e o tempo jogado."""
        r.headers['Cache-Control'] = f'public, max-age={GUARDA}'
        agora = time.monotonic()
        if agora >= guardado['ate']:
            with closing(banco()) as con:
                partidas, segundos = con.execute('SELECT coalesce(sum(conta), 0), coalesce(sum(segundos), 0) FROM partidas').fetchone()
            guardado.update(ate=agora + GUARDA, numeros={'partidas': partidas, 'segundos': segundos})
        return guardado['numeros']

    @app.get('/api/painel')
    def painel(r: Response):
        """Só para o dono: o nginx não publica este endereço; o painel do Mac lê por SSH."""
        r.headers['Cache-Control'] = 'no-store'
        agora = int(time.time())
        nomes = ('partidas', 'visitas', 'terminadas', 'segundos')
        with closing(banco()) as con:
            ativos = con.execute('SELECT count(DISTINCT visita) FROM partidas WHERE fim IS NULL AND ultimo > ?', (agora - SINAL * 7 // 3,)).fetchone()[0]
            total = con.execute("""SELECT coalesce(sum(conta), 0), count(DISTINCT visita), coalesce(sum(conta AND fim IS NOT NULL), 0),
                coalesce(sum(segundos), 0) FROM partidas""").fetchone()
            dias = con.execute("""SELECT date(inicio, 'unixepoch', '-3 hours') AS dia, sum(conta), count(DISTINCT visita), sum(conta AND fim IS NOT NULL),
                sum(segundos) FROM partidas WHERE inicio > ? GROUP BY dia ORDER BY dia DESC LIMIT ?""", (agora - (DIAS + 1) * 86400, DIAS)).fetchall()
            por_modo = con.execute("""SELECT modo, count(*), sum(fim IS NOT NULL), coalesce(sum(fim = 'vitoria'), 0), sum(segundos) FROM partidas
                WHERE conta GROUP BY modo ORDER BY count(*) DESC, modo""").fetchall()
            aparelhos = con.execute("""SELECT coalesce(sistema, ''), coalesce(modelo, ''), coalesce(navegador, ''), count(DISTINCT p.visita), sum(conta), sum(segundos),
                count(DISTINCT CASE WHEN fim IS NULL AND ultimo > ? THEN p.visita END)
                FROM partidas p LEFT JOIN aparelhos a ON a.visita = p.visita GROUP BY 1, 2, 3 ORDER BY 5 DESC, 4 DESC, 1, 2, 3 LIMIT 100""", (agora - SINAL * 7 // 3,)).fetchall()
            hoje = con.execute("SELECT date(?, 'unixepoch', '-3 hours')", (agora,)).fetchone()[0]
        return {'agora': ativos, 'hoje': hoje, 'total': dict(zip(nomes, total)),
                'dias': [dict(zip(('dia', *nomes), d)) for d in dias],
                'modos': [dict(zip(('modo', 'partidas', 'terminadas', 'vitorias', 'segundos'), m)) for m in por_modo],
                'aparelhos': [dict(zip(('sistema', 'modelo', 'navegador', 'visitas', 'partidas', 'segundos', 'agora'), a)) for a in aparelhos]}
