"""Ponto de entrada ASGI da aplicação FastAPI de Navegação Indoor.

Responsabilidades arquiteturais:
- Inicializar o ciclo de vida (`lifespan`) garantindo criação de tabelas e migrações
  idempotentes antes de aceitar requisições.
- Configurar CORS para clientes externos (apps visitante e admin via `X-API-Key`),
  expondo o cabeçalho `X-Error-Code` usado no tratamento semântico de falhas de rota.
- Registrar os roteadores HTTP públicos (`/api`) e administrativos (`/api/admin`), além
  do handler global de `IntegrityError` (HTTP 409).
- Servir ativos estáticos (`/static`, incluindo plantas baixas e modelos 3D `.glb`) e
  os bundles SPA compilados (`/admin` e `/`), mantendo prioridade das rotas de API.
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.database import Base, engine
from app.routers import public, admin
from app.static_spa import SPAStaticFiles
from app.migrations import upgrade_schema

# Único ponto que conecta API, painéis SPA e arquivos publicados. Os aplicativos
# não servem conteúdo por conta própria na implantação integrada.
settings = get_settings()

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Prepara o schema antes de aceitar requisições.

    `create_all` cobre instalações novas; `upgrade_schema` preserva registros de
    instalações existentes com ajustes compatíveis. A ordem evita que uma
    migração dependa de tabela ainda inexistente.

    Parâmetros:
        app (FastAPI): Instância da aplicação ASGI em inicialização.
    """
    # Cria todas as tabelas na inicialização
    Base.metadata.create_all(bind=engine)
    upgrade_schema(engine)
    yield

app = FastAPI(
    title=settings.APP_TITLE,
    description="Sistema de navegação indoor para shopping centers",
    version=settings.APP_VERSION,
    lifespan=lifespan
)

# Adicionando CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    # The clients authenticate administrative calls with an X-API-Key header,
    # not browser cookies.  Credentials therefore are unnecessary and cannot
    # be combined safely with a wildcard origin in browsers.
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Error-Code"],
)

# Incluindo os routers
app.include_router(public.router, prefix="/api", tags=["public"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])

from sqlalchemy.exc import IntegrityError
from fastapi.responses import JSONResponse, RedirectResponse


@app.exception_handler(IntegrityError)
async def integrity_error_handler(request, exc):
    """Converte violações de integridade do banco (UNIQUE/FK/CHECK) em HTTP 409 legível.

    Parâmetros:
        request (Request): Requisição HTTP que originou o erro.
        exc (IntegrityError): Exceção SQLAlchemy capturada no commit/flush.

    Retorno:
        JSONResponse: Status 409 Conflict com mensagem amigável ao usuário/operador.
    """
    return JSONResponse(status_code=409, content={"detail": "Código ou vínculo já utilizado. Revise o cadastro."})

# Montagem de arquivos estáticos (plantas baixas e painel admin)
import mimetypes
import os
from fastapi.staticfiles import StaticFiles

# Registra MIME types ausentes no Windows para servir binários 3D corretamente.
mimetypes.add_type("model/gltf-binary", ".glb")
mimetypes.add_type("model/gltf+json", ".gltf")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("application/wasm", ".wasm")

static_dir = os.path.join(os.path.dirname(__file__), "static")
plantas_dir = os.path.join(static_dir, "plantas")
admin_dist = os.path.join(static_dir, "admin")

os.makedirs(plantas_dir, exist_ok=True)
os.makedirs(admin_dist, exist_ok=True)

@app.get("/admin", include_in_schema=False)
def admin_entry():
    """Redireciona `/admin` (sem barra final) para `/admin/` (307) para resolver assets relativos da SPA."""
    return RedirectResponse("/admin/", status_code=307)


app.mount("/static", StaticFiles(directory=static_dir), name="static")
app.mount("/admin", SPAStaticFiles(directory=admin_dist, html=True), name="admin")

@app.get("/health")
def health_check():
    """
    Root endpoint para checagem de saúde da API.

    Retorno:
        dict: `{"status": "ok", "versao": settings.APP_VERSION}` (HTTP 200).
    """
    return {"status": "ok", "versao": settings.APP_VERSION}


visitor_dist = os.path.join(static_dir, "visitor")
if os.path.isfile(os.path.join(visitor_dist, "index.html")):
    # Montado por último: /api, /admin e /static devem prevalecer sobre o
    # fallback da SPA do visitante para que chamadas da API nunca virem HTML.
    app.mount("/", SPAStaticFiles(directory=visitor_dist, html=True), name="visitor")
else:
    # Quando o build estático do visitante não existe (ex.: modo API-only), expõe o health check em `/`.
    app.add_api_route("/", health_check, methods=["GET"])

