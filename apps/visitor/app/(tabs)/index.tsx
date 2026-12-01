import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/AppText";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AccessibleSheet } from "@/components/AccessibleSheet";
import { SceneMap } from "@/components/SceneMap";
import { Map2D } from "@/components/Map2D";
import { SearchBar } from "@/components/SearchBar";
import { PoiDetails } from "@/components/PoiDetails";
import { WayfindingIcon } from "@/components/WayfindingIcon";
import { RouteGuide } from "@/components/RouteGuide";
import { WazeManeuverBanner, WazeNavigationPanel } from "@/components/WazeNavigationPanel";
import { FirstVisitHelp, MapHelp } from "@/components/MapHelp";
import { useNavigation } from "@/context/NavigationContext";
import { getPoi, listPois, resolveQrCode } from "@/services/api";
import { TIPO_NO_LABEL, getStatusOperacional, STATUS_OPERACIONAL_LABEL, type Loja, type No } from "@/types";
import { colors } from "@/constants/colors";
import { useIsFocused } from "@react-navigation/native";
import { useDirectory } from "@/hooks/useDirectory";
import { useAccessibilityAnnouncer } from "@/hooks/useAccessibilityAnnouncer";
import { IntentHome } from "@/components/IntentHome";
import { RAIL_WIDTH, useRailLayout } from "@/components/VisitorTabBar";
import { FloorSwitcher } from "@/components/FloorSwitcher";
import { OrientationPicker } from "@/components/OrientationPicker";
import { DsButton, DsError, DsToggle } from "@/components/DesignSystem";
import { SavedPlacesSheet } from "@/components/SavedPlacesSheet";
import { directoryStyles as d, paper, ink } from "@/components/directoryDesign";
import { useVisitPlan } from "@/context/VisitPlan";
import { useVisitorPreferences } from "@/context/VisitorPreferences";
import type { EtapaRota } from "@/types";

export default function MapScreen() {
  const nav = useNavigation();
  const router = useRouter();
  const directory = useDirectory(useIsFocused());
  const plan = useVisitPlan();
  const preferences = useVisitorPreferences();
  // Anuncia mudanças de rota, chegada e piso para leitores de tela.
  useAccessibilityAnnouncer();
  const scroll = useRef<ScrollView>(null);
  const mapOffset = useRef(0);
  const guideOffset = useRef(0);
  const goToMap = () => scroll.current?.scrollTo({ y: mapOffset.current, animated: false });
  const [fullMap, setFullMap] = useState(false);
  const [following, setFollowing] = useState(true);
  const [mobileMapSpace, setMobileMapSpace] = useState(0);
  const [lost, setLost] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [preview, setPreview] = useState<EtapaRota | null>(null);
  const [navigating, setNavigating] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const activeRoute = !nav.hasArrived && !!(nav.route || nav.routeLoading || nav.routeError);
  const showMap = fullMap || activeRoute || nav.hasArrived;
  const nearFavorites = directory.places.filter((place) => (preferences.data.favorites[nav.shopping?.codigo || ""] || []).includes(place.key) && directory.distances?.[place.node.id] !== undefined && directory.distances[place.node.id] <= 35);
  async function previewStep(step: EtapaRota) { await nav.selectFloor(step.piso_origem_id); setPreview(step); requestAnimationFrame(goToMap); }
  useEffect(() => { setPreview(null); setNavigating(false); setActiveStepIndex(0); }, [nav.route, nav.hasArrived]);

  const params = useLocalSearchParams<{ qr?: string; token?: string; manualOrigin?: string; shopping?: string; floor?: string; locate?: string }>();
  // Ler parâmetros QR diretamente da URL do navegador.
  let urlQr: string | undefined;
  let urlToken: string | undefined;
  if (typeof window !== "undefined" && window.location.search) {
    const search = new URLSearchParams(window.location.search);
    const qr = search.get("qr");
    const token = search.get("token");
    if (qr) urlQr = qr;
    if (token) urlToken = token;
  }
  const qrParam = urlQr || params.qr;
  const tokenParam = urlToken || params.token;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const mobileJourney = width < 600;
  const mobileMapHeight = Math.max(280, height - 190);
  // Desktop (trilho lateral): painel de controles à esquerda e mapa ocupando o restante da tela.
  const rail = useRailLayout();
  const split = rail && showMap;
  const viewportWidth = split ? Math.max(420, width - RAIL_WIDTH - SPLIT_SIDE - 50) : Math.max(240, Math.min(width - 34, 1080));
  const mapHeight = split ? Math.max(420, height - 190) : Math.min(600, Math.max(420, height * .64));
  const [locateRequest, setLocateRequest] = useState(0);

  function locate() {
    setFollowing(true);
    setLocateRequest((value) => value + 1);
    const floorId = nav.positionEstimate?.floorId ?? nav.originNode?.piso_id;
    if (floorId && floorId !== nav.floor?.id) void nav.selectFloor(floorId);
  }

  function startRealNavigation() {
    setActiveStepIndex(0);
    setNavigating(true);
    locate();
  }

  function stopRealNavigation() {
    setNavigating(false);
    setActiveStepIndex(0);
  }

  function nextRealStep() {
    const steps = nav.route?.etapas?.filter((item) => item.tipo !== "inicio") ?? [];
    const nextIndex = Math.min(activeStepIndex + 1, Math.max(0, steps.length - 1));
    setActiveStepIndex(nextIndex);
    const targetFloor = steps[nextIndex]?.piso_origem_id;
    if (targetFloor && targetFloor !== nav.floor?.id) void nav.selectFloor(targetFloor);
  }

  function prevRealStep() {
    const steps = nav.route?.etapas?.filter((item) => item.tipo !== "inicio") ?? [];
    const prevIndex = Math.max(0, activeStepIndex - 1);
    setActiveStepIndex(prevIndex);
    const targetFloor = steps[prevIndex]?.piso_origem_id;
    if (targetFloor && targetFloor !== nav.floor?.id) void nav.selectFloor(targetFloor);
  }

  const [manual, setManual] = useState(false);
  const [help, setHelp] = useState(false);
  const [options, setOptions] = useState(false);
  const [reference, setReference] = useState<No | null>(null);
  const [accessibilityHelp, setAccessibilityHelp] = useState(false);
  const [poi, setPoi] = useState<Loja | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [qrBusy, setQrBusy] = useState(false);

  useEffect(() => {
    if (nav.hasArrived) setLocateRequest((value) => value + 1);
  }, [nav.hasArrived]);
  useEffect(() => {
    if (following && nav.simulationStatus !== "idle" && nav.positionEstimate?.floorId && nav.floor?.id !== nav.positionEstimate.floorId)
      void nav.selectFloor(nav.positionEstimate.floorId);
  }, [following, nav.simulationStatus, nav.positionEstimate?.floorId, nav.floor?.id]);
  useEffect(() => { if (nav.simulationStatus === "running" && nav.simulationProgress?.traveledMeters === 0) setFollowing(true); }, [nav.simulationStatus]);
  useEffect(() => {
    if (params.locate === "1" && !nav.loading && nav.originNode) { setFullMap(true); locate(); router.setParams({ locate: "" }); }
  }, [params.locate, nav.loading, nav.originNode?.id]);
  useEffect(() => {
    if (params.manualOrigin === "1") { setManual(true); router.setParams({ manualOrigin: "" }); }
  }, [params.manualOrigin]);

  const qrProcessingRef = useRef(false);
  useEffect(() => {
    const token = qrParam || tokenParam;
    if (token) setFullMap(true);
    if (!token || nav.loading || qrProcessingRef.current) return;
    qrProcessingRef.current = true;
    setQrBusy(true);
    setLocalError(null);
    resolveQrCode(token)
      .then((result) => nav.setOriginNode(result.no, "qr"))
      .catch((e) => { setLocalError(e.message); setManual(true); })
      .finally(() => {
        setQrBusy(false);
        qrProcessingRef.current = false;
        router.setParams({ qr: "", token: "" });
      });
  }, [qrParam, tokenParam, nav.loading, nav.setOriginNode]);

  const initialSelection = useRef(false);
  useEffect(() => {
    if (nav.loading || initialSelection.current || !params.shopping) return;
    initialSelection.current = true;
    void nav.selectShopping(Number(params.shopping)).then(() => params.floor ? nav.selectFloor(Number(params.floor)) : undefined)
      .catch((error) => setLocalError(error.message));
  }, [nav.loading, params.shopping, params.floor]);

  async function chooseOrigin(node: No) {
    try {
      await nav.setOriginNode(node, "manual");
      setManual(false);
      setLocalError(null);
      locate();
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Falha ao definir a origem.");
    }
  }

  async function navigateTo(destination: Loja) {
    setPoi(null);
    await nav.setDestinationLoja(destination);
    if (!nav.originNode) setManual(true);
  }

  async function navigateToNode(destination: No) {
    setPoi(null);
    await nav.setDestinationNode(destination);
    if (!nav.originNode) setManual(true);
  }

  async function inspectNode(node: No) {
    try {
      const pois = await listPois({ shopping_id: nav.shopping?.id, piso_id: node.piso_id });
      const found = pois.find((item) => item.no_id === node.id);
      if (found) setPoi(found);
      else setReference(node);
    } catch (e) { setLocalError(e instanceof Error ? e.message : "Falha ao consultar o ponto."); }
  }

  const error = localError || nav.error;
  const status = nav.destinationLoja ? getStatusOperacional(nav.destinationLoja) : null;
  const renderMap = (surfaceHeight: number, compact: boolean) => nav.floor ? <SceneMap
    initialMode="auto" compact={compact} controlsTop={compact ? activeRoute ? 90 : 75 : undefined}
    navigationRevision={nav.navigationRevision} previewStep={preview}
    shoppingId={nav.shopping?.id} floorId={nav.floor.id} width={compact ? width : viewportWidth} height={surfaceHeight}
    routeNodes={nav.routeDisplayNodes} originNodeId={nav.originNode?.id} position={nav.positionEstimate}
    following={following && nav.simulationStatus !== "idle"} onExplore={() => setFollowing(false)}
    destinationNodeId={nav.hasArrived ? undefined : nav.destinationNodeId} onLocate={locate} locateRequest={locateRequest} hasOrigin={!!nav.originNode}
    activeStepIndex={navigating ? activeStepIndex : undefined} navigating={navigating}
    onPoiPress={(id) => { void getPoi(id).then(setPoi).catch((cause) => setLocalError(cause.message)); }}
    fallback={nav.graph?.piso_id === nav.floor.id ? <Map2D key={nav.floor.id} compact={compact} controlsTop={compact ? activeRoute ? 90 : 75 : undefined} width={compact ? width : viewportWidth} height={surfaceHeight}
      floor={nav.floor} graph={nav.graph} routeNodes={nav.routeDisplayNodes} origin={nav.originNode} position={nav.positionEstimate}
      following={following && nav.simulationStatus !== "idle"} onExplore={() => setFollowing(false)}
      destination={nav.hasArrived ? undefined : nav.destinationNodeId} onNodePress={(node) => void inspectNode(node)}
      activeStepIndex={navigating ? activeStepIndex : undefined} navigating={navigating}
      onLocate={locate} locateRequest={locateRequest} highlight={preview?.referencia_no_id ?? preview?.no_destino_id} />
      : <ActivityIndicator accessibilityLabel="Carregando piso" />} /> : <ActivityIndicator accessibilityLabel="Carregando piso" />;

  const sideContent = <>
        {(nav.loading || qrBusy) && <View style={styles.row}><ActivityIndicator /><Text>Carregando mapa e localização…</Text></View>}
        {error && <View style={styles.error} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => { setLocalError(null); nav.clearError(); void nav.refresh(); }}>
            <Text style={styles.link}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>}
        {!showMap && <IntentHome directory={directory} onOrigin={() => setManual(true)} onSaved={() => setSavedOpen(true)} onMap={() => router.push("/map")} onPoi={(p) => void navigateTo(p)} onHelp={() => setHelp(true)} />}
        {showMap && <Text accessibilityRole="header" style={d.section}>{activeRoute ? "Seu caminho" : nav.hasArrived ? "Você chegou." : "Mapa do shopping"}</Text>}

        {/* Banner de Destino Pendente sem Origem (Desktop) */}
        {nav.destinationNodeId && !nav.originNode && (
          <View style={styles.desktopPendingCard}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={styles.pendingIconBox}>
                <WayfindingIcon name="arrive" color={colors.primaryDark} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pendingCardLabel}>Destino selecionado:</Text>
                <Text style={styles.location}>{nav.destinationName}</Text>
              </View>
            </View>
            <Text style={styles.small}>
              Para traçar a rota até este local, precisamos saber seu ponto de partida.
            </Text>
            <View style={styles.row}>
              <DsButton variant="primary" onPress={() => setManual(true)}>
                Definir onde estou agora
              </DsButton>
              <DsButton variant="outline" onPress={() => nav.clearRoute()}>
                Cancelar destino
              </DsButton>
            </View>
          </View>
        )}

        {preferences.data.nearbyAlerts && nav.originNode && nearFavorites.length > 0 && <View style={d.line} accessibilityLiveRegion="polite"><Text style={d.label}>SEUS LUGARES POR PERTO</Text><Text style={d.text}>{nearFavorites.map((place) => place.name + " · " + Math.round(directory.distances![place.node.id]) + " m").join(" / ")}</Text><Text style={d.muted}>Até 35 m de percurso da última posição confirmada. Atualize por QR para conferir ao caminhar.</Text></View>}
        {showMap && !activeRoute && !nav.hasArrived && <TouchableOpacity accessibilityRole="button" style={d.link} onPress={() => { setFullMap(false); if (nav.hasArrived) nav.clearRoute(); }}><Text style={d.linkText}>← Buscar outro destino</Text></TouchableOpacity>}
        {nav.hasArrived && <View testID="arrival-notice" style={styles.arrival} accessibilityRole="alert" accessibilityLiveRegion="assertive">
          <View style={styles.row}><WayfindingIcon name="check" color={colors.success} /><Text style={styles.location}>Você chegou ao destino!</Text></View>
          <Text style={styles.controlText}>Localização atualizada para <Text testID="origin-label">{nav.originNode?.nome || nav.destinationName}</Text>.</Text>
          <Text style={styles.small}>Sua próxima rota começa aqui.</Text>
          <View style={styles.arrivalActions}>
            {plan.stops[0]?.id === nav.originNode?.id && <TouchableOpacity accessibilityRole="button" style={d.button} onPress={() => void plan.next()}><Text style={d.buttonText}>{plan.stops.length > 1 ? "Próxima parada: " + plan.stops[1].nome : "Concluir passeio"}</Text></TouchableOpacity>}
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Iniciar outra navegação" style={d.button} onPress={() => { nav.clearRoute(); setFullMap(false); }}><Text style={d.buttonText}>Escolher novo destino  →</Text></TouchableOpacity>
            <View style={d.row}><TouchableOpacity accessibilityRole="button" style={d.link} onPress={() => { nav.clearRoute(); setFullMap(false); }}><Text style={d.linkText}>Ver lugares próximos</Text></TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={d.link} onPress={() => setLost(true)}><Text style={d.linkText}>Corrigir minha posição</Text></TouchableOpacity></View>
          </View>
        </View>}
        {showMap && !activeRoute && !nav.hasArrived && <>
        <View style={styles.topLine}><View style={{ flex: 1 }}><SearchBar onSelect={(loja) => void navigateTo(loja)} onSelectNode={(node) => void navigateToNode(node)} shoppingId={nav.shopping?.id} /></View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Ajuda" style={styles.iconButton} onPress={() => setHelp(true)}><WayfindingIcon name="help" /></TouchableOpacity></View>
        <FirstVisitHelp onOpen={() => setHelp(true)} />
        {nav.shoppings.length > 1 && <ScrollView horizontal contentContainerStyle={styles.row} accessibilityLabel="Seletor de shopping">
          {nav.shoppings.map((s) => <TouchableOpacity key={s.id} accessibilityRole="button" accessibilityLabel={nav.shopping?.id === s.id ? s.nome + ", selecionado" : s.nome} accessibilityState={{ selected: nav.shopping?.id === s.id }} style={styles.chip}
            onPress={() => void nav.selectShopping(s.id)}><Text>{s.nome}{nav.shopping?.id === s.id ? " ✓" : ""}</Text></TouchableOpacity>)}
        </ScrollView>}
        <View style={styles.position}>
          <WayfindingIcon name="pin" color={colors.primary} size={24} />
          <View style={{ flex: 1, gap: 4 }}><Text style={styles.small}>Sua localização</Text>
            <Text style={styles.location} testID="origin-label">{nav.originNode?.nome || "Ponto de partida não definido"}</Text>
            {nav.originUpdate && <Text style={styles.small} testID="location-update">{nav.floors.find((f) => f.id === nav.originNode?.piso_id)?.nome} · {({ qr: "QR Code", manual: "Seleção manual", arrival: "Chegada confirmada" })[nav.originUpdate.source]} às {new Date(nav.originUpdate.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</Text>}
          </View>
        </View>
        <View style={styles.row}>
          <DsButton variant="primary" onPress={() => setManual(true)}>
            {nav.originNode ? "Alterar origem" : "Definir ponto de partida"}
          </DsButton>
          <DsButton variant="outline" onPress={() => router.push("/scan")}>
            Escanear QR
          </DsButton>
        </View>
        <View style={styles.accessibility}>
          <DsToggle
            checked={nav.acessivel}
            disabled={nav.arrivalLoading}
            label="Rota sem escadas"
            onPress={() => nav.setAcessivel(!nav.acessivel)}
          />
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: accessibilityHelp }} style={styles.helpButton}
            onPress={() => setAccessibilityHelp((value) => !value)}><Text style={styles.link}>O que é acessível?</Text></TouchableOpacity>
        </View>
        {accessibilityHelp && <View style={styles.help}>
          <Text style={styles.controlText}>Um caminho com menos barreiras</Text>
          <Text style={styles.small}>Usa os trechos cadastrados como acessíveis e o elevador para mudar de piso. Evita escadas e escadas rolantes. É útil para quem usa cadeira de rodas, carrinho de bebê ou tem dificuldade de locomoção.</Text>
          <Text style={styles.small}>O trajeto pode ser mais longo. Se o elevador estiver bloqueado e não houver alternativa acessível, o aplicativo informa que não encontrou uma rota.</Text>
          <Text style={styles.small}>A opção avalia o caminho cadastrado. Ela não confirma as condições de acessibilidade dentro de cada loja.</Text>
        </View>}
        <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: options }} style={styles.helpButton} onPress={() => setOptions((value) => !value)}><Text style={styles.link}>{options ? "Menos opções" : "Mais opções de navegação"}</Text></TouchableOpacity>
        {options && <View style={styles.row}><DsButton variant="outline" onPress={() => { void nav.returnToEntry().then(() => locate()); }}>
          Voltar para a entrada
        </DsButton><DsButton variant="outline" onPress={() => router.push("/explore")}>
          Favoritos e recentes
        </DsButton></View>}
        </>}
        {activeRoute && <Text testID="origin-label" style={d.muted}>Última posição: {nav.originNode?.nome}</Text>}
        {(activeRoute || nav.hasArrived) && nav.originUpdate && <Text style={d.muted} testID="location-update">{nav.floors.find((f) => f.id === nav.originNode?.piso_id)?.nome} · {({ qr: "QR Code", manual: "Seleção manual", arrival: "Chegada confirmada" })[nav.originUpdate.source]}</Text>}
        {activeRoute && <View onLayout={(event) => { guideOffset.current = event.nativeEvent.layout.y; }}><RouteGuide onMap={goToMap} onLost={() => setLost(true)} onPreview={(step) => void previewStep(step)} /></View>}
  </>;

  const mapBlock = <>
        {showMap && <View style={{ gap: 12 }} onLayout={(event) => { mapOffset.current = event.nativeEvent.layout.y; }}>
        {activeRoute && <View style={d.row}><TouchableOpacity accessibilityRole="button" style={d.link} onPress={() => scroll.current?.scrollTo({ y: guideOffset.current, animated: false })}><Text style={d.linkText}>↑ Voltar às instruções</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" style={d.link} onPress={() => setLost(true)}><Text style={d.linkText}>Corrigir localização</Text></TouchableOpacity></View>}
        {preview && <View style={d.line}><Text style={d.label}>PRÉVIA DO TRECHO / NÃO É POSIÇÃO AO VIVO</Text><Text style={d.text}>{preview.referencia || preview.texto}</Text><View style={d.row}><TouchableOpacity accessibilityRole="button" style={d.link} onPress={() => setPreview(null)}><Text style={d.linkText}>Voltar à vista do mapa</Text></TouchableOpacity>{preview.piso_origem_id !== preview.piso_destino_id && <TouchableOpacity accessibilityRole="button" style={d.link} onPress={() => { const following = nav.route?.etapas?.find((step) => step.no_origem_id === preview.no_destino_id && step.piso_destino_id === preview.piso_destino_id && step.no_origem_id !== step.no_destino_id); if (following) void previewStep(following); else { void nav.selectFloor(preview.piso_destino_id); setPreview(null); } }}><Text style={d.linkText}>Ver saída no outro piso ↗</Text></TouchableOpacity>}</View></View>}
        {nav.floors.length > 0 && <ScrollView horizontal contentContainerStyle={styles.row}>
          {nav.floors.map((f) => <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: nav.floor?.id === f.id }} key={f.id} style={[styles.chip, nav.floor?.id === f.id && styles.selected]}
            onPress={() => void nav.selectFloor(f.id)}><Text style={nav.floor?.id === f.id ? styles.buttonText : styles.controlText}>{f.nome}</Text></TouchableOpacity>)}
        </ScrollView>}
        <View style={{ gap: 5, paddingVertical: 4 }}>
          <Text style={styles.location}>Mapa: {nav.floor?.nome || "nenhum piso disponível"}</Text>
          {!nav.originNode && <Text style={styles.small}>Leia um QR Code ou selecione a origem para se localizar.</Text>}
        </View>
        {nav.mapError && <View style={styles.error} accessibilityRole="alert"><Text style={styles.errorText}>{nav.mapError}</Text><TouchableOpacity accessibilityRole="button" style={styles.helpButton} onPress={() => nav.floor && void nav.selectFloor(nav.floor.id)}><Text style={styles.link}>Tentar mapa novamente</Text></TouchableOpacity></View>}
        {nav.floor && renderMap(mapHeight, false)}

        {nav.destinationLoja && !nav.hasArrived && <TouchableOpacity accessibilityRole="button" style={styles.card} onPress={() => setPoi(nav.destinationLoja)}>
          <Text style={styles.location}>Destino: {nav.destinationLoja.nome}</Text>
          <Text style={status !== "aberto" ? styles.errorText : styles.small}>{status && STATUS_OPERACIONAL_LABEL[status]} · Ver informações</Text>
          {status !== "aberto" && <Text style={styles.errorText}>Atendimento indisponível neste local.</Text>}
        </TouchableOpacity>}
        </View>}
  </>;

  return (
    <View style={styles.screen} role="main" accessibilityLabel="Mapa e instruções de navegação">
      {mobileJourney ? (
        <View style={[styles.mobileJourney, { paddingTop: insets.top, backgroundColor: activeRoute ? colors.primaryDark : colors.bg }]}>
          <StatusBar style={activeRoute ? "light" : "dark"} backgroundColor={activeRoute ? colors.primaryDark : colors.bg} />
          <View style={styles.mobileMap} onLayout={(event) => setMobileMapSpace(Math.floor(event.nativeEvent.layout.height))}>
            {renderMap(mobileMapSpace || mobileMapHeight, true)}
            {activeRoute ? (
              <View style={styles.mobileTop}><WazeManeuverBanner navigating={navigating} currentStepIndex={activeStepIndex} /></View>
            ) : (
              <View style={styles.mobileTop} pointerEvents="box-none">
                <View style={styles.mobileSearchRow}>
                  <View style={{ flex: 1 }}>
                    <SearchBar
                      onSelect={(loja) => void navigateTo(loja)}
                      onSelectNode={(node) => void navigateToNode(node)}
                      shoppingId={nav.shopping?.id}
                      placeholder="Para onde você vai?"
                    />
                  </View>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Ajuda"
                    style={styles.mobileHelp}
                    onPress={() => setHelp(true)}
                  >
                    <WayfindingIcon name="help" color="#223246" />
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <FloorSwitcher
              floors={nav.floors}
              currentId={nav.floor?.id}
              top={Platform.OS === "web" ? activeRoute ? 155 : 136 : activeRoute ? 90 : 76}
              onSelect={(floorId) => { setFollowing(false); void nav.selectFloor(floorId); }}
            />
            {(nav.mapError || error) && (
              <View style={styles.mobileError} accessibilityRole="alert">
                <Text style={styles.errorText}>{error || nav.mapError}</Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => { setLocalError(null); nav.clearError(); void nav.refresh(); }}>
                  <Text style={styles.link}>Tentar novamente</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Painel Inferior Mobile Responsivo com Suporte a Destino Pendente e Confirmação de Origem */}
          {activeRoute ? (
            <WazeNavigationPanel
              navigating={navigating}
              currentStepIndex={activeStepIndex}
              onStartNavigation={startRealNavigation}
              onStopNavigation={stopRealNavigation}
              onNextStep={nextRealStep}
              onPrevStep={prevRealStep}
              onChooseDestination={() => router.push("/explore")}
              onCorrectPosition={() => setLost(true)}
              onHelp={() => setHelp(true)}
            />
          ) : nav.simulationStatus === "arrived" && !nav.hasArrived ? (
            <View testID="arrival-notice" style={styles.mobileBottom} accessibilityRole="alert">
              <Text accessibilityRole="header" style={styles.mobileBottomTitle}>
                Você chegou a <Text testID="origin-label">{nav.destinationName}</Text>
              </Text>
              <Text testID="location-update" style={styles.mobileBottomMeta}>
                Confirme a chegada para salvar este local e usá-lo como ponto de partida.
              </Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cheguei ao destino" style={styles.mobilePrimary} onPress={() => void nav.completeNavigation()}>
                <Text style={styles.mobilePrimaryText}>Cheguei ao destino</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Novo destino sem confirmar" style={[styles.mobilePrimary, { backgroundColor: colors.surface }]} onPress={() => { nav.clearRoute(); router.push("/explore"); }}>
                <Text style={[styles.mobilePrimaryText, { color: colors.primaryDark }]}>Novo destino</Text>
              </TouchableOpacity>
            </View>
          ) : nav.hasArrived ? (
            <View testID="arrival-notice" style={styles.mobileBottom} accessibilityRole="alert">
              <Text accessibilityRole="header" style={styles.mobileBottomTitle}>
                Você chegou a <Text testID="origin-label">{nav.originNode?.nome || nav.destinationName}</Text>
              </Text>
              <Text testID="location-update" style={styles.mobileBottomMeta}>
                {nav.floor?.nome} · Posição atualizada. A próxima rota começa daqui.
              </Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Iniciar outra navegação" style={styles.mobilePrimary} onPress={() => { nav.clearRoute(); router.push("/explore"); }}>
                <Text style={styles.mobilePrimaryText}>Escolher outro destino</Text>
              </TouchableOpacity>
            </View>
          ) : nav.destinationNodeId && !nav.originNode ? (
            /* Fluxo: Destino escolhido no Explorar, mas aguardando confirmação de origem */
            <View style={styles.mobileBottomPending}>
              <View style={styles.mobileBottomRow}>
                <View style={styles.pendingDestBadge}>
                  <WayfindingIcon name="arrive" color={colors.primaryDark} size={22} strokeWidth={2.4} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={styles.pendingDestLabel}>Destino pretendido:</Text>
                  <Text testID="destination-label" style={styles.mobileBottomTitle} numberOfLines={1}>
                    {nav.destinationName}
                  </Text>
                  <Text style={styles.mobileBottomMeta} numberOfLines={1}>
                    Defina de onde você vai sair para traçar a rota
                  </Text>
                </View>
              </View>
              <View style={styles.pendingActionsRow}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Definir onde estou agora"
                  style={[styles.mobilePrimary, { flex: 1 }]}
                  onPress={() => setManual(true)}
                >
                  <Text style={styles.mobilePrimaryText}>Definir onde estou</Text>
                  <Text style={styles.mobilePrimaryText}>→</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar destino"
                  style={styles.cancelDestButton}
                  onPress={() => nav.clearRoute()}
                >
                  <Text style={styles.cancelDestText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : nav.originNode ? (
            /* Fluxo: Origem Confirmada com Sucesso ("Você está em...") */
            <View style={styles.mobileBottomLocated}>
              <View style={styles.mobileBottomRow}>
                <View style={styles.originLocatedIconBox}>
                  <WayfindingIcon name="check" color={colors.success} size={18} strokeWidth={3} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={styles.originLocatedLabel}>Sua localização atual:</Text>
                  <Text testID="origin-label" style={styles.mobileBottomTitle} numberOfLines={1}>
                    {nav.originNode.nome}
                  </Text>
                  <Text testID="location-update" style={styles.mobileBottomMeta} numberOfLines={1}>
                    {nav.floor?.nome || "Shopping"} · Posição confirmada
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Alterar minha posição"
                  style={styles.mobilePin}
                  onPress={() => setManual(true)}
                >
                  <WayfindingIcon name="pin" color={colors.primaryDark} size={20} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Explorar lojas e traçar rota"
                style={styles.mobilePrimary}
                onPress={() => router.push("/explore")}
              >
                <Text style={styles.mobilePrimaryText}>Para onde você quer ir?</Text>
                <Text style={styles.mobilePrimaryText}>→</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Fluxo Inicial: Sem origem nem destino */
            <View style={styles.mobileBottom}>
              <View style={styles.mobileBottomRow}>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text testID="origin-label" style={styles.mobileBottomTitle} numberOfLines={1}>
                    Onde você está?
                  </Text>
                  <Text testID="location-update" style={styles.mobileBottomMeta} numberOfLines={1}>
                    {nav.floor?.nome || "Shopping"} · Defina a posição para traçar rotas
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Definir minha posição"
                  style={styles.mobilePin}
                  onPress={() => setManual(true)}
                >
                  <WayfindingIcon name="pin" color={colors.primaryDark} size={20} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Explorar lojas e serviços"
                style={styles.mobilePrimary}
                onPress={() => router.push("/explore")}
              >
                <Text style={styles.mobilePrimaryText}>Explorar destinos</Text>
                <Text style={styles.mobilePrimaryText}>→</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : split ? (
        <View style={styles.split}>
          <ScrollView ref={scroll} style={styles.splitSide} contentContainerStyle={styles.splitSideContent} keyboardShouldPersistTaps="handled">
            {sideContent}
          </ScrollView>
          <ScrollView style={styles.splitMap} contentContainerStyle={styles.splitMapContent}>
            {mapBlock}
          </ScrollView>
        </View>
      ) : (
        <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {sideContent}
          {mapBlock}
        </ScrollView>
      )}

      <MapHelp visible={help} onClose={() => setHelp(false)} />

      {/* Detalhes de nó de referência com opção explícita de "Estou aqui" */}
      <AccessibleSheet visible={!!reference} title={reference?.nome || "Ponto de referência"} onClose={() => setReference(null)}>
        <Text style={styles.small}>
          {reference && TIPO_NO_LABEL[reference.tipo]} · {nav.floors.find((f) => f.id === reference?.piso_id)?.nome}
        </Text>
        <View style={{ gap: 10, marginTop: 14 }}>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.button}
            onPress={() => {
              if (reference) {
                void chooseOrigin(reference);
                setReference(null);
              }
            }}
          >
            <Text style={styles.buttonText}>Estou aqui (Confirmar onde estou)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: colors.accent }]}
            onPress={() => {
              if (reference) {
                void nav.setDestinationNode(reference);
                setReference(null);
                if (!nav.originNode) setManual(true);
              }
            }}
          >
            <Text style={[styles.buttonText, { color: colors.primaryDark }]}>Traçar rota até este ponto</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={styles.chip} onPress={() => setReference(null)}>
            <Text style={styles.controlText}>Fechar detalhes</Text>
          </TouchableOpacity>
        </View>
      </AccessibleSheet>

      <PoiDetails poi={poi} onClose={() => setPoi(null)} onNavigate={(p) => void navigateTo(p)} />
      <OrientationPicker visible={manual || lost} lost={lost} onClose={() => { setManual(false); setLost(false); }} onLocate={locate} />
      <SavedPlacesSheet visible={savedOpen} onClose={() => setSavedOpen(false)} />
    </View>
  );
}

const SPLIT_SIDE = 420;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  split: { flex: 1, flexDirection: "row" },
  splitSide: { width: SPLIT_SIDE, flexGrow: 0, flexShrink: 0, backgroundColor: colors.surface, borderRightWidth: 1, borderRightColor: colors.borderLight },
  splitSideContent: { padding: 24, gap: 14, paddingBottom: 40 },
  splitMap: { flex: 1 },
  splitMapContent: { padding: 24, gap: 12 },
  mobileJourney: { flex: 1, flexDirection: "column", backgroundColor: "#e6eeec" },
  mobileTop: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 100 },
  mobileSearchRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 12, paddingTop: 10 },
  mobileHelp: { width: 52, height: 52, borderRadius: 14, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.borderLight, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  mobileError: { position: "absolute", bottom: 14, left: 12, right: 12, zIndex: 6, backgroundColor: "#fff", padding: 10, borderRadius: 12 },
  mobileBottom: { backgroundColor: "#fff", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10, borderTopWidth: 1, borderTopColor: "#dfe5e9" },
  mobileBottomLocated: { backgroundColor: colors.surface, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10, borderTopWidth: 2, borderTopColor: colors.success },
  mobileBottomPending: { backgroundColor: colors.sunSoft, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10, borderTopWidth: 2, borderTopColor: colors.accent },
  mobileBottomRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  mobileBottomTitle: { color: colors.text, fontSize: 17, lineHeight: 22, fontWeight: "800" },
  mobileBottomMeta: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  originLocatedIconBox: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center" },
  originLocatedLabel: { fontSize: 11, fontWeight: "800", color: colors.success, textTransform: "uppercase", letterSpacing: 0.5 },
  pendingDestBadge: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  pendingDestLabel: { fontSize: 11, fontWeight: "800", color: colors.primaryDark, textTransform: "uppercase", letterSpacing: 0.5 },
  pendingActionsRow: { flexDirection: "row", gap: 8 },
  cancelDestButton: { minHeight: 48, borderRadius: 15, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  cancelDestText: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
  mobilePin: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft },
  mobilePrimary: { minHeight: 48, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, backgroundColor: colors.primary },
  mobilePrimaryText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  mobileMap: { flex: 1, minHeight: 200, overflow: "hidden" },
  topLine: { flexDirection: "row", alignItems: "flex-start", gap: 8, zIndex: 100 },
  iconButton: { minWidth: 44, minHeight: 48, alignItems: "center", justifyContent: "center" },
  content: { padding: 16, gap: 12, paddingBottom: 24, width: "100%", maxWidth: 1120, alignSelf: "center" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  position: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  desktopPendingCard: { backgroundColor: colors.sunSoft, borderWidth: 1.5, borderColor: colors.accent, borderRadius: 14, padding: 16, gap: 10, marginVertical: 6 },
  pendingIconBox: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  pendingCardLabel: { fontSize: 12, fontWeight: "800", color: colors.primaryDark, textTransform: "uppercase" },
  eyebrow: { fontSize: 10, letterSpacing: 1.2, fontWeight: "600", color: colors.textMuted },
  controlText: { color: colors.text, fontSize: 14, fontWeight: "500" },
  accessibility: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 6, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 8 },
  accessibilityToggle: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 10 },
  switchTrack: { width: 38, height: 24, borderRadius: 12, padding: 3, backgroundColor: "#68776e" },
  switchOn: { backgroundColor: colors.primary },
  switchThumb: { width: 18, height: 18, borderRadius: 9, backgroundColor: "white" },
  helpButton: { minHeight: 44, justifyContent: "center" },
  help: { backgroundColor: colors.primarySoft, padding: 16, gap: 8, borderRadius: 6 },
  routeHeading: { flexDirection: "row", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" },
  instructionsToggle: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 44, borderTopWidth: 1, borderTopColor: colors.border },
  step: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  stepNumber: { minWidth: 28, height: 28, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", borderRadius: 4 },
  stepNumberText: { fontSize: 12, fontWeight: "600", color: colors.primary },
  stepText: { flex: 1, color: colors.text, fontSize: 14, lineHeight: 22 },
  location: { fontSize: 16, fontWeight: "700", color: colors.text },
  small: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
  button: { backgroundColor: colors.primary, padding: 14, borderRadius: 10, minHeight: 48, justifyContent: "center", alignItems: "center" },
  buttonText: { color: "white", fontWeight: "700", fontSize: 15, textAlign: "center" },
  chip: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderLight, borderRadius: 12, paddingHorizontal: 14, minHeight: 44, justifyContent: "center" },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: 8, padding: 18, gap: 12, borderWidth: 1, borderColor: colors.border },
  distance: { fontSize: 24, fontWeight: "700", color: colors.primary },
  error: { backgroundColor: colors.dangerSoft, padding: 12, borderRadius: 8, gap: 8 },
  errorText: { color: colors.danger, fontSize: 14 },
  link: { color: colors.primary, fontWeight: "700", paddingVertical: 6 },
  arrival: { backgroundColor: colors.successSoft, borderLeftWidth: 4, borderLeftColor: colors.success, borderRadius: 6, padding: 18, gap: 10 },
  arrivalActions: { gap: 8, alignItems: "flex-start" },
  backdrop: { flex: 1, backgroundColor: "#0008", justifyContent: "flex-end", alignItems: "center" },
  modal: { backgroundColor: colors.surface, width: "100%", maxWidth: 640, maxHeight: "80%", padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 12 },
  picker: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border, color: colors.text },
});
