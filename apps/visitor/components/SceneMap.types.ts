import type { ReactNode } from "react";
import type { EtapaRota, NoRota } from "../types";
import type { PositionEstimate } from "../positioning/types";

export type SceneMapProps = {
  initialMode?: "auto" | "3d" | "2d";
  previewStep?: EtapaRota | null;
  shoppingId?: number;
  navigationRevision?: string | null;
  floorId: number;
  routeNodes: NoRota[];
  position?: PositionEstimate | null;
  following?: boolean;
  onExplore?: () => void;
  compact?: boolean;
  controlsTop?: number;
  /** Distância do rodapé do mapa para o seletor Auto/3D/2D no modo compacto. */
  controlsBottom?: number;
  originNodeId?: number;
  destinationNodeId?: number;
  onPoiPress: (id: number) => void;
  width: number;
  height: number;
  onLocate: () => void;
  locateRequest: number;
  hasOrigin: boolean;
  activeStepIndex?: number;
  navigating?: boolean;
  fallback: ReactNode;
};
