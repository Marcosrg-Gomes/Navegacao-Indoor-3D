import re
from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

/**
 * ============================================================================
 * config.py — Configurações da API FastAPI
 * ============================================================================
 *
 * Este arquivo define todas as variáveis de ambiente e validações de configuração
 * da API. É lido uma vez na inicialização (via @lru_cache em get_settings()).
 *
 * BANCO DE DADOS PRINCIPAL: MySQL
 *   DATABASE_URL deve apontar para um servidor MySQL em produção.
 *   Exemplo (valor de exemplo inseguro, NÃO usar em produção):
 *     mysql+pymysql://root:password@localhost:3306/navegacao_indoor
 *
 * Em demonstração local (mini_server.py), usa SQLite temporário e NÃO toca
 * no MySQL. Para salvar permanentemente, configure .env com DATABASE_URL do MySQL.
 *
 * VALIDAÇÕES DE SEGURANÇA:
 *   - DATABASE_URL, ADMIN_API_KEY, SECRET_KEY: não podem estar vazios
 *   - Não podem ser iguais aos valores de exemplo inseguros
 *   - ADMIN_API_KEY: mínimo 32 caracteres
 *   - ADMIN_API_KEYS: identificadores até 80 chars, chaves mínimo 16 chars,
 *     cada admin deve ter uma chave diferente
 *
 * LIMITES DE TAXA (rate limits, por endereço de conexão, por processo):
 *   - DIAGNOSTICS_RATE_LIMIT: 60 req/60s
 *   - ROUTES_RATE_LIMIT: 30 req/60s
 *   - ROUTE_DISTANCES_RATE_LIMIT: 20 req/60s
 * ============================================================================
 */
INSECURE_EXAMPLE_VALUES = {
    "DATABASE_URL": {
        "mysql+pymysql://root:password@localhost:3306/navegacao_indoor",
    },
    "ADMIN_API_KEY": {"minha-chave-secreta-admin-2024"},
    "SECRET_KEY": {"chave-secreta-jwt-navegacao-indoor"},
}

/**
 * Settings — Configurações tipadas da aplicação (Pydantic BaseSettings)
 *
 * Todas as variáveis são lidas do arquivo .env (ou variáveis de ambiente do
 * sistema). Nunca coloque valores reais no Git; use apenas .env.example.
 */
class Settings(BaseSettings):
    /** URL do banco de dados. Produção: MySQL. Ex: mysql+pymysql://user:pass@host:3306/db */
    DATABASE_URL: str
    /** Chave de administrador compartilhada (mínimo 32 caracteres) */
    ADMIN_API_KEY: str
    /** Chaves nomeadas de administradores (JSON: { "id": "chave" }) */
    ADMIN_API_KEYS: dict[str, str] = Field(default_factory=dict)
    /** Chave secreta para JWT e assinatura de tokens */
    SECRET_KEY: str
    /** Modo de depuração (true em desenvolvimento) */
    DEBUG: bool = True
    /** Limite de diagnósticos por janela de tempo */
    DIAGNOSTICS_RATE_LIMIT: int = Field(default=60, ge=1, le=600)
    /** Janela de tempo para diagnósticos (segundos) */
    DIAGNOSTICS_RATE_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)
    /** Limite de requisições de rota por janela de tempo */
    ROUTES_RATE_LIMIT: int = Field(default=30, ge=1, le=600)
    /** Janela de tempo para rotas (segundos) */
    ROUTES_RATE_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)
    /** Limite de requisições de distância por janela de tempo */
    ROUTE_DISTANCES_RATE_LIMIT: int = Field(default=20, ge=1, le=600)
    /** Janela de tempo para distâncias (segundos) */
    ROUTE_DISTANCES_RATE_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)
    /** Título da API */
    APP_TITLE: str = "API Navegação Indoor"
    /** Versão da API */
    APP_VERSION: str = "1.0.0"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    /**
     * Valida que DATABASE_URL, ADMIN_API_KEY e SECRET_KEY não estejam vazios,
     * não sejam valores de exemplo inseguros, e que ADMIN_API_KEY tenha ≥ 32 chars.
     */
    @field_validator("DATABASE_URL", "ADMIN_API_KEY", "SECRET_KEY")
    @classmethod
    def validar_configuracao_segura(cls, value: str, info):
        value = value.strip()
        if not value:
            raise ValueError(f"Configure {info.field_name} com um valor não vazio")
        if value in INSECURE_EXAMPLE_VALUES[info.field_name]:
            raise ValueError(f"Configure {info.field_name} com um valor próprio e seguro")
        if info.field_name == "ADMIN_API_KEY" and len(value) < 32:
            raise ValueError("Configure ADMIN_API_KEY com ao menos 32 caracteres")
        return value

    /**
     * Valida ADMIN_API_KEYS: identificadores até 80 chars, chaves mínimo 16 chars,
     * cada admin deve ter uma chave diferente.
     */
    @field_validator("ADMIN_API_KEYS")
    @classmethod
    def validar_chaves_nomeadas(cls, value):
        if any(not re.fullmatch(r"[A-Za-z0-9_.-]{1,80}", name) or len(key) < 16 for name, key in value.items()):
            raise ValueError("Use identificadores de até 80 caracteres e chaves de pelo menos 16 caracteres")
        if len(set(value.values())) != len(value):
            raise ValueError("Cada administrador deve possuir uma chave diferente")
        return value

/**
 * get_settings — Retorna as configurações da aplicação (cacheado)
 *
 * O uso do @lru_cache garante que as variáveis de ambiente sejam lidas apenas
 * uma vez durante o ciclo de vida do processo. Depois da primeira chamada,
 * todas as chamadas subsequentes retornam o mesmo objeto Settings em memória.
 */
@lru_cache
def get_settings() -> Settings:
    return Settings()
