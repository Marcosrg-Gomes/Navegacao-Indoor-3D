"""Definição de códigos persistentes compartilhados entre banco de dados, API e contrato 3D.

Persistent codes also support older clients which omit the new field.

Responsabilidades arquiteturais:
- Padronizar identificadores textuais estáveis (`codigo`) usados em `Shopping`, `Piso`, `No` e `Loja`.
- Permitir que clientes antigos ou criações manuais no painel administrativo omitam o campo
  `codigo`, gerando automaticamente um identificador único compatível com a expressão regular
  exigida pelo contrato de cena (`packages/scene-contract`).
"""
from typing import Annotated
from uuid import uuid4
from pydantic import StringConstraints

# Tipo Pydantic reutilizável para validar códigos estáveis: letra maiúscula inicial + até 79 [A-Z0-9_].
Code = Annotated[str, StringConstraints(pattern=r"^[A-Z][A-Z0-9_]{0,79}$")]


def new_code():
    """Gera um código persistente único com prefixo `AUTO_` quando não informado pelo cliente.

    Retorno:
        str: String no formato `AUTO_<32 dígitos hexadecimais maiúsculos>`, compatível com `Code`.
    """
    return "AUTO_" + uuid4().hex.upper()
