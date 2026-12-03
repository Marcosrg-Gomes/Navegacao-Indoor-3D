"""
Modelo SQLAlchemy para `Aresta` (ligação do grafo de navegação, tabela `arestas`).

Responsabilidades arquiteturais:
- Definir conexões físicas caminháveis entre dois nós (`no_origem_id` -> `no_destino_id`),
  com peso em metros (`distancia`), direcionalidade (`bidirecional`), acessibilidade
  (`acessivel`) e ativação operacional (`ativa`).
- Alimentar `NavigationEngine._build_graph()` em tempo real (sem cache) e a validação
  estrutural do grafo em `/api/admin/graph/validate`.
"""
from typing import Optional
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Numeric, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Aresta(Base):
    """
    Entidade que representa uma Aresta (caminho) entre dois nós.

    Atributos principais:
    - `no_origem_id`, `no_destino_id`: FKs para `nos.id`.
    - `distancia` (Decimal): Comprimento do trecho em metros (> 0).
    - `bidirecional` (bool): Se True, o motor de rotas insere os dois sentidos no grafo.
    - `acessivel` (bool): Se False, o trecho é ignorado quando `acessivel=True` ("Sem escadas").
    - `ativa` (bool): Permite bloqueio imediato de corredores/escadas sem excluir o registro.
    """
    __tablename__ = "arestas"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    no_origem_id: Mapped[int] = mapped_column(ForeignKey("nos.id"), nullable=False)
    no_destino_id: Mapped[int] = mapped_column(ForeignKey("nos.id"), nullable=False)
    distancia: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    bidirecional: Mapped[bool] = mapped_column(Boolean, default=True)
    acessivel: Mapped[bool] = mapped_column(Boolean, default=True)
    ativa: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    atualizado_em: Mapped[Optional[datetime]] = mapped_column(DateTime, onupdate=func.now())

    no_origem: Mapped["No"] = relationship("No", foreign_keys=[no_origem_id], back_populates="arestas_origem")
    no_destino: Mapped["No"] = relationship("No", foreign_keys=[no_destino_id], back_populates="arestas_destino")
