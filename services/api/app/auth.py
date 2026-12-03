"""Autenticação administrativa baseada no cabeçalho `X-API-Key`.

Responsabilidades arquiteturais:
- Proteger todas as rotas de `/api/admin` (em conjunto com `admin_context` em
  `app/services/auditoria.py`).
- Suportar tanto chaves nominais (`ADMIN_API_KEYS`) — que permitem identificar qual
  administrador realizou cada mutação na tabela de auditoria — quanto a chave
  compartilhada principal (`ADMIN_API_KEY`).
- Comparar segredos em tempo constante via `secrets.compare_digest` para mitigar
  ataques de temporização (timing attacks).
"""
from fastapi import HTTPException, Security, status
from fastapi.security import APIKeyHeader
from app.config import get_settings
from secrets import compare_digest

settings = get_settings()

# Dependência compartilhada por todos os routers administrativos: evita que uma
# rota de escrita aplique uma regra de autenticação diferente das demais.
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

def verify_api_key(api_key: str = Security(api_key_header)) -> str:
    """
    Verifica a validade da chave de API informada no cabeçalho.

    Ordem de verificação:
    1. Percorre `ADMIN_API_KEYS` (chaves nomeadas por operador) e retorna a identidade
       correspondente em caso de correspondência exata.
    2. Caso contrário, compara contra `ADMIN_API_KEY` e retorna `"administrador-compartilhado"`.

    Parâmetros:
        api_key (str): Valor extraído do header HTTP `X-API-Key` (ou None se ausente).

    Retorno:
        str: Identificador do administrador autenticado para registro de auditoria.

    Exceções:
        HTTPException (403 Forbidden): Quando a chave está ausente ou não corresponde
            a nenhuma credencial configurada.
    """
    configured = get_settings()
    for identity, key in configured.ADMIN_API_KEYS.items():
        if api_key and compare_digest(api_key.encode(), key.encode()):
            return identity
    if not api_key or not compare_digest(api_key.encode(), configured.ADMIN_API_KEY.encode()):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chave de API inválida"
        )
    return "administrador-compartilhado"
