"""
Modelo SQLAlchemy para `Categoria` (tabela `categorias`).

Responsabilidades arquiteturais:
- Classificar as entidades `Loja` (POIs) por segmento (ex.: Alimentação, Moda, Serviços),
  permitindo filtros e busca textual combinada (`Loja.nome` ou `Categoria.nome`) em
  `/api/pois` (RF05).
- Impedir exclusão administrativa enquanto houver lojas vinculadas (regra aplicada em
  `routers/admin.py`).
"""
from typing import List, Optional
from datetime import datetime

from sqlalchemy import String, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Categoria(Base):
    """
    Entidade que representa uma Categoria de Loja.

    Atributos:
    - `id` (int, PK): Identificador único.
    - `nome` (str, único): Nome da categoria (máximo 100 caracteres).
    - `icone` (str | None): Identificador opcional de ícone para UI.
    - `lojas` (list[Loja]): Lista de POIs classificados nesta categoria.
    """
    __tablename__ = "categorias"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    icone: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    lojas: Mapped[List["Loja"]] = relationship("Loja", back_populates="categoria")
