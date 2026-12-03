"""
Modelo SQLAlchemy para `QRCode` (tabela `qr_codes`).

Responsabilidades arquiteturais:
- Associar um token escaneável único (`token`) a um único `No` do grafo (`no_id` único),
  funcionando como ponto de partida (ou referência rápida) quando o visitante lê um QR Code
  físico no shopping via `/api/qr-codes/{token}`.
- Proteger privacidade na auditoria: o campo `token` é omitido nos snapshots de `Auditoria`.
"""
from typing import Optional
from datetime import datetime

from sqlalchemy import String, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class QRCode(Base):
    """
    Entidade que representa um QR Code associado a um Nó.

    Atributos:
    - `no_id` (int, FK única): Nó de navegação correspondente (1:1).
    - `token` (str, único): Código impresso no totem/placa física (ex.: `ENTRADA-PRINCIPAL`,
      `MINI-ENTRADA-PRINCIPAL` ou UUID gerado automaticamente).
    - `ativo` (bool): Permite desabilitar o QR Code sem apagar o vínculo.
    """
    __tablename__ = "qr_codes"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    no_id: Mapped[int] = mapped_column(ForeignKey("nos.id"), unique=True, nullable=False)
    token: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    atualizado_em: Mapped[Optional[datetime]] = mapped_column(DateTime, onupdate=func.now())

    no: Mapped["No"] = relationship("No", back_populates="qr_code")
