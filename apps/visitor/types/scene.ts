/**
 * Contrato da cena 3D publicada pela API (`GET /api/shoppings/{id}/scene`).
 *
 * Espelha o catálogo gerado pelo pipeline Blender (`packages/shopping-3d` e
 * `packages/scene-contract`), permitindo alinhar coordenadas 2D `[0, 1]` dos
 * pisos e nós com os eixos tridimensionais do modelo `.glb` exibido no web.
 */

/** Referencial espacial de um piso dentro do espaço 3D do modelo `.glb`. */
export type SceneFloor = {
  piso_id: number;
  codigo: string;
  /** Origem `(0, 0)` do plano normalizado 2D em coordenadas 3D `[x, y, z]`. */
  origin: [number, number, number];
  /** Vetor unitário/escalado correspondente ao eixo X normalizado do piso. */
  axis_x: [number, number, number];
  /** Vetor correspondente ao eixo Y normalizado do piso. */
  axis_y: [number, number, number];
};

/** Metadados completos de uma release 3D publicada para um shopping. */
export type Scene = {
  shopping_id: number;
  scene_version: string;
  release: number;
  /** Caminho relativo ou absoluto do arquivo `.glb` (com suporte a compressão Draco). */
  model_url: string;
  floors: SceneFloor[];
  pois: { loja_id: number; codigo: string; object_prefix: string; anchor_node_id: number }[];
  anchors: { node_id: number; codigo: string; piso_id: number; coord_x: number; coord_y: number; type: string; name: string }[];
};
