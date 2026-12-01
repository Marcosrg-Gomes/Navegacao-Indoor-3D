import Svg, {
  Circle,
  G,
  Image as SvgImage,
  Line,
  Path,
  Rect,
  SvgXml,
  Text as SvgText,
} from "react-native-svg";
import { View } from "react-native";
import type { Aresta, No, NoRota } from "@/types";
import { coordenadaNormalizada, TIPO_NO_COR } from "@/types";
import { getAssetUrl } from "@/services/api";
import { RouteOverlay } from "./RouteOverlay";
import type { PositionEstimate } from "@/positioning/types";
import { colors } from "@/constants/colors";
import { headingFromStepIndex, markerHeading, stepPositionForIndex, type MapOrientation } from "./navigationOrientation";
import { isSvgPlan, orientPlanSvg } from "./planOrientation";
import { usePlanSvg } from "@/hooks/usePlanSvg";
import { plexFamily } from "@/constants/typography";

type FloorMapProps = {
  width: number;
  height: number;
  nodes: No[];
  edges?: Aresta[];
  routeNodes?: NoRota[];
  originNodeId?: number | null;
  destinationNodeId?: number | null;
  highlightNodeId?: number | null;
  pinnedNodeIds?: number[];
  /** URL externa ou caminho relativo retornado pelo upload (`/static/...`). */
  imagemPlantaUrl?: string | null;
  floorId?: number;
  onNodePress?: (node: No) => void;
  detailZoom?: number;
  /** Rotação visual da planta (0° ou 180°); mantém rótulos e seta legíveis. */
  mapRotation?: MapOrientation;
  position?: PositionEstimate | null;
  compact?: boolean;
  /** Índice do passo atual na navegação real (para atualizar a seta ao clicar "Próximo passo"). */
  activeStepIndex?: number;
  /** Indica modo de navegação real passo a passo. */
  navigating?: boolean;
};

export function FloorMap({
  width,
  height,
  nodes,
  edges = [],
  routeNodes = [],
  originNodeId,
  destinationNodeId,
  highlightNodeId,
  pinnedNodeIds = [],
  imagemPlantaUrl,
  floorId,
  onNodePress,
  detailZoom = 1,
  mapRotation = 0,
  position,
  compact = false,
  activeStepIndex,
  navigating = false,
}: FloorMapProps) {
  const toX = (coord: number) => coordenadaNormalizada(coord) * width;
  const toY = (coord: number) => coordenadaNormalizada(coord) * height;
  const plantaUrl = getAssetUrl(imagemPlantaUrl);
  const transitions = ["elevador", "escada", "escada_rolante"];
  const priority = (node: No) => [originNodeId, destinationNodeId].includes(node.id) ? 0 : transitions.includes(node.tipo) ? 1 : 2;
  const visibleNodes = nodes.filter((node) => node.tipo !== "corredor" || [originNodeId, destinationNodeId, highlightNodeId].includes(node.id))
    .sort((a, b) => priority(a) - priority(b));
  const originNode = nodes.find((node) => node.id === originNodeId);
  const focus = position && position.floorId === floorId ? { x: position.x, y: position.y }
    : originNode ? { x: originNode.coord_x, y: originNode.coord_y } : null;
  const nearbyStores = new Set(nodes.filter((node) => node.tipo === "loja")
    .sort((a, b) => focus ? Math.hypot((a.coord_x - focus.x) * width, (a.coord_y - focus.y) * height) - Math.hypot((b.coord_x - focus.x) * width, (b.coord_y - focus.y) * height) : a.id - b.id)
    .slice(0, compact && position?.source === "simulation" ? 0 : 3).map((node) => node.id));
  const occupiedLabels: { x: number; y: number; width: number }[] = [];
  // Com a planta a 180°, "acima na tela" é coord_y crescente.
  const screenUp = mapRotation === 180 ? -1 : 1;
  const upright = (x: number, y: number) => mapRotation ? `rotate(${-mapRotation} ${x} ${y})` : undefined;
  // Planta SVG: renderizada como camada própria, com os textos gravados contra-rotacionados a 180°.
  const planSvg = usePlanSvg(plantaUrl);
  const svgPlan = isSvgPlan(plantaUrl);
  const planOpacity = compact ? .58 : 1;
  // ========================================================================
  // SEÇÃO CRÍTICA: Lógica de navegação real passo a passo e posição da seta
  // ========================================================================
  // O sistema trabalha em dois modos:
  //   1. Simulação: o marcador segue a rota automaticamente (posição.source === "simulation")
  //   2. Navegação real: o visitante avança passo a passo clicando "Próximo passo"
  //
  // isRealNav é verdadeiro apenas no modo navegação real (navigating=true + activeStepIndex definido).
  // Nesse modo, a seta e o marcador usam activeStepIndex para pular de passo em passo,
  // sem alterar a origem confirmada por QR (que fica armazenada no NavigationContext).
  //
  // Quando NÃO está em navegação real, a seta segue a posição estimada (QR ou manual)
  // e aponta para o próximo nó da rota (headingToNextRouteNode), como no Waze.
  // ========================================================================
  const isRealNav = navigating && activeStepIndex !== undefined && activeStepIndex >= 0;

  // targetFloorId define em qual piso o mapa deve renderizar a seta e o marcador.
  // Prioridade: floorId do componente > floorId da posição estimada > 0 (fallback).
  const targetFloorId = floorId ?? position?.floorId ?? 0;

  // markerPos: coordenadas onde o marcador de posição será desenhado no mapa.
  // - Em navegação real: usa stepPositionForIndex para pular para o nó do passo atual.
  // - Em simulação/manual: usa a posição estimada se estiver no mesmo piso.
  const markerPos = isRealNav
    ? stepPositionForIndex(routeNodes, targetFloorId, activeStepIndex)
    : (position && position.floorId === floorId ? { floorId: position.floorId, x: position.x, y: position.y } : null);

  // markerRotation: ângulo de rotação da seta de navegação (0° = para cima na planta).
  // - Em navegação real: headingFromStepIndex calcula o rumo do trecho correspondente ao passo atual.
  // - Em simulação/manual: markerHeading usa upcomingRouteHeading para apontar para o próximo nó,
  //   ou fallback para o heading da posição estimada, ou 0° (para cima).
  const markerRotation = isRealNav
    ? headingFromStepIndex(routeNodes, targetFloorId, activeStepIndex)
    : markerHeading(routeNodes, floorId ?? position?.floorId, position ?? null);

  return (
    <View style={{ width, height, backgroundColor: compact ? colors.primarySoft : colors.bg }}>
    {planSvg && <View testID="floor-plan-layer" pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: 0, top: 0, width, height, opacity: planOpacity }}>
      <SvgXml xml={orientPlanSvg(planSvg, mapRotation)} width={width} height={height} preserveAspectRatio="none" />
    </View>}
    <Svg
      style={{ position: "absolute", left: 0, top: 0 }}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Mapa 2D do piso com nós e rota de navegação"
    >
      <G>
        <SvgText transform={upright(width / 2, height * 0.055)} x={width / 2} y={height * 0.055} fill={colors.textMuted} fontSize={13} fontWeight="800" textAnchor="middle">Norte</SvgText>
        {planSvg ? null : plantaUrl ? (
          // Enquanto a planta SVG carrega a 180°, não exibe a imagem com textos invertidos.
          svgPlan && mapRotation === 180 ? null : <SvgImage
            x={0}
            y={0}
            width={width}
            height={height}
            href={{ uri: plantaUrl }}
            preserveAspectRatio="none"
            opacity={planOpacity}
          />
        ) : (
          <>
            <Rect
              x={width * 0.04}
              y={height * 0.06}
              width={width * 0.92}
              height={height * 0.88}
              fill={colors.surfaceElevated}
              stroke={colors.border}
              strokeWidth={2}
            />
            <Rect
              x={width * 0.08}
              y={height * 0.1}
              width={width * 0.84}
              height={height * 0.12}
              fill={colors.surfaceHover}
            />
            <Rect
              x={width * 0.08}
              y={height * 0.78}
              width={width * 0.84}
              height={height * 0.12}
              fill={colors.surfaceHover}
            />
            <Rect
              x={width * 0.08}
              y={height * 0.28}
              width={width * 0.84}
              height={height * 0.46}
              fill={colors.primaryLighter}
            />
            <SvgText
              transform={upright(width / 2, height * 0.5)}
              x={width / 2}
              y={height * 0.52}
              fill={colors.textMuted}
              fontSize={14}
              fontWeight="600"
              textAnchor="middle"
            >
              Planta baixa não cadastrada
            </SvgText>
          </>
        )}

        {edges.map((edge) => {
          const from = nodes.find((node) => node.id === edge.no_origem_id);
          const to = nodes.find((node) => node.id === edge.no_destino_id);
          if (!from || !to || !edge.ativa) return null;
          return (
            <G key={edge.id}>
              <Line x1={toX(from.coord_x)} y1={toY(from.coord_y)} x2={toX(to.coord_x)} y2={toY(to.coord_y)} stroke={compact ? colors.surface : colors.textMuted} strokeWidth={compact ? 10 : 2.5} strokeLinecap="round" opacity={compact ? 1 : .5} />
            </G>
          );
        })}

        <RouteOverlay width={width} height={height} routeNodes={routeNodes} floorId={floorId} showEndpoints={false} position={position} mapRotation={mapRotation} activeStepIndex={isRealNav ? activeStepIndex : undefined} />

        {visibleNodes.map((node) => {
          const isOrigin = node.id === originNodeId;
          const isDestination = node.id === destinationNodeId;
          const isHighlight = node.id === highlightNodeId;
          const radius = isOrigin || isDestination || isHighlight ? 9 : compact && node.tipo === "loja" ? 3.5 : 6;
          const fill = isOrigin
            ? colors.origin
            : isDestination
              ? colors.destination
              : TIPO_NO_COR[node.tipo] ?? colors.textMuted;

          const transition = transitions.includes(node.tipo);
          const pinned = pinnedNodeIds.includes(node.id);
          const code = node.codigo.replace(/^(T|M)_LOJA_/, "");
          const storeName = node.nome || code;
          const label = isOrigin
            ? position?.source === "simulation"
              ? null
              : compact
              ? "Você"
              : "Você está aqui"
            : isDestination || isHighlight
            ? node.nome || "Destino"
            : pinned
            ? "★ " + storeName
            : compact && position?.source === "simulation"
            ? null
            : node.tipo === "banheiro"
            ? "WC"
            : transition
            ? node.tipo === "elevador"
              ? "Elevador"
              : "Escada"
            : node.tipo === "loja"
            ? storeName
            : null;
          const labelWidth = Math.min(compact ? 124 : 184, (label?.length || 0) * (compact ? 6.2 : 6.8) + 18);
          const labelX = Math.max(labelWidth / 2 + 4, Math.min(width - labelWidth / 2 - 4, toX(node.coord_x) + (isOrigin || isDestination ? 0 : node.coord_x < .5 ? -labelWidth / 2 - 12 : labelWidth / 2 + 12)));
          const preferredY = toY(node.coord_y) - (isOrigin || isDestination ? 23 * screenUp : 0);
          const labelY = [0, -26, 26, -52, 52].map((offset) => Math.max(16, Math.min(height - 16, preferredY + offset)))
            .find((y) => !occupiedLabels.some((other) => Math.abs(other.y - y) < 25 && Math.abs(other.x - labelX) < (other.width + labelWidth) / 2 + 5)
              && !visibleNodes.some((point) => Math.abs(toY(point.coord_y) - y) < 21 && Math.abs(toX(point.coord_x) - labelX) < labelWidth / 2 + 10));
          if (label && labelY !== undefined) occupiedLabels.push({ x: labelX, y: labelY, width: labelWidth });
          return <G key={node.id} onPress={() => onNodePress?.(node)} role="img" aria-label={node.nome || node.tipo}>
            {label && labelY !== undefined && Math.abs(labelY - preferredY) > 2 && <Line x1={toX(node.coord_x)} y1={toY(node.coord_y)} x2={labelX} y2={labelY} stroke={colors.border} strokeWidth={1} />}
            <Circle cx={toX(node.coord_x)} cy={toY(node.coord_y)} r={22} fill={fill} opacity={isOrigin || isDestination ? .18 : 0.01} />
            {(isHighlight || pinned) && <Rect x={toX(node.coord_x) - 14} y={toY(node.coord_y) - 14} width={28} height={28} fill="none" stroke={colors.accentDark} strokeWidth={3} strokeDasharray={pinned ? "4 3" : undefined} />}
            {isOrigin && (() => { const index = routeNodes.findIndex((point) => point.id === node.id); const next = index >= 0 ? routeNodes[index + 1] : undefined; if (!next || next.piso_id !== node.piso_id) return null; const dx = toX(next.coord_x) - toX(node.coord_x), dy = toY(next.coord_y) - toY(node.coord_y); if (Math.hypot(dx, dy) < 1) return null; return <Path d="M 15 -6 L 23 0 L 15 6" transform={`translate(${toX(node.coord_x)}, ${toY(node.coord_y)}) rotate(${Math.atan2(dy, dx) * 180 / Math.PI})`} fill="none" stroke={colors.success} strokeWidth={3} accessibilityLabel="Sentido inicial do percurso, não orientação do aparelho" />; })()}
            {isDestination ? <Rect testID="destination-marker" x={toX(node.coord_x) - radius} y={toY(node.coord_y) - radius} width={radius * 2} height={radius * 2} fill={fill} stroke={colors.surface} strokeWidth={2} />
              : <Circle cx={toX(node.coord_x)} cy={toY(node.coord_y)} r={radius} fill={transition && !isOrigin ? colors.accessible : fill} stroke={colors.surface} strokeWidth={2} />}
            {label && labelY !== undefined && <G transform={`rotate(${-mapRotation} ${labelX} ${labelY})`}>
              <Rect x={labelX - labelWidth / 2} y={labelY - (compact ? 10 : 11)} width={labelWidth} height={compact ? 20 : 22} rx={compact ? 10 : 6} fill={isOrigin ? colors.success : isDestination ? colors.danger : colors.surface} stroke={isOrigin || isDestination ? colors.surface : colors.border} strokeWidth={1} />
              <SvgText x={labelX} y={labelY + (compact ? 3 : 4)} fontSize={compact ? 10 : 11} fontFamily={plexFamily("600")} fontWeight="600" textAnchor="middle" fill={isOrigin || isDestination ? colors.textOnPrimary : colors.text}>{label.length > (compact ? 16 : 26) ? label.slice(0, compact ? 15 : 24) + "…" : label}</SvgText>
            </G>}            
          </G>;
        })}
        // ========================================================================
        // RENDERIZAÇÃO DO MARCADOR DE POSIÇÃO E SETA DE NAVEGAÇÃO (2D)
        // ========================================================================
        // O NavigationMarker desenha:
        //   1. Um halo translúcido (círculo externo) ao redor da posição.
        //   2. Um círculo branco com borda primária (círculo interno).
        //   3. Uma seta preenchida (Path SVG) rotacionada conforme markerRotation.
        //   4. Opcionalmente, um rótulo "Você" acima do marcador.
        //
        // A rotação da seta é aplicada via transform rotate() no elemento G.
        // Quando o mapa está a 180°, o rótulo é contra-rotacionado (-mapRotation)
        // para continuar legível (não fica de cabeça para baixo).
        //
        // A seta NÃO gira a planta — apenas aponta para o trecho atual da rota.
        // A planta só alterna entre 0° e 180° (regra única de orientação).
        // ========================================================================
        {markerPos && <NavigationMarker x={toX(markerPos.x)} y={toY(markerPos.y)} rotation={markerRotation}
          mapRotation={mapRotation} simulated={position?.source === "simulation"} showLabel={!compact} />}
      </G>
    </Svg>
    </View>
  );
}

/**
 * ============================================================================
 * NavigationMarker — Indicador de navegação 2D (seta dentro do ponto de posição)
 * ============================================================================
 *
 * Desenha o marcador de posição no mapa 2D com os seguintes elementos:
 *
 *   1. Halo (círculo externo, r=22, cor primária, opacidade .12):
 *      Área visual ao redor da posição, sem interatividade.
 *
 *   2. Círculo interno (r=16, branco com borda primária):
 *      Representa o ponto exato da posição no mapa.
 *
 *   3. Seta de navegação (Path SVG, rotacionada):
 *      A seta aponta para o trecho atual da rota (vertical ou horizontal).
 *      A rotação é recebida via parâmetro `rotation` (calculado em markerRotation
 *      no componente pai FloorMap).
 *      - Rotação 0°: seta aponta para cima (norte da planta)
 *      - Rotação 180°: seta aponta para baixo (sul da planta)
 *      - Rotação 90°: seta aponta para a direita
 *      - Rotação 270°: seta aponta para a esquerda
 *
 *   4. Rótulo "Você" (opcional, showLabel=true):
 *      Exibido acima do marcador, contra-rotacionado (-mapRotation) para
 *      continuar legível quando o mapa está a 180°.
 *
 * Props:
 *   x, y:        Coordenadas do marcador no espaço do SVG (pixels).
 *   rotation:    Ângulo da seta em graus (0° = para cima).
 *   mapRotation: Rotação da planta (0° ou 180°). Usado para contra-rotacionar o rótulo.
 *   simulated:   Se verdadeiro, a posição veio de simulação (não de QR/manual).
 *   showLabel:   Se verdadeiro, exibe o rótulo "Você" acima do marcador.
 *
 * Acessibilidade:
 *   testID="position-marker" para automação de testes E2E.
 *   aria-label descreve se a posição é simulada ou confirmada.
 *
 * Regras de orientação (compartilhadas com o 3D):
 *   - A planta e a câmera 3D só assumem 0° (norte para cima) ou 180°.
 *   - A seta acompanha o trecho imediato da rota; o mapa não gira nas curvas.
 *   - Histerese: curvas laterais nunca giram o mapa; só inversão clara troca 0° ↔ 180°.
 * ============================================================================
 */
export function NavigationMarker({ x, y, rotation, mapRotation, simulated, showLabel }: { x: number; y: number; rotation: number; mapRotation: number; simulated: boolean; showLabel: boolean }) {
  return <G testID="position-marker" role="img" aria-label={simulated ? "Sua posição simulada; a seta indica o sentido do percurso" : "Sua última posição confirmada"}>
    {/* Halo translúcido ao redor da posição (sem interatividade) */}
    <Circle cx={x} cy={y} r={22} fill={colors.primary} opacity={.12} pointerEvents="none" />
    {/* Círculo interno branco com borda: ponto exato da posição */}
    <Circle cx={x} cy={y} r={16} fill={colors.surface} stroke={colors.primary} strokeWidth={2} pointerEvents="none" />
    {/* Seta de navegação rotacionada conforme o trecho atual da rota */}
    <G testID="position-arrow" transform={`translate(${x} ${y}) rotate(${rotation})`} pointerEvents="none">
      <Path d="M 0 -12 L 9 8 L 0 3.5 L -9 8 Z" fill={colors.primary} stroke={colors.surface} strokeWidth={1.5} strokeLinejoin="round" />
    </G>
    {/* Rótulo "Você" contra-rotacionado para ficar legível a 180° */}
    {showLabel && <G transform={`rotate(${-mapRotation} ${x} ${y})`}>
      <Rect x={x - 20} y={y - 44} width={40} height={18} rx={9} fill={colors.primary} />
      <SvgText x={x} y={y - 31} textAnchor="middle" fontSize={11} fontFamily={plexFamily("700")} fontWeight="700" fill={colors.textOnPrimary}>Você</SvgText>
    </G>}
  </G>;
}
