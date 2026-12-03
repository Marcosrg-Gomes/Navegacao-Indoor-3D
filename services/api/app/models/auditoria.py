"""
Modelos SQLAlchemy para trilha de auditoria administrativa (`Auditoria`) e telemetria
agregada de falhas (`Diagnostico`).

Responsabilidades arquiteturais:
- `Auditoria`: registrar de forma atômica (na mesma transação da mutação via
  `services/auditoria.py`) quem alterou (`usuario`), o motivo (`motivo` via `X-Audit-Reason`),
  a entidade/registro afetado, a ação (`criar`, `editar`, `excluir`, `restaurar`) e os
  snapshots JSON `antes`/`depois` (sem tokens de QR nem credenciais).
- `Diagnostico`: manter contadores agregados e limitados (`(tipo, codigo)` como chave
  primária composta) de falhas observadas pelos clientes ou rotas, sem armazenar IPs,
  tokens, origens ou dados pessoais de visitantes.
"""
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Auditoria(Base):
    """Registro histórico imutável de alterações administrativas (tabela `auditoria`).

    Usado pelo painel admin para listagem (`/api/admin/audit`) e restauração segura de
    estados anteriores (`/api/admin/audit/{audit_id}/restore`).
    """
    __tablename__ = "auditoria"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    usuario: Mapped[str] = mapped_column(String(80))
    motivo: Mapped[str] = mapped_column(String(240))
    entidade: Mapped[str] = mapped_column(String(40), index=True)
    registro_id: Mapped[int] = mapped_column(Integer, index=True)
    acao: Mapped[str] = mapped_column(String(20))
    antes: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    depois: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))


class Diagnostico(Base):
    """Contador agregado de ocorrências de falha por par `(tipo, codigo)` (tabela `diagnosticos`).

    Atualizado via UPSERT em `app/services/diagnostics.py` e consultado em `/api/admin/diagnostics`.
    """
    __tablename__ = "diagnosticos"

    tipo: Mapped[str] = mapped_column(String(20), primary_key=True)
    codigo: Mapped[str] = mapped_column(String(20), primary_key=True)
    ocorrencias: Mapped[int] = mapped_column(Integer, default=1)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
