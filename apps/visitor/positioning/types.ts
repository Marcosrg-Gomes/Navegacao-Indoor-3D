/**
 * Tipos centrais da camada de posicionamento e sessão de deslocamento (`apps/visitor/positioning`).
 *
 * Separa explicitamente a posição confirmada pelo visitante (`confirmed`, via QR Code,
 * seleção manual ou chegada confirmada) da posição simulada (`simulated`), garantindo
 * que demonstrações ou simulações nunca corrompam a origem real da sessão.
 */
import type { No } from "../types";
import type { SimulationMotion } from "./simulation";

/** Origens reais aceitas para confirmar a posição física do visitante. */
export type LocationSource = "qr" | "manual" | "arrival";
/** Origem de uma estimativa exibida no mapa, incluindo simulação. */
export type PositionSource = LocationSource | "simulation";

/** Estimativa instantânea de posição sobre o grafo normalizado `[0, 1]` de um piso. */
export type PositionEstimate = {
  source: PositionSource;
  shoppingCode: string;
  floorId: number;
  x: number;
  y: number;
  fromNodeId: number;
  toNodeId: number;
  edgeProgress: number;
  /** Rumo do deslocamento em graus: 0 aponta para cima, 90 para a direita. */
  heading?: number;
  observedAt: number;
  routeRevision: string | null;
};

/** Posição física validada associada a um nó ativo do grafo. */
export type ConfirmedPosition = {
  node: No;
  estimate: PositionEstimate & { source: LocationSource };
};

/** Estados possíveis da máquina de estados de simulação de percurso. */
export type SimulationStatus = "idle" | "running" | "paused" | "rerouting" | "arrived" | "error";

/** A confirmação é a única fonte de originNode; simular nunca a sobrescreve. */
export type PositionSession = {
  confirmed: ConfirmedPosition | null;
  simulated: PositionEstimate | null;
  motion: SimulationMotion | null;
  status: SimulationStatus;
  /** Invalida observações enfileiradas quando a sessão para ou muda de origem. */
  generation: number;
};
