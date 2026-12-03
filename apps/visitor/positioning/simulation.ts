/**
 * Cinemática determinística da simulação de caminhada ao longo de um `SimulationTrack`.
 *
 * Mantém a velocidade base (`1 m/s`) e multiplicadores de demonstração (`1x`, `2x`, `4x`),
 * avançando o deslocamento acumulado proporcionalmente ao tempo decorrido (`elapsedMs`).
 */
import { sampleSimulation, type SimulationProgress, type SimulationTrack } from "./routeProgress";

/** Multiplicadores de velocidade permitidos na demonstração de percurso. */
export const SIMULATION_SPEEDS = [1, 2, 4] as const;
/** Tipo literal dos multiplicadores de velocidade válidos. */
export type SimulationSpeed = (typeof SIMULATION_SPEEDS)[number];
/** Velocidade base de caminhada adotada pela simulação (1 metro por segundo). */
export const WALKING_METERS_PER_SECOND = 1;

/** Estado cinemático da simulação contendo trilha compilada, progresso atual e velocidade. */
export type SimulationMotion = {
  track: SimulationTrack;
  progress: SimulationProgress;
  speed: SimulationSpeed;
};

/**
 * Inicializa um `SimulationMotion` no metro zero (`traveledMeters = 0`) com velocidade `1x`.
 *
 * @param track - Trilha validada compilada a partir da resposta oficial da API.
 * @param at - Timestamp monotônico de início (ms).
 */
export function createSimulationMotion(track: SimulationTrack, at: number): SimulationMotion {
  return { track, progress: sampleSimulation(track, 0, at), speed: 1 };
}

/**
 * Avança a simulação pelo intervalo `elapsedMs` sem ultrapassar o total do trajeto
 * e ignorando deltas inválidos ou timestamps regressivos.
 *
 * @param motion - Estado cinemático anterior.
 * @param elapsedMs - Tempo decorrido desde o último quadro/tick (ms).
 * @param observedAt - Timestamp monotônico da nova observação (ms).
 * @returns Novo `SimulationMotion` amostrado ou o próprio objeto se não houver avanço.
 */
export function advanceSimulation(motion: SimulationMotion, elapsedMs: number, observedAt: number): SimulationMotion {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0 || !Number.isFinite(observedAt) || observedAt < motion.progress.position.observedAt || motion.progress.arrived) return motion;
  const distance = motion.progress.traveledMeters + elapsedMs / 1000 * WALKING_METERS_PER_SECOND * motion.speed;
  // Um intervalo muito grande só pode levar até o fim do trajeto.
  return { ...motion, progress: sampleSimulation(motion.track, Math.min(distance, motion.track.totalMeters), observedAt) };
}
