/**
 * @file MapGestureSurface.types.ts
 * @description Contrato de tipos compartilhado entre as implementações Web e Native de `MapGestureSurface`.
 */
import type { ReactNode } from "react";
import type { MapBounds, MapView } from "./mapViewport";

/** Propriedades esperadas pelas superfícies de gesto 2D (`MapGestureSurface.web` e `MapGestureSurface.native`). */
export type MapGestureProps = {
  bounds: MapBounds; view: MapView; children: ReactNode;
  onChange: (view: MapView) => void;
  onDrag: (gesture?: "pan" | "zoom") => void;
};
