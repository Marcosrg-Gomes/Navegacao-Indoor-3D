"""
Módulo de inicialização e exportação centralizada dos modelos SQLAlchemy.

Garante que todas as entidades ORM sejam registradas na metadata de `Base`
antes da execução de `Base.metadata.create_all` e facilita importações
unificadas em roteadores, serviços e scripts de seed.
"""
from app.models.shopping import Shopping
from app.models.piso import Piso
from app.models.no import No
from app.models.aresta import Aresta
from app.models.loja import Loja
from app.models.categoria import Categoria
from app.models.qr_code import QRCode
from app.models.auditoria import Auditoria, Diagnostico

__all__ = [
    "Shopping",
    "Piso",
    "No",
    "Aresta",
    "Loja",
    "Categoria",
    "QRCode",
    "Auditoria",
    "Diagnostico",
]
