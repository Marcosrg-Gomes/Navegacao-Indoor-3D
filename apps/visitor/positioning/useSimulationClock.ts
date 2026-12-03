/**
 * Hook React que conecta o `SimulationClock` ao ciclo de vida do componente e
 * às preferências do sistema operacional/navegador.
 *
 * Trata automaticamente:
 * - Preferência de movimento reduzido (`prefers-reduced-motion` na web ou
 *   `AccessibilityInfo.isReduceMotionEnabled` no nativo), elevando o intervalo
 *   mínimo entre ticks de `33 ms` para `1000 ms`.
 * - Pausas automáticas quando o app vai para segundo plano (`AppState !== "active"`)
 *   ou quando a flag `active` está desligada.
 */
import { useCallback, useEffect, useRef, type Dispatch } from "react";
import { AccessibilityInfo, AppState, Platform } from "react-native";
import { SimulationClock } from "./providers/Simulation";
import type { PositionEvent } from "./session";
import type { PositionSession } from "./types";
import type { SimulationSpeed } from "./simulation";

/**
 * Gerencia o relógio da simulação e devolve comandos estáveis (`pause`, `stop`, `setSpeed`)
 * que contabilizam o último quadro antes de despachar eventos ao reducer da sessão.
 */
export function useSimulationClock(session: PositionSession, dispatch: Dispatch<PositionEvent>, active: boolean) {
  const clock = useRef<SimulationClock | null>(null);
  if (!clock.current) clock.current = new SimulationClock();

  useEffect(() => {
    const setReduced = (enabled: boolean) => clock.current?.setMinTickMs(enabled ? 1000 : 33);
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
      const update = () => setReduced(preference.matches);
      update();
      preference.addEventListener("change", update);
      return () => preference.removeEventListener("change", update);
    }
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (mounted) setReduced(enabled); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);

  /** Descarrega a fração do quadro atual, para o relógio e pausa a sessão. */
  const pause = useCallback(() => {
    clock.current!.flush();
    clock.current!.stop();
    dispatch({ type: "pause" });
  }, [dispatch]);

  /** Interrompe o relógio imediatamente e encerra a simulação mantendo a origem confirmada. */
  const stop = useCallback(() => {
    clock.current!.stop();
    dispatch({ type: "stop" });
  }, [dispatch]);

  /** Atualiza a velocidade após computar o deslocamento pendente na velocidade anterior. */
  const setSpeed = useCallback((speed: SimulationSpeed) => {
    clock.current!.flush();
    dispatch({ type: "speed", speed });
  }, [dispatch]);

  useEffect(() => {
    if (session.status !== "running") return;
    if (!active || AppState.currentState !== "active") {
      dispatch({ type: "pause" });
      return;
    }
    clock.current!.start(session.generation, dispatch);
    return () => clock.current!.stop();
  }, [session.status, session.generation, active, dispatch]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") pause();
    });
    return () => { subscription.remove(); clock.current!.stop(); };
  }, [pause]);

  return { pause, stop, setSpeed };
}
