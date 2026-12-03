"""
__init__.py — Pacote principal do gerador 3D e exportador de navegação do Mini Shopping.

Este pacote reúne a configuração paramétrica (`config.py`), o orquestrador
procedural no Blender (`main.py`), os construtores geométricos por domínio
(`architecture/`, `stores/`, `areas/`, `furniture/`, `lighting/`, `cameras/`),
a derivação do grafo de navegação indoor (`navigation.py`) e os scripts headless
de validação, renderização e exportação GLB/JSON/SVG (`scripts/`).

Unidades e convenção espacial:
  - 1 unidade Blender = 1 metro (sistema métrico).
  - Eixo X: largura (-15 m a +15 m); Eixo Y: comprimento (-30 m sul/entrada a +30 m norte/fundo).
  - Eixo Z: elevação vertical (Térreo em Z = 0,0 m; Mezanino em Z = 4,7 m; Teto em Z = 9,2 m).
"""
