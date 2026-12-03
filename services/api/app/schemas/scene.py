"""Modelos públicos do catálogo espacial publicado para a visualização 3D."""
from pydantic import BaseModel, Field


class SceneFloor(BaseModel):
    """Metadados de um piso e dos ativos visuais associados a ele."""
    piso_id: int
    codigo: str
    origin: list[float] = Field(min_length=3, max_length=3)
    axis_x: list[float] = Field(min_length=3, max_length=3)
    axis_y: list[float] = Field(min_length=3, max_length=3)


class ScenePoi(BaseModel):
    """Vínculo entre um POI do domínio e sua representação espacial na cena."""
    loja_id: int
    codigo: str
    object_prefix: str
    anchor_node_id: int


class SceneAnchor(BaseModel):
    """Âncora que permite alinhar um nó do grafo e um elemento da cena."""
    node_id: int
    codigo: str
    piso_id: int
    coord_x: float = Field(ge=0, le=1)
    coord_y: float = Field(ge=0, le=1)
    type: str
    name: str


class SceneResponse(BaseModel):
    """Catálogo de cena entregue ao cliente depois de validado no servidor."""
    shopping_id: int
    scene_version: str
    release: int
    model_url: str
    model_sha256: str
    floors: list[SceneFloor]
    pois: list[ScenePoi]
    anchors: list[SceneAnchor]
