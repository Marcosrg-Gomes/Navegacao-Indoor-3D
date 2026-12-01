/**
 * Regras únicas de orientação dos mapas 2D e 3D.
 *
 * Convenções (iguais às de `PositionEstimate.heading`):
 * - coord_x cresce para a direita e coord_y cresce para baixo na planta;
 * - rumo (bearing) em graus: 0° = topo da planta, 90° = direita, 180° = base.
 *
 * Regras do produto:
 * - a planta/câmera só assume 0° ou 180°; nenhum ângulo intermediário;
 * - curvas laterais nunca giram o mapa; só uma inversão clara do sentido
 *   vertical do percurso à frente troca 0° ↔ 180°;
 * - a seta acompanha o trecho imediato da rota (vertical ou horizontal),
 *   alinhada ao percurso no mapa, sem girar a planta nas curvas.
 */
import type { NoRota } from "../types";

export type MapOrientation = 0 | 180;
export type PlanPoint = { x: number; y: number };
export type OrientationPosition = PlanPoint & { floorId: number; fromNodeId?: number; toNodeId?: number; source?: string; heading?: number };

export const ALLOWED_ORIENTATIONS: readonly MapOrientation[] = [0, 180];
/** Trecho do percurso (em coordenadas normalizadas) usado para decidir o sentido. */
export const ORIENTATION_LOOKAHEAD = .25;
/** Componente vertical mínima para inverter uma orientação já adotada (histerese). */
export const ORIENTATION_FLIP_THRESHOLD = .5;
/** Componente vertical mínima para escolher 180° ao abrir uma rota. */
export const ORIENTATION_INITIAL_THRESHOLD = .2;

export function normalizeDegrees(degrees: number): number {
  if (!Number.isFinite(degrees)) return 0;
  const value = ((degrees % 360) + 360) % 360;
  return Object.is(value, -0) || value >= 360 ? 0 : value;
}

/** Rumo de `from` para `to` na planta (0° = para cima). */
export function bearingBetween(from: PlanPoint, to: PlanPoint): number {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (Math.hypot(dx, dy) < 1e-9) return 0;
  return normalizeDegrees(Math.atan2(dx, -dy) * 180 / Math.PI);
}

export function isAllowedOrientation(value: number): value is MapOrientation {
  return value === 0 || value === 180;
}

/** Converte qualquer ângulo para a orientação permitida mais próxima (empate → 0°). */
export function snapOrientation(degrees: number): MapOrientation {
  const value = normalizeDegrees(degrees);
  return value > 90 && value < 270 ? 180 : 0;
}

/**
 * Decide a orientação a partir do vetor do percurso à frente.
 * Deslocamentos laterais (curvas) mantêm a orientação anterior.
 * Só uma inversão clara do sentido vertical do percurso à frente troca 0° ↔ 180°.
 */
export function orientationForVector(dx: number, dy: number, previous: MapOrientation | null): MapOrientation {
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length < 1e-9) return previous ?? 0;
  // dy < 0 = indo para cima na planta (rumo 0°); dy > 0 = indo para baixo (rumo 180°).
  const verticalShare = Math.abs(-dy) / length;
  const threshold = previous === null ? ORIENTATION_INITIAL_THRESHOLD : ORIENTATION_FLIP_THRESHOLD;
  if (verticalShare < threshold) return previous ?? 0; // curva lateral: mantém
  return -dy > 0 ? 0 : 180;
}

/** Ponto a `distance` do início seguindo o percurso no mesmo piso. */
export function lookaheadPoint(points: PlanPoint[], distance = ORIENTATION_LOOKAHEAD): PlanPoint | null {
  if (points.length < 2) return null;
  let left = distance;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length >= left && length > 0) return { x: a.x + (b.x - a.x) * left / length, y: a.y + (b.y - a.y) * left / length };
    left -= length;
  }
  return points[points.length - 1];
}

/** Percurso restante no piso atual, a partir da posição (ou do início da rota). */
export function upcomingFloorPath(routeNodes: NoRota[], floorId: number, position?: OrientationPosition | null): PlanPoint[] {
  const onFloor = position && position.floorId === floorId ? position : null;
  let start = 0;
  if (onFloor) {
    const edge = routeNodes.findIndex((node, i) => node.id === onFloor.fromNodeId && routeNodes[i + 1]?.id === onFloor.toNodeId);
    const node = edge >= 0 ? edge : routeNodes.findIndex((item) => item.id === onFloor.fromNodeId && item.piso_id === floorId);
    start = edge >= 0 ? edge + 1 : node >= 0 ? node + 1 : routeNodes.findIndex((item) => item.piso_id === floorId);
  } else {
    start = routeNodes.findIndex((item) => item.piso_id === floorId);
  }
  if (start < 0) return [];
  const path: PlanPoint[] = onFloor ? [{ x: onFloor.x, y: onFloor.y }] : [];
  for (let i = start; i < routeNodes.length && routeNodes[i].piso_id === floorId; i++) {
    path.push({ x: routeNodes[i].coord_x, y: routeNodes[i].coord_y });
  }
  return path;
}

/** Orientação 0°/180° para o percurso à frente; sem rota mantém a anterior. */
export function resolveMapOrientation(routeNodes: NoRota[], floorId: number, position: OrientationPosition | null | undefined, previous: MapOrientation | null): MapOrientation {
  const path = upcomingFloorPath(routeNodes, floorId, position);
  const ahead = lookaheadPoint(path);
  if (!ahead) return previous ?? 0;
  return orientationForVector(ahead.x - path[0].x, ahead.y - path[0].y, previous);
}

/**
 * Rumo do próximo passo da rota (0° = topo da planta, 90° = direita).
 * A seta acompanha o trecho imediato (vertical ou horizontal); o mapa só
 * alterna 0°/180° pelo percurso à frente.
 */
export function upcomingRouteHeading(
  routeNodes: NoRota[],
  floorId: number,
  position?: OrientationPosition | null
): number | null {
  const path = upcomingFloorPath(routeNodes, floorId, position);
  if (path.length < 2) return null;
  const from = path[0];
  let next = 1;
  while (next < path.length && Math.hypot(path[next].x - from.x, path[next].y - from.y) < 1e-9) next++;
  if (next >= path.length) return null;
  return bearingBetween(from, path[next]);
}

/**
 * Rumo da seta de posição: segue o trecho imediato da rota, mantendo a seta
 * vertical ou horizontal conforme o corredor. Sem rota, usa o rumo do
 * deslocamento e, na falta dele, aponta para o topo.
 */
export function markerHeading(
  routeNodes: NoRota[],
  floorId: number | undefined,
  position?: OrientationPosition | null
): number {
  if (floorId !== undefined) {
    const heading = upcomingRouteHeading(routeNodes, floorId, position);
    if (heading !== null) return heading;
  }
  return normalizeDegrees(position?.heading ?? 0);
}

/**
 * Rumo do trecho da rota baseado no índice do passo ativo (navegação real).
 * Encontra o segmento correspondente ao passo no piso atual; se o passo for
 * troca de piso ou chegada, mantém o segmento mais próximo no piso exibido.
 */
export function headingFromStepIndex(
  routeNodes: NoRota[],
  floorId: number,
  stepIndex: number
): number {
  if (routeNodes.length < 2) return 0;
  const safeIndex = Math.min(Math.max(0, stepIndex), routeNodes.length - 2);
  const directFrom = routeNodes[safeIndex];
  const directTo = routeNodes[safeIndex + 1];
  if (
    directFrom.piso_id === floorId &&
    directTo.piso_id === floorId &&
    Math.hypot(directTo.coord_x - directFrom.coord_x, directTo.coord_y - directFrom.coord_y) >= 1e-9
  ) {
    return bearingBetween(
      { x: directFrom.coord_x, y: directFrom.coord_y },
      { x: directTo.coord_x, y: directTo.coord_y }
    );
  }
  const floorSegments: { index: number; from: PlanPoint; to: PlanPoint }[] = [];
  for (let i = 0; i < routeNodes.length - 1; i++) {
    const a = routeNodes[i];
    const b = routeNodes[i + 1];
    if (a.piso_id === floorId && b.piso_id === floorId && Math.hypot(b.coord_x - a.coord_x, b.coord_y - a.coord_y) >= 1e-9) {
      floorSegments.push({ index: i, from: { x: a.coord_x, y: a.coord_y }, to: { x: b.coord_x, y: b.coord_y } });
    }
  }
  if (!floorSegments.length) return 0;
  let chosen = floorSegments[0];
  for (const seg of floorSegments) {
    if (seg.index <= safeIndex) chosen = seg;
  }
  return bearingBetween(chosen.from, chosen.to);
}

/**
 * Posição do marcador de navegação real para o passo ativo no piso exibido.
 * Permite que a seta avance passo a passo sem alterar a origem confirmada por QR.
 */
export function stepPositionForIndex(
  routeNodes: NoRota[],
  floorId: number,
  stepIndex: number
): { floorId: number; x: number; y: number } | null {
  if (!routeNodes.length) return null;
  const safeIndex = Math.min(Math.max(0, stepIndex), routeNodes.length - 1);
  const node = routeNodes[safeIndex];
  if (node.piso_id !== floorId) return null;
  return { floorId: node.piso_id, x: node.coord_x, y: node.coord_y };
}

/** Rotação visual de um ponto da planta (em graus, sentido horário na tela). */
export function rotatePlanVector(x: number, y: number, degrees: MapOrientation): PlanPoint {
  return degrees === 180 ? { x: -x, y: -y } : { x, y };
}

/**
 * Rumo da seta a partir de uma posição confirmada, seguindo o primeiro trecho
 * da rota no mesmo piso. Sem simulação não há `heading`, mas a seta ainda deve
 * apontar para onde o percurso segue (como no Waze), e não sempre para cima.
 */
export function headingToNextRouteNode(
  position: { x: number; y: number; floorId: number; fromNodeId?: number; toNodeId?: number } | null | undefined,
  routeNodes: NoRota[],
): number | null {
  if (!position) return null;
  const path = routeNodes.filter((node) => node.piso_id === position.floorId);
  if (!path.length) return null;
  let index = path.findIndex((node) => node.id === position.fromNodeId);
  if (index < 0) index = path.findIndex((node) => node.id === position.toNodeId);
  if (index < 0) {
    index = path.reduce((best, node, i) => {
      const distance = Math.hypot(node.coord_x - position.x, node.coord_y - position.y);
      const bestNode = path[best];
      const bestDistance = Math.hypot(bestNode.coord_x - position.x, bestNode.coord_y - position.y);
      return distance < bestDistance ? i : best;
    }, 0);
  }
  const next = path[index + 1];
  if (!next) return null;
  return bearingBetween(position, { x: next.coord_x, y: next.coord_y });
}

/** Direção de curva relativa ao sentido atual, para instruções e indicadores. */
export type TurnDirection = "straight" | "left" | "right" | "back";

export function turnDirection(currentBearing: number, nextBearing: number): TurnDirection {
  const diff = normalizeDegrees(nextBearing - currentBearing);
  if (diff <= 30 || diff >= 330) return "straight";
  if (diff > 150 && diff < 210) return "back";
  return diff < 180 ? "right" : "left";
}

/**
 * Decide a rotação do mapa (0° ou 180°) para que a navegação sempre venha de
 * baixo para cima (padrão Waze). Usa o trecho à frente da posição; quando ainda
 * não há posição, usa o primeiro segmento da rota no piso.
 */
export function routeOrientationFor(
  floorId: number,
  position: { x: number; y: number; floorId: number; fromNodeId?: number; toNodeId?: number } | null | undefined,
  routeNodes: { coord_x: number; coord_y: number; piso_id: number; id: number }[],
  previous: MapOrientation = 0,
): MapOrientation {
  const path = routeNodes.filter((node) => node.piso_id === floorId);
  if (path.length < 2) return previous;
  const onFloor = position?.floorId === floorId ? position : undefined;
  let index = onFloor && onFloor.fromNodeId !== undefined ? path.findIndex((node) => node.id === onFloor.fromNodeId) : -1;
  if (index < 0 && onFloor && onFloor.toNodeId !== undefined) index = path.findIndex((node) => node.id === onFloor.toNodeId);
  if (index < 0 && onFloor) {
    index = path.reduce((best, node, i) => {
      const distance = Math.hypot(node.coord_x - onFloor.x, node.coord_y - onFloor.y);
      const bestNode = path[best];
      const bestDistance = Math.hypot(bestNode.coord_x - onFloor.x, bestNode.coord_y - onFloor.y);
      return distance < bestDistance ? i : best;
    }, 0);
  }
  const next = index >= 0 && index < path.length - 1 ? path[index + 1] : path[1] ?? path[0];
  if (!next) return previous;
  const start = onFloor ? { x: onFloor.x, y: onFloor.y } : { x: path[0].coord_x, y: path[0].coord_y };
  return snapOrientation(bearingBetween(start, { x: next.coord_x, y: next.coord_y }));
}

