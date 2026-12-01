/**
 * ============================================================================
 * database.py — Conexão com banco de dados (SQLAlchemy)
 * ============================================================================
 *
 * Este arquivo configura a engine do SQLAlchemy e a sessão de banco de dados.
 *
 * BANCO DE DADOS PRINCIPAL: MySQL (produção)
 *   - Quando DATABASE_URL começa com "mysql+pymysql://", usa MySQL.
 *   - Todas as alterações (CRUD de pisos, nós, arestas, lojas, QR Codes,
 *     auditoria) são salvas permanentemente no MySQL.
 *
 * DEMONSTRAÇÃO LOCAL: SQLite temporário
 *   - Quando DATABASE_URL começa com "sqlite", usa SQLite em arquivo temporário.
 *   - Usado apenas pelo mini_server.py para testes locais isolados.
 *   - NÃO altera o MySQL existente. Banco é criado a cada execução e descartado.
 *
 * A escolha entre MySQL e SQLite é feita automaticamente com base no prefixo
 * da DATABASE_URL (definida em config.py).
 *
 * Componentes:
 *   - engine: conexão com o banco (com pool_pre_ping para reconexão automática)
 *   - SessionLocal: fábrica de sessões (autocommit=False, autoflush=False)
 *   - Base: classe base para modelos declarativos (SQLAlchemy ORM)
 *   - get_db(): dependência FastAPI que provê uma sessão e garante fechamento
 * ============================================================================
 */
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import get_settings

settings = get_settings()

# check_same_thread=False é necessário apenas para SQLite (permite múltiplas threads)
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

# Engine SQLAlchemy: pool_pre_ping=True verifica conexão antes de usar (evita erros de conexão perdida)
engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)

# SessionLocal: fábrica de sessões do banco de dados
# autocommit=False: alterações só são salvas com commit explícito
# autoflush=False: não envia alterações ao banco automaticamente
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base: classe base para todos os modelos ORM (aresta, piso, no, shopping, etc.)
Base = declarative_base()

/**
 * get_db — Função de dependência para obter sessão do banco
 *
 * Usada pelo FastAPI como dependency injection em endpoints.
 * Garante que a sessão seja fechada após o uso, mesmo em caso de erro.
 *
 * Uso:
 *   @app.get("/exemplo")
 *   def exemplo(db: Session = Depends(get_db)):
 *       ...
 */
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
