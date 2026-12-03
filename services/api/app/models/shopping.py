"""
Modelo SQLAlchemy para a entidade raiz `Shopping` (tabela `shoppings`).

Responsabilidades arquiteturais:
- Representar o estabelecimento comercial que agrupa múltiplos pisos (`Piso`) e,
  por consequência, todo o grafo de navegação e POIs vinculados.
- Isolar rotas e validações por shopping (um trajeto nunca atravessa shoppings distintos).
- Manter identidade persistente (`codigo`) para vinculação com cenas 3D publicadas.
"""
from typing import List, Optional
from datetime import datetime
from decimal import Decimal

from sqlalchemy import String, Text, Numeric, Boolean, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.codes import new_code


class Shopping(Base):
    """
    Entidade que representa um Shopping.

    Atributos principais:
    - `codigo` (str, único): Identificador estável compatível com o contrato 3D (`AUTO_...` por padrão).
    - `id` (int, PK): Chave primária autoincremental.
    - `nome` (str): Nome exibido nos apps visitante e admin.
    - `endereco`, `latitude`, `longitude`: Metadados geográficos opcionais.
    - `ativo` (bool): Soft-delete/publicação; quando `False`, oculta pisos, nós e POIs nas rotas públicas.
    - `pisos` (list[Piso]): Relacionamento 1:N carregado via `selectin`.
    """
    __tablename__ = "shoppings"

    codigo: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, default=new_code)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String(200), nullable=False)
    endereco: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    latitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 8), nullable=True)
    longitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(11, 8), nullable=True)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    atualizado_em: Mapped[Optional[datetime]] = mapped_column(DateTime, onupdate=func.now())

    pisos: Mapped[List["Piso"]] = relationship("Piso", back_populates="shopping", lazy="selectin")
