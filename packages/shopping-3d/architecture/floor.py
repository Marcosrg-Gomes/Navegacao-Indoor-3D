"""
architecture/floor.py — Criação dos pisos e laje do mezanino

Papel no pipeline 3D e navegação:
  - Constrói toda a superfície caminhável validada por ray-casting em
    `scripts/validate_navigation_geometry.py`:
      * Piso principal do Térreo (`Z = 0,0 m`, abaixo de -0,2 m até 0,0 m).
      * Laje estrutural do Mezanino em "U" (`Z = 4,2 m` a `4,7 m`), passarelas
        laterais e ponte central de desembarque entre escada rolante e elevador.
      * Piso da praça de alimentação no Mezanino (`Z = 4,702 m`).
      * Pisos individuais por segmento para cada uma das 22 lojas.
      * Faixas discretas de orientação visual nas bordas da circulação.
"""

import bpy
from config import CONFIG, DERIVED, get_navigation_layout
from utils.geometry import create_box
from utils.helpers import link_to_collection, apply_material_by_name
from utils.logging import log_object_created, log_section, log_section_end
from materials import MatNames


def create_main_floor(collection: bpy.types.Collection) -> bpy.types.Object:
    """
    Cria o piso principal cobrindo toda a área interna do shopping no térreo.

    A face superior fica exatamente em Z = 0,0 m (`location.z = -floor_thickness`
    com `base_at_zero=True`), cobrindo 29,4 m × 59,4 m dentro das paredes externas.

    Args:
        collection: Collection `PISOS`.

    Returns:
        Objeto Blender `ARQ_PISO_Principal`.
    """
    s = CONFIG["shopping"]

    floor_width = s["width"] - 2 * s["wall_thickness"]
    floor_length = s["length"] - 2 * s["wall_thickness"]
    floor_thickness = s["floor_thickness"]

    obj = create_box(
        name="ARQ_PISO_Principal",
        width=floor_width,
        depth=floor_length,
        height=floor_thickness,
        location=(0.0, 0.0, -floor_thickness),
        centered_xy=True,
        base_at_zero=True,
    )

    link_to_collection(obj, collection)
    apply_material_by_name(obj, MatNames.PISO_SHOPPING)
    log_object_created("ARQ_PISO_Principal", "Piso Principal")
    return obj


def create_wayfinding_edges(collection: bpy.types.Collection) -> list:
    """
    Faixas discretas nas bordas da circulação, sem alterar a área caminhável.

    Posiciona quatro guias longitudinais de 10 cm de largura (`MAT_Faixa_Orientacao`)
    junto às laterais dos corredores do Térreo (Z = 0,012 m) e do Mezanino
    (Z = `floor_z + 0,013 m`).

    Args:
        collection: Collection `PISOS`.

    Returns:
        Lista com os 4 objetos `ARQ_ORIENTACAO_*`.
    """
    s = CONFIG["shopping"]
    length = s["length"] - 2 * s["wall_thickness"] - 2.0
    corridor_edge = CONFIG["corridor"]["width"] / 2 - 0.45
    mezzanine_centers = (DERIVED["mz_left_center_x"], DERIVED["mz_right_center_x"])
    bands = [("Terreo_Esq", -corridor_edge, 0.012),
             ("Terreo_Dir", corridor_edge, 0.012)]
    bands.extend((f"Mezanino_{side}", x, CONFIG["mezzanine"]["floor_z"] + 0.013)
                 for side, x in zip(("Esq", "Dir"), mezzanine_centers))
    objects = []
    for name, x, z in bands:
        obj = create_box(name=f"ARQ_ORIENTACAO_{name}", width=0.10, depth=length,
                         height=0.008, location=(x, 0.0, z), centered_xy=True,
                         base_at_zero=True)
        link_to_collection(obj, collection)
        apply_material_by_name(obj, MatNames.FAIXA_ORIENTACAO)
        objects.append(obj)
    return objects


def create_mezzanine_slab(collection: bpy.types.Collection) -> list:
    """
    Cria a laje estrutural do mezanino em formato perimetral ("U" com galerias).
    Mantém o vão central do átrio de 5.0m aberto para o pé-direito duplo.
    Laje inicia em Z = mezzanine.height (4.2m) com espessura de 0.5m até Z = 4.7m.

    Além das asas Oeste/Leste e das pontes frontal (Sul) e traseira (Norte),
    cria a ponte central de desembarque (`ARQ_LAJE_Mezanino_Desembarque`) entre
    o topo das escadas rolantes e o saguão do elevador, garantindo piso contínuo
    para a aresta de navegação do mezanino.

    Args:
        collection: Collection `MEZANINO` (ou `PISOS` como fallback).

    Returns:
        Lista de lajes e pisos das passarelas criados no mezanino.
    """
    s = CONFIG["shopping"]
    mz = CONFIG.get("mezzanine", {})
    wt = s["wall_thickness"]

    slab_z = mz.get("height", 4.2)
    slab_thick = mz.get("slab_thickness", 0.5)
    atrium_w = mz.get("atrium_opening", 5.0)

    total_inner_w = s["width"] - 2 * wt
    total_inner_l = s["length"] - 2 * wt
    half_l = DERIVED["half_length"]

    # Largura de cada asa lateral (lojas + passarela):
    wing_w = (total_inner_w - atrium_w) / 2.0
    wing_center_offset_x = atrium_w / 2.0 + wing_w / 2.0

    objects = []

    # 1. Laje Lateral Esquerda (asa Oeste)
    slab_left = create_box(
        name="ARQ_LAJE_Mezanino_Esq",
        width=wing_w,
        depth=total_inner_l,
        height=slab_thick,
        location=(-wing_center_offset_x, 0.0, slab_z),
        centered_xy=True,
        base_at_zero=True,
    )
    link_to_collection(slab_left, collection)
    apply_material_by_name(slab_left, MatNames.LAJE_MEZANINO)
    objects.append(slab_left)

    # 2. Laje Lateral Direita (asa Leste)
    slab_right = create_box(
        name="ARQ_LAJE_Mezanino_Dir",
        width=wing_w,
        depth=total_inner_l,
        height=slab_thick,
        location=(wing_center_offset_x, 0.0, slab_z),
        centered_xy=True,
        base_at_zero=True,
    )
    link_to_collection(slab_right, collection)
    apply_material_by_name(slab_right, MatNames.LAJE_MEZANINO)
    objects.append(slab_right)

    # 3. Laje de Conexão Frontal (mezanino sobre a entrada / hall sul)
    front_bridge_depth = DERIVED["mz_atrium_start_y"] - DERIVED["front_wall_y"]
    front_bridge_center_y = -half_l + wt + front_bridge_depth / 2.0
    slab_front = create_box(
        name="ARQ_LAJE_Mezanino_Frente",
        width=atrium_w,
        depth=front_bridge_depth,
        height=slab_thick,
        location=(0.0, front_bridge_center_y, slab_z),
        centered_xy=True,
        base_at_zero=True,
    )
    link_to_collection(slab_front, collection)
    apply_material_by_name(slab_front, MatNames.LAJE_MEZANINO)
    objects.append(slab_front)

    # 4. Laje de Conexão Fundo (praça de alimentação e sanitários no mezanino)
    back_bridge_depth = DERIVED["back_wall_y"] - DERIVED["mz_atrium_end_y"]
    back_bridge_center_y = half_l - wt - back_bridge_depth / 2.0
    slab_back = create_box(
        name="ARQ_LAJE_Mezanino_Fundo",
        width=atrium_w,
        depth=back_bridge_depth,
        height=slab_thick,
        location=(0.0, back_bridge_center_y, slab_z),
        centered_xy=True,
        base_at_zero=True,
    )
    link_to_collection(slab_back, collection)
    apply_material_by_name(slab_back, MatNames.LAJE_MEZANINO)
    objects.append(slab_back)

    # Lobby connects both lateral walkways to escalators and the elevator.
    nav = get_navigation_layout(CONFIG)
    bridge = create_box(
        name="ARQ_LAJE_Mezanino_Desembarque",
        width=atrium_w,
        depth=nav["bridge_end_y"] - nav["bridge_start_y"],
        height=slab_thick,
        location=(0, (nav["bridge_start_y"] + nav["bridge_end_y"]) / 2, slab_z),
        centered_xy=True, base_at_zero=True,
    )
    link_to_collection(bridge, collection)
    apply_material_by_name(bridge, MatNames.PISO_MEZANINO)
    objects.append(bridge)

    # 5. Pisos de acabamento caminhável para as passarelas do Mezanino
    walkway_w = DERIVED["mz_walkway_width"]
    walkway_offset_x = DERIVED["mz_right_center_x"]
    mz_floor_z = mz.get("floor_z", 4.7)

    for side, sign in [("Esq", -1), ("Dir", 1)]:
        walk_floor = create_box(
            name=f"ARQ_PISO_Mezanino_Passarela_{side}",
            width=walkway_w,
            depth=total_inner_l,
            height=0.01,
            location=(sign * walkway_offset_x, 0.0, mz_floor_z + 0.001),
            centered_xy=True,
            base_at_zero=True,
        )
        link_to_collection(walk_floor, collection)
        apply_material_by_name(walk_floor, MatNames.PISO_MEZANINO)
        objects.append(walk_floor)

    return objects


def create_food_court_floor(collection: bpy.types.Collection) -> bpy.types.Object:
    """
    Cria o piso da praça de alimentação no piso superior (Mezanino em Z=4.7m).
    """
    s = CONFIG["shopping"]
    fc = CONFIG["food_court"]
    mz = CONFIG.get("mezzanine", {})

    back_y = DERIVED["half_length"] - s["wall_thickness"]
    depth = fc["depth"]
    width = fc["width"]
    center_y = back_y - depth / 2.0 - fc["offset_from_back"]
    floor_z = mz.get("floor_z", 4.7)

    obj = create_box(
        name="ARQ_PISO_Praca",
        width=width,
        depth=depth,
        height=0.01,
        location=(0.0, center_y, floor_z + 0.002),
        centered_xy=True,
        base_at_zero=True,
    )

    link_to_collection(obj, collection)
    apply_material_by_name(obj, MatNames.PISO_PRACA)
    log_object_created("ARQ_PISO_Praca", "Piso Praça")
    return obj


def create_store_floors(
    collection: bpy.types.Collection,
) -> list:
    """
    Cria pisos individuais para cada loja, 2 mm acima da cota base do pavimento,
    com materiais e paginações específicas por segmento de loja.

    Args:
        collection: Collection `PISOS` onde os pisos `LOJA_<código>_Piso` são vinculados.

    Returns:
        Lista com os 22 objetos de piso interno das lojas.
    """
    floors = []
    for code, pos in DERIVED["store_positions"].items():
        base_z = CONFIG["mezzanine"]["floor_z"] if pos["is_mezzanine"] else 0.0
        obj = create_box(
            name=f"LOJA_{code}_Piso",
            width=pos["store_depth"],
            depth=pos["store_width"],
            height=0.01,
            location=(pos["center_x"], pos["center_y"], base_z + 0.002),
            centered_xy=True,
            base_at_zero=True,
        )
        link_to_collection(obj, collection)
        apply_material_by_name(obj, pos["floor_mat"])
        floors.append(obj)

    return floors


def build_floors(collections: dict) -> dict:
    """
    Ponto de entrada principal do módulo.
    Cria todos os pisos e lajes do shopping nos dois pavimentos.
    """
    log_section("Criando Pisos e Laje do Mezanino")

    col_pisos = collections.get("PISOS")
    col_mezanino = collections.get("MEZANINO", col_pisos)
    col_lojas = collections.get("02_LOJAS")

    if not col_pisos:
        raise ValueError("Collection 'PISOS' não encontrada.")

    result = {}

    # Piso principal térreo
    result["main"] = create_main_floor(col_pisos)
    result["wayfinding"] = create_wayfinding_edges(col_pisos)

    # Laje do Mezanino e passarelas
    if CONFIG["features"].get("mezzanine", True):
        result["mezzanine"] = create_mezzanine_slab(col_mezanino)
    else:
        result["mezzanine"] = []

    # Piso da praça de alimentação
    result["food_court"] = create_food_court_floor(col_pisos)

    # Pisos das lojas
    if (CONFIG["features"].get("stores", True)
            and CONFIG["features"].get("store_floors", True) and col_lojas):
        result["stores"] = create_store_floors(col_pisos)
    else:
        result["stores"] = []

    total = 1 + len(result["wayfinding"]) + len(result["mezzanine"]) + 1 + len(result["stores"])
    log_section_end(f"Pisos e Lajes ({total} elementos)")
    return result
