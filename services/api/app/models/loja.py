"""
Modelo SQLAlchemy para `Loja` / Ponto de Interesse (tabela `lojas`).

Responsabilidades arquiteturais:
- Representar lojas, restaurantes, banheiros e demais POIs exibidos para busca e
  navegação no app do visitante, sempre ancorados 1:1 em um `No` (`no_id` único).
- Separar visibilidade de publicação (`ativo`) do estado operacional visível ao visitante
  (`status_operacional`: `aberto`, `fechado`, `manutencao`) e horário estruturado.
- Vincular `codigo` estável aos `pois` do catálogo da cena 3D.
"""
from typing import Optional
from datetime import datetime

from sqlalchemy import String, Text, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.codes import new_code


class Loja(Base):
    """
    Entidade que representa uma Loja ou Ponto de Interesse.

    Atributos e regras de negócio:
    - `codigo` (str, único): Identificador persistente usado no contrato de cena 3D.
    - `no_id` (int, FK única): Nó âncora de chegada no grafo (relação 1:1 com `No`).
    - `categoria_id` (int, FK): Categoria obrigatória associada em `categorias`.
    - `status_operacional` (str): Estado exibido ao visitante (`aberto`, `fechado`, `manutencao`).
    - `ativo` (bool): Controla se o registro é publicado; registros inativos não aparecem nas
      consultas públicas, enquanto registros ativos fechados/em manutenção aparecem com aviso.
    """
    __tablename__ = "lojas"

    codigo: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, default=new_code)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    no_id: Mapped[int] = mapped_column(ForeignKey("nos.id"), unique=True, nullable=False)
    nome: Mapped[str] = mapped_column(String(200), nullable=False)
    descricao: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    categoria_id: Mapped[int] = mapped_column(ForeignKey("categorias.id"), nullable=False)
    horario_funcionamento: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    telefone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    # ``ativo`` controls whether the record is published at all.  It must not
    # be used as a substitute for the visitor-facing operational state: a
    # closed or maintenance POI is still useful to show, along with a warning.
    status_operacional: Mapped[str] = mapped_column(
        String(20), nullable=False, default="aberto", server_default="aberto"
    )
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    atualizado_em: Mapped[Optional[datetime]] = mapped_column(DateTime, onupdate=func.now())

    no: Mapped["No"] = relationship("No", back_populates="loja")
    categoria: Mapped[Optional["Categoria"]] = relationship("Categoria", back_populates="lojas")

    @property
    def categoria_nome(self) -> Optional[str]:
        """Expõe o rótulo da categoria exigido pelo contrato público de POIs.

        Expose the category label required by the public POI contract.
        """
        return self.categoria.nome if self.categoria else None
