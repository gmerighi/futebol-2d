"""Uso: aprovar.py            lista os pedidos confirmados que esperam resposta
     aprovar.py sim 3 5     coloca os jogadores 3 e 5 na lista
     aprovar.py nao 4       deixa o 4 de fora (também serve para tirar um já aprovado)"""
import sys
from contextlib import closing

from main import abrir

with closing(abrir()) as con, con:
    if len(sys.argv) > 2 and sys.argv[1] in ('sim', 'nao'):
        for i in map(int, sys.argv[2:]):
            n = con.execute('UPDATE jogadores SET situacao = ? WHERE id = ? AND confirmado_em IS NOT NULL', ({'sim': 'aprovado', 'nao': 'recusado'}[sys.argv[1]], i)).rowcount
            print(i, sys.argv[1] + ': ' + con.execute('SELECT nome FROM jogadores WHERE id = ?', (i,)).fetchone()[0] if n else 'não existe ou não foi confirmado')
    else:
        for r in con.execute("SELECT id, nome, posicao, numero, pele, cabelo, cor FROM jogadores WHERE situacao = 'novo' AND confirmado_em IS NOT NULL ORDER BY confirmado_em, id"):
            print(*r, sep=' | ')
