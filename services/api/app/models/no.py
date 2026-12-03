"""
Modelo SQLAlchemy para `No` (vértice do grafo de navegação, tabela `nos`) e enum `TipoNo`.

Responsabilidades arquiteturais:
- Representar cada ponto navegável posicionado em um `Piso` com coordenadas normalizadas
  (`coord_x`, `coord_y` obrigatoriamente em `[0, 1]` via `CheckConstraint`).
- Servir de âncora tanto para lojas/POIs (`Loja`, 1:1) e QR Codes (`QRCode`, 1:1) quanto
  para conexões verticais entre pisos (`escada`, `escada_rolante`, `elevador`).
- Conectar-se às arestas de saída (`arestas_origem`) e entrada (`arestas_destino`).
"""
from typing import List, Optional
from datetime import datetime
from decimal import Decimal
import enum

from sqlalchemy import String, Numeric, Boolean, DateTime, ForeignKey, func, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.codes import new_code


class TipoNo(str, enum.Enum):
    """
    Tipos válidos para um Nó do grafo de navegação.

    Os tipos `escada`, `escada_rolante` e `elevador` habilitam conexões entre pisos
    diferentes; somente `elevador` preserva acessibilidade em rotas "Sem escadas".
    """
    corredor = "corredor"
    loja = "loja"
    entrada = "entrada"
    escada = "escada"
    escada_rolante = "escada_rolante"
    elevador = "elevador"
    banheiro = "banheiro"
    saida = "saida"


class No(Base):
    """
    Entidade que representa um Nó (ponto) de navegação no piso.

    Restrições de banco:
    - `ck_no_coord_x` e `ck_no_coord_y`: garantem coordenadas normalizadas no intervalo [0, 1].
    - `codigo` único e obrigatório para sincronização com `anchors` da cena 3D.
    """
    __tablename__ = "nos"
    __table_args__ = (
        CheckConstraint("coord_x >= 0 AND coord_x <= 1", name="ck_no_coord_x"),
        CheckConstraint("coord_y >= 0 AND coord_y <= 1", name="ck_no_coord_y"),
    )

    codigo: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, default=new_code)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    piso_id: Mapped[int] = mapped_column(ForeignKey("pisos.id"), nullable=False)
    coord_x: Mapped[Decimal] = mapped_column(Numeric(10, 6), nullable=False)
    coord_y: Mapped[Decimal] = mapped_column(Numeric(10, 6), nullable=False)
    tipo: Mapped[str] = mapped_column(String(20), nullable=False)
    nome: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    atualizado_em: Mapped[Optional[datetime]] = mapped_column(DateTime, onupdate=func.now())

    piso: Mapped["Piso"] = relationship("Piso", back_populates="nos")
    loja: Mapped[Optional["Loja"]] = relationship("Loja", back_populates="no", uselist=False)
    qr_code: Mapped[Optional["QRCode"]] = relationship("QRCode", back_populates="no", uselist=False)
    arestas_origem: Mapped[List["Aresta"]] = relationship("Aresta", foreign_keys="[Aresta.no_origem_id]", back_populates="no_origem")
    arestas_destino: Mapped[List["Aresta"]] = relationship("Aresta", foreign_keys="[Aresta.no_destino_id]", back_populates="no_destino")
