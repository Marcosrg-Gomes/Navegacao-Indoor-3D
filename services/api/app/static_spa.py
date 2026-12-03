"""Servidor de arquivos estáticos adaptado para Single Page Applications (SPA).

Responsabilidades arquiteturais:
- Servir os bundles compilados do painel administrativo (`/admin`) e do aplicativo do
  visitante (`/`) diretamente pelo FastAPI em implantação integrada (`app/main.py`).
- Permitir recarregamento (F5) em rotas de cliente React/Expo sem quebrar o roteamento,
  retornando `index.html` apenas quando o caminho não possui extensão de arquivo e não
  pertence aos prefixos de API/ativos (`/api/`, `/static/`).
"""
from pathlib import Path

from starlette.exceptions import HTTPException
from starlette.staticfiles import StaticFiles


class SPAStaticFiles(StaticFiles):
    """Serve client routes on refresh, but never turn missing assets into HTML.

    Subclasse de `StaticFiles` que intercepta apenas erro 404 de rotas sem extensão
    (ex.: `/admin/lojas` ou `/mapa`) para entregar `index.html`. Arquivos ausentes com
    extensão (`.js`, `.css`, `.png`, `.glb`) ou caminhos de API preservam o 404 real.
    """

    async def get_response(self, path, scope):
        """Resolve o arquivo estático ou faz fallback para `index.html` em rotas da SPA.

        Parâmetros:
            path (str): Caminho relativo dentro do diretório montado.
            scope (dict): Escopo ASGI da requisição HTTP.

        Retorno:
            Response: Arquivo solicitado ou `index.html` para fallback de rota client-side.

        Exceções:
            HTTPException: Repassada quando o erro não for 404, quando houver sufixo de
                arquivo (`Path(path).suffix`) ou quando iniciar com `api/` ou `static/`.
        """
        try:
            return await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code != 404 or Path(path).suffix or path.startswith(("api/", "static/")):
                raise
            return await super().get_response("index.html", scope)
