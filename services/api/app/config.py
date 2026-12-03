"""Configurações centrais e validação de variáveis de ambiente da API FastAPI.

Responsabilidades arquiteturais:
- Carregar credenciais, URL do banco de dados e parâmetros de rate limiting via `pydantic-settings`
  (lendo de variáveis de ambiente ou arquivo `.env`).
- Bloquear a inicialização da API caso valores inseguros de exemplo do repositório sejam usados
  em `DATABASE_URL`, `ADMIN_API_KEY` ou `SECRET_KEY`.
- Expor `get_settings()` com cache (`@lru_cache`) para compartilhamento entre `database.py`,
  `auth.py`, `main.py` e roteadores.
"""
import re
from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Valores de exemplo conhecidos que não devem ser reutilizados em execução real.
INSECURE_EXAMPLE_VALUES = {
    "DATABASE_URL": {
        "mysql+pymysql://root:password@localhost:3306/navegacao_indoor",
    },
    "ADMIN_API_KEY": {"minha-chave-secreta-admin-2024"},
    "SECRET_KEY": {"chave-secreta-jwt-navegacao-indoor"},
}

class Settings(BaseSettings):
    """Modelo de configurações da aplicação validado na inicialização.

    Principais parâmetros:
    - `DATABASE_URL`: String de conexão SQLAlchemy (MySQL em produção ou SQLite em testes/demos).
    - `ADMIN_API_KEY`: Chave compartilhada de administrador (mínimo de 32 caracteres).
    - `ADMIN_API_KEYS`: Dicionário opcional `{identificador_admin: chave}` para auditoria nominal.
    - `SECRET_KEY`: Segredo da aplicação (não pode ser vazio nem valor de exemplo).
    - `*_RATE_LIMIT` e `*_RATE_WINDOW_SECONDS`: Limites das janelas deslizantes nos endpoints
      públicos de diagnósticos (`/api/diagnostics/events`), cálculo de rotas (`/api/routes`)
      e matriz de distâncias (`/api/routes/distances`).
    """
    DATABASE_URL: str
    ADMIN_API_KEY: str
    ADMIN_API_KEYS: dict[str, str] = Field(default_factory=dict)
    SECRET_KEY: str
    DEBUG: bool = True
    DIAGNOSTICS_RATE_LIMIT: int = Field(default=60, ge=1, le=600)
    DIAGNOSTICS_RATE_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)
    ROUTES_RATE_LIMIT: int = Field(default=30, ge=1, le=600)
    ROUTES_RATE_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)
    ROUTE_DISTANCES_RATE_LIMIT: int = Field(default=20, ge=1, le=600)
    ROUTE_DISTANCES_RATE_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)
    APP_TITLE: str = "API Navegação Indoor"
    APP_VERSION: str = "1.0.0"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @field_validator("DATABASE_URL", "ADMIN_API_KEY", "SECRET_KEY")
    @classmethod
    def validar_configuracao_segura(cls, value: str, info):
        """Impede uso de valores vazios, fracos ou copiados diretamente do arquivo de exemplo.

        Regras:
        - Remove espaços nas extremidades e rejeita string vazia.
        - Rejeita valores presentes em `INSECURE_EXAMPLE_VALUES`.
        - Exige ao menos 32 caracteres especificamente para `ADMIN_API_KEY`.
        """
        value = value.strip()
        if not value:
            raise ValueError(f"Configure {info.field_name} com um valor não vazio")
        if value in INSECURE_EXAMPLE_VALUES[info.field_name]:
            raise ValueError(f"Configure {info.field_name} com um valor próprio e seguro")
        if info.field_name == "ADMIN_API_KEY" and len(value) < 32:
            raise ValueError("Configure ADMIN_API_KEY com ao menos 32 caracteres")
        return value

    @field_validator("ADMIN_API_KEYS")
    @classmethod
    def validar_chaves_nomeadas(cls, value):
        """Valida credenciais administrativas individuais usadas na trilha de auditoria.

        Regras:
        - Cada nome de operador deve seguir `[A-Za-z0-9_.-]{1,80}`.
        - Cada chave secreta deve ter ao menos 16 caracteres.
        - Chaves duplicadas entre operadores diferentes são proibidas para evitar ambiguidade
          na identificação de autoria da auditoria.
        """
        if any(not re.fullmatch(r"[A-Za-z0-9_.-]{1,80}", name) or len(key) < 16 for name, key in value.items()):
            raise ValueError("Use identificadores de até 80 caracteres e chaves de pelo menos 16 caracteres")
        if len(set(value.values())) != len(value):
            raise ValueError("Cada administrador deve possuir uma chave diferente")
        return value

@lru_cache
def get_settings() -> Settings:
    """
    Retorna as configurações da aplicação.
    O uso do @lru_cache garante que as variáveis de ambiente 
    sejam lidas apenas uma vez.
    """
    return Settings()
