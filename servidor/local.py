"""O jogo com as salas neste computador, para testar antes de publicar. No celular, abra o endereço do computador na mesma rede Wi-Fi.
Uso, na pasta do projeto: uv run --with-requirements servidor/requirements.txt uvicorn local:app --app-dir servidor --host 0.0.0.0 --port 8877
"""
import os
import tempfile
from pathlib import Path

os.environ.setdefault('FUTEBOL_BANCO', os.path.join(tempfile.mkdtemp(), 'local.db'))
from fastapi import HTTPException  # noqa: E402
from fastapi.responses import FileResponse  # noqa: E402

from main import app  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
PASTAS = {'design', 'fontes', 'musica'}
ARQUIVOS = {'index.html', 'estilo.css', 'jogo.js', 'controles.js', 'som.js', 'partidas.js', 'estilos.js', 'sala.js', 'bichos.js'}


@app.get('/jogar/{nome:path}')
def jogar(nome: str):
    """Só o que o jogo usa: a rede da casa não enxerga o resto da pasta."""
    caminho = (RAIZ / (nome or 'index.html')).resolve()
    parte = caminho.relative_to(RAIZ).parts if caminho.is_relative_to(RAIZ) else ('',)
    if not caminho.is_file() or not (parte[0] in PASTAS or (len(parte) == 1 and parte[0] in ARQUIVOS)):
        raise HTTPException(404)
    return FileResponse(caminho, headers={'Cache-Control': 'no-store'})
