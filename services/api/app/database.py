"""Configuração de persistência SQLAlchemy (engine, fábrica de sessões e base ORM).

Responsabilidades arquiteturais:
- Inicializar o `engine` do SQLAlchemy a partir de `Settings.DATABASE_URL`, adaptando
  `connect_args` para SQLite (`check_same_thread=False`) quando usado em demos/testes
  e mantendo `pool_pre_ping=True` para resiliência de conexões MySQL em produção.
- Expor `SessionLocal`, `Base` (herdada por todos os modelos em `app/models/`) e a
  dependência FastAPI `get_db()` para injeção e fechamento seguro de sessões por requisição.
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import get_settings

settings = get_settings()

connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    # No SQLite, o FastAPI pode atender requisições em threads distintas do worker;
    # desabilitar check_same_thread evita erro de acesso cross-thread.
    connect_args["check_same_thread"] = False

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    """
    Função de dependência para obter a sessão do banco de dados e garantir seu fechamento.

    Uso:
        Injetada via `Depends(get_db)` nos endpoints públicos, administrativos e no
        contexto de auditoria (`admin_context`).

    Retorno (Generator[Session, None, None]):
        Sessão SQLAlchemy aberta para a duração da requisição HTTP e fechada no `finally`.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
