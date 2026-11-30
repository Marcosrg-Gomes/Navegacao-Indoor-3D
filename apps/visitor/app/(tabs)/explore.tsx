import React, { useCallback, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  ScrollView,
  Platform,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Text } from "@/components/AppText";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { getPoi } from "@/services/api";
import { useNavigation } from "@/context/NavigationContext";
import { useVisitorPreferences } from "@/context/VisitorPreferences";
import { getStatusOperacional, TIPO_NO_LABEL } from "@/types";
import { useDirectory, normalize, type Place } from "@/hooks/useDirectory";
import { PoiDetails } from "@/components/PoiDetails";
import { WayfindingIcon } from "@/components/WayfindingIcon";
import { colors } from "@/constants/colors";
import { AccessibleSheet } from "@/components/AccessibleSheet";
import { PlaceIdentity } from "@/components/PlaceIdentity";
import { directoryStyles as d, ink, paper, placeIdentity } from "@/components/directoryDesign";
import { SavedPlacesSheet } from "@/components/SavedPlacesSheet";
import { DsButton, DsError, DsLabel, DsLoading, DsSearch, DsChip } from "@/components/DesignSystem";

const shortcuts = [
  ["all", "Todos"],
  ["shops", "Lojas"],
  ["food", "Alimentação"],
  ["wc", "Banheiros"],
  ["lift", "Elevadores"],
  ["exit", "Saídas e entradas"],
  ["favorites", "Favoritos"],
  ["recent", "Recentes"],
] as const;
type Shortcut = typeof shortcuts[number][0];

const sorting = [
  ["floor", "Meu piso primeiro"],
  ["name", "Nome A–Z"],
  ["distance", "Mais próximos"],
  ["category", "Categoria"],
] as const;
type Sort = typeof sorting[number][0];

export default function ExploreScreen() {
  const nav = useNavigation();
  const { shopping, floors, originNode } = nav;
  const saved = useVisitorPreferences();
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [status, setStatus] = useState("all");
  const focused = useIsFocused();
  const directory = useDirectory(focused, accessibleOnly);
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; status?: string; shortcut?: Shortcut }>();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 1000 && fontScale < 1.4;
  const [selected, setSelected] = useState<Place | null>(null);
  const [letter, setLetter] = useState("");
  const [grouped, setGrouped] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [detail, setDetail] = useState<Place | null>(null);
  const [query, setQuery] = useState("");
  const [shortcut, setShortcut] = useState<Shortcut>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [category, setCategory] = useState<string | undefined>();
  const [floorId, setFloorId] = useState<number | undefined>();
  const [filters, setFilters] = useState(false);
  const [navigatingKey, setNavigatingKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [needOriginPlace, setNeedOriginPlace] = useState<Place | null>(null);

  const favorites = saved.data.favorites[shopping?.codigo || ""] || [];
  const recent = saved.data.recent[shopping?.codigo || ""] || [];
  const currentFloorId = originNode?.piso_id ?? nav.floor?.id;

  function clearFilters() {
    setLetter("");
    setCategory(undefined);
    setFloorId(undefined);
    setQuery("");
    setShortcut("all");
    setStatus("all");
    setAccessibleOnly(false);
    setSort("name");
  }

  useEffect(() => {
    if (!originNode) setAccessibleOnly(false);
  }, [originNode]);

  useEffect(() => {
    clearFilters();
    setDetail(null);
    setSort("name");
  }, [shopping?.id]);

  useEffect(() => {
    if (params.category && shopping) {
      setCategory(params.category);
      setStatus(params.status === "aberto" ? "aberto" : "all");
      setQuery("");
      setLetter("");
      setShortcut("all");
    }
  }, [params.category, params.status, shopping?.id]);

  useEffect(() => {
    if (params.shortcut && shortcuts.some(([value]) => value === params.shortcut)) {
      setShortcut(params.shortcut);
      setQuery("");
      setLetter("");
    }
  }, [params.shortcut, shopping?.id]);

  const term = normalize(query.trim());
  const filtered = directory.places
    .filter((place) => {
      if (letter && !normalize(place.name).startsWith(letter.toLowerCase())) return false;
      if (status !== "all" && (!place.poi || getStatusOperacional(place.poi) !== status)) return false;
      if (accessibleOnly && (!directory.distances || directory.distances[place.node.id] === undefined)) return false;
      if (category !== undefined && place.category !== category) return false;
      if (floorId !== undefined && place.node.piso_id !== floorId) return false;
      if (term && !normalize(place.name + " " + place.category + " " + TIPO_NO_LABEL[place.node.tipo]).includes(term))
        return false;
      switch (shortcut) {
        case "shops":
          return place.node.tipo === "loja";
        case "food":
          return /alimenta|gastronom|restaurante|cafe/.test(normalize(place.category));
        case "wc":
          return place.node.tipo === "banheiro";
        case "lift":
          return place.node.tipo === "elevador";
        case "exit":
          return ["saida", "entrada"].includes(place.node.tipo);
        case "favorites":
          return favorites.includes(place.key);
        case "recent":
          return recent.includes(place.key);
        default:
          return true;
      }
    })
    .sort((a, b) => {
      if (shortcut === "recent") return recent.indexOf(a.key) - recent.indexOf(b.key);
      if (sort === "floor") {
        const floorOrder = Number(b.node.piso_id === currentFloorId) - Number(a.node.piso_id === currentFloorId);
        if (floorOrder) return floorOrder;
      }
      if (sort === "distance" && directory.distances) {
        const distanceOrder = (directory.distances[a.node.id] ?? Infinity) - (directory.distances[b.node.id] ?? Infinity);
        if (distanceOrder) return distanceOrder;
      }
      if (sort === "category") {
        const categoryOrder = a.category.localeCompare(b.category, "pt-BR");
        if (categoryOrder) return categoryOrder;
      }
      return a.name.localeCompare(b.name, "pt-BR");
    });

  const navigateTo = useCallback(
    async (place: Place, confirmed = false) => {
      setActionError(null);
      setNavigatingKey(place.key);
      try {
        if (place.poi) {
          const current = await getPoi(place.poi.id);
          if (getStatusOperacional(current) !== "aberto" && !confirmed) {
            setDetail({ ...place, poi: current });
            return;
          }
          setDetail(null);
          await nav.setDestinationLoja(current);
        } else {
          setDetail(null);
          await nav.setDestinationNode(place.node);
        }
        router.replace(originNode ? "/(tabs)/" : "/(tabs)/?manualOrigin=1");
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Não foi possível consultar este local.");
      } finally {
        setNavigatingKey(null);
      }
    },
    [nav.setDestinationLoja, nav.setDestinationNode, router, originNode]
  );

  function handleGoPress(item: Place) {
    if (item.node.id === originNode?.id) {
      router.push("/?locate=1");
      return;
    }
    if (!originNode) {
      setNeedOriginPlace(item);
      return;
    }
    void navigateTo(item);
  }

  function filterButton(label: string, selected: boolean, action: () => void, disabled = false) {
    return (
      <DsChip key={label} selected={selected} disabled={disabled} onPress={action}>
        {label}
      </DsChip>
    );
  }

  const activeFilters = [
    ...(shortcut !== "all" ? [{ key: "type", label: shortcuts.find(([value]) => value === shortcut)![1], remove: () => setShortcut("all") }] : []),
    ...(category ? [{ key: "category", label: category, remove: () => setCategory(undefined) }] : []),
    ...(floorId !== undefined ? [{ key: "floor", label: floors.find((floor) => floor.id === floorId)?.nome || "Piso", remove: () => setFloorId(undefined) }] : []),
    ...(status !== "all" ? [{ key: "status", label: status === "aberto" ? "Abertos" : status === "fechado" ? "Fechados" : "Em manutenção", remove: () => setStatus("all") }] : []),
    ...(accessibleOnly ? [{ key: "access", label: "Com rota sem escadas", remove: () => setAccessibleOnly(false) }] : []),
  ];

  const waiting = directory.loading || (accessibleOnly && directory.distanceLoading);
  const resultAnnouncement = waiting
    ? "Consultando locais"
    : `${filtered.length} locais encontrados. ${activeFilters.map((filter) => filter.label).join(", ")}`;

  useEffect(() => {
    if (Platform.OS === "web" || !focused || filters || waiting) return;
    const timer = setTimeout(() => AccessibilityInfo.announceForAccessibility(resultAnnouncement), 500);
    return () => clearTimeout(timer);
  }, [focused, filters, waiting, resultAnnouncement]);

  const connectedNodes = detail
    ? directory.graphs.find((graph) => graph.piso_id === detail.node.piso_id)?.conexoes_entre_pisos?.[detail.node.id] || []
    : [];
  const connectedFloors = [
    ...new Set(
      directory.places
        .filter((place) => connectedNodes.includes(place.node.id))
        .map((place) => floors.find((floor) => floor.id === place.node.piso_id)?.nome)
        .filter(Boolean)
    ),
  ];

  const selectedPlace = filtered.find((place) => place.key === selected?.key) || (filtered.length === 1 ? filtered[0] : null);
  const letters = [...new Set(directory.places.map((place) => normalize(place.name)[0]?.toUpperCase()))].filter(Boolean).sort();
  const groups = grouped
    ? directory.categories
        .map((label) => ({ label, places: filtered.filter((place) => place.category === label) }))
        .filter((group) => group.places.length)
    : [{ label: "Destinos", places: filtered }];

  const directoryHeader = (
    <View style={[styles.directoryHeader, wide && styles.directoryHeaderWide]}>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text accessibilityRole="header" style={d.title}>
          Encontre seu lugar.
        </Text>
        <Text style={styles.headerSub}>
          Lojas, alimentação e serviços{shopping?.nome ? ` do ${shopping.nome}` : ""}
        </Text>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Meus lugares ↗"
        style={styles.savedHeader}
        onPress={() => setSavedOpen(true)}
      >
        <WayfindingIcon name="star" color={colors.primary} size={18} strokeWidth={2} />
        <Text style={styles.savedHeaderText}>Meus lugares</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: paper }} role="main" accessibilityLabel="Explorar lojas e serviços">
      {wide && directoryHeader}
      <View style={{ flex: 1, flexDirection: "row" }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            width: "100%",
            maxWidth: 860,
            alignSelf: "center",
            paddingHorizontal: 16,
            paddingBottom: 40,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {!wide && directoryHeader}

          {/* Banner de Posição / "Onde você está?" */}
          {!originNode ? (
            <View style={styles.welcomeBanner}>
              <View style={styles.welcomeTopRow}>
                <View style={styles.welcomeIconBox}>
                  <WayfindingIcon name="pin" color={colors.primaryDark} size={22} strokeWidth={2.4} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.welcomeTitle}>Onde você está no shopping?</Text>
                  <Text style={styles.welcomeSub}>
                    Defina seu ponto de partida para ver distâncias e traçar rotas.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Definir meu ponto de partida no shopping"
                style={styles.welcomeButton}
                onPress={() => router.push("/?manualOrigin=1")}
              >
                <Text style={styles.welcomeButtonText}>Definir minha localização agora</Text>
                <WayfindingIcon name="arrow" color={colors.primaryDark} size={16} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Você está em ${originNode.nome}. Toque para alterar.`}
              style={styles.locatedBanner}
              onPress={() => router.push("/?locate=1")}
            >
              <View style={styles.locatedIconBox}>
                <WayfindingIcon name="check" color={colors.success} size={18} strokeWidth={2.6} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.locatedTitle}>
                  Você está em: <Text style={{ fontWeight: "800" }}>{originNode.nome}</Text>
                </Text>
                <Text style={styles.locatedSub}>
                  {floors.find((floor) => floor.id === originNode.piso_id)?.nome || "Piso"} · Toque para alterar ou ver no mapa
                </Text>
              </View>
              <View style={styles.locatedBadge}>
                <Text style={styles.locatedBadgeText}>Alterar</Text>
              </View>
            </TouchableOpacity>
          )}

          <DsSearch
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              setLetter("");
            }}
            onClear={() => {
              setQuery("");
              setLetter("");
            }}
            placeholder="Buscar por nome ou serviço"
            error={!!actionError}
            accessibilityLabel="Buscar no Explorar"
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shortcutStrip}
            accessibilityLabel="Tipos de lugares"
          >
            {shortcuts
              .filter(([value]) => ["all", "shops", "food", "wc", "lift"].includes(value))
              .map(([value, label]) => (
                <DsChip
                  key={value}
                  selected={shortcut === value}
                  onPress={() => {
                    setShortcut(value);
                    setLetter("");
                  }}
                >
                  {label}
                </DsChip>
              ))}
          </ScrollView>

          <View style={styles.actionBar}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Filtrar e ordenar"
              accessibilityState={{ expanded: filters }}
              onPress={() => setFilters(true)}
              onFocus={(e: any) => {
                (window as any).__lastFocusedElement = e.currentTarget;
              }}
              {...{ id: "filtro-ordenar-btn" }}
              style={styles.actionButton}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <WayfindingIcon name="filter" color={colors.primary} size={18} strokeWidth={2.2} />
              <Text style={styles.actionText}>Filtros{activeFilters.length ? ` (${activeFilters.length})` : ""}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.resultRow}>
            <Text accessibilityLiveRegion="polite" style={d.muted}>
              {waiting
                ? "Consultando locais…"
                : filtered.length +
                  (filtered.length === 1 ? " local" : " locais") +
                  (activeFilters.length ? ` · ${activeFilters.map((filter) => filter.label).join(", ")}` : "")}
            </Text>
            <TouchableOpacity accessibilityRole="button" style={d.link} onPress={() => setGrouped(!grouped)}>
              <Text style={d.linkText}>{grouped ? "Ordem A–Z" : "Por categoria"}</Text>
            </TouchableOpacity>
          </View>

          {!query && ["all", "shops"].includes(shortcut) && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.alphabetStrip}
              accessibilityLabel="Índice alfabético"
            >
              {["", ...letters].map((value) => (
                <DsChip
                  key={value}
                  selected={letter === value}
                  onPress={() => {
                    setLetter(value);
                    setQuery("");
                  }}
                >
                  {value || "A–Z"}
                </DsChip>
              ))}
            </ScrollView>
          )}

          {!!activeFilters.length && (
            <View style={styles.quickFilters}>
              {activeFilters.map((item) => (
                <TouchableOpacity
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={"Remover filtro " + item.label}
                  style={d.link}
                  onPress={item.remove}
                >
                  <Text style={d.linkText}>{item.label} ×</Text>
                </TouchableOpacity>
              ))}
              {activeFilters.length > 1 && (
                <TouchableOpacity accessibilityRole="button" style={d.link} onPress={clearFilters}>
                  <Text style={d.linkText}>Limpar filtros</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {(directory.error || actionError || directory.distanceError) && (
            <DsError
              message={(actionError || directory.error || directory.distanceError) || ""}
              onRetry={() => {
                setActionError(null);
                directory.reload();
              }}
            />
          )}

          {waiting && <DsLoading message="Consultando locais…" />}

          {!waiting && !filtered.length && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>Nenhum local nesta seleção.</Text>
              <Text style={styles.emptyText}>Remova um critério ou experimente outro nome.</Text>
              <DsButton variant="outline" onPress={clearFilters} style={styles.emptyButton}>
                Limpar filtros
              </DsButton>
            </View>
          )}

          {/* Lista de Destinos com Cards Separados por Border Bottom Sutil */}
          {groups.map((group) => (
            <View key={group.label}>
              {grouped && (
                <Text accessibilityRole="header" aria-level={2} style={[d.section, { marginVertical: 16 }]}>
                  {group.label}
                </Text>
              )}
              {group.places.map((item) => {
                const here = item.node.id === originNode?.id;
                const identity = placeIdentity(item);
                const distance = directory.distances?.[item.node.id];
                const favorite = favorites.includes(item.key);
                const isLoadingItem = navigatingKey === item.key;
                const statusLabel = item.poi
                  ? item.poi.horario_resumo ||
                    (getStatusOperacional(item.poi) === "aberto"
                      ? "Aberto"
                      : getStatusOperacional(item.poi) === "fechado"
                      ? "Fechado"
                      : "Em manutenção")
                  : null;

                return (
                  <View
                    key={item.key}
                    testID={item.poi ? "explore-poi-" + item.poi.id : "explore-node-" + item.node.id}
                    style={[
                      styles.storeCard,
                      selectedPlace?.key === item.key && styles.storeCardSelected,
                    ]}
                    {...(Platform.OS === "web" ? { onMouseEnter: () => setSelected(item) } : {})}
                  >
                    {/* Bloco de Informações da Loja */}
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={item.name + ", ver detalhes"}
                      onFocus={() => setSelected(item)}
                      onPress={() => {
                        setSelected(item);
                        setDetail(item);
                      }}
                      style={styles.storeMainTouchable}
                    >
                      <PlaceIdentity
                        name={item.name}
                        code={identity.sign}
                        logo={item.poi?.logo_url}
                        type={item.node.tipo}
                        size={52}
                      />
                      <View style={styles.storeInfo}>
                        {/* 1. Nome da loja: elemento mais proeminente */}
                        <Text style={styles.storeName} numberOfLines={1}>
                          {item.name}
                        </Text>

                        {/* 2. Categoria e piso: secundários numa linha só */}
                        <Text style={styles.storeMeta} numberOfLines={1}>
                          {identity.label} · {floors.find((floor) => floor.id === item.node.piso_id)?.nome || "Piso"}
                        </Text>

                        {/* 3. Status operacional discreto */}
                        {here ? (
                          <Text style={styles.storeHere}>Você está aqui</Text>
                        ) : statusLabel ? (
                          <Text
                            style={[
                              styles.storeStatus,
                              statusLabel === "Aberto" && styles.storeStatusOpen,
                            ]}
                            numberOfLines={1}
                          >
                            {statusLabel}
                          </Text>
                        ) : null}
                      </View>
                    </TouchableOpacity>

                    {/* Bloco à Direita: Distância + Botão "Ir" + Favorito */}
                    <View style={styles.storeRightBlock}>
                      {/* Distância só aparece quando origem definida */}
                      {originNode && distance !== undefined && !here && (
                        <Text style={styles.storeDistance} numberOfLines={1}>
                          ≈ {Math.round(distance)} m
                        </Text>
                      )}

                      <View style={styles.actionsRow}>
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={(here ? "Ver " : "Ir para ") + item.name}
                          style={[styles.goButton, here && styles.goButtonHere]}
                          disabled={navigatingKey !== null}
                          onPress={() => handleGoPress(item)}
                        >
                          {isLoadingItem ? (
                            <ActivityIndicator size="small" color={colors.primaryDark} />
                          ) : (
                            <>
                              <Text style={styles.goButtonText}>{here ? "Ver" : "Ir"}</Text>
                              <WayfindingIcon
                                name={here ? "locate" : "arrow"}
                                color={colors.primaryDark}
                                size={16}
                                strokeWidth={2.4}
                              />
                            </>
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={
                            favorite
                              ? "Remover " + item.name + " dos favoritos"
                              : "Salvar " + item.name + " nos favoritos"
                          }
                          accessibilityState={{ selected: favorite, disabled: !saved.ready }}
                          disabled={!saved.ready}
                          onPress={() => shopping && saved.toggleFavorite(shopping.codigo, item.key)}
                          style={styles.saveIconButton}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <WayfindingIcon
                            name="star"
                            color={favorite ? colors.accentDark : colors.textMuted}
                            size={18}
                            strokeWidth={favorite ? 2.5 : 1.8}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}

          {/* Botão Voltar para a Entrada */}
          {originNode && (
            <View style={styles.entryReturnContainer}>
              <DsButton
                variant="outline"
                minHeight={48}
                onPress={() => void nav.returnToEntry().then(() => router.replace("/(tabs)/"))}
                style={styles.entryReturnButton}
              >
                Voltar para a entrada do shopping
              </DsButton>
            </View>
          )}
        </ScrollView>
      </View>

      {/* Modal/Prompt de Definição de Origem ao Tocar em "Ir" sem Origem */}
      <AccessibleSheet
        visible={!!needOriginPlace}
        title="Defina onde você está primeiro"
        onClose={() => setNeedOriginPlace(null)}
        footer={
          <View style={styles.modalFooter}>
            <DsButton
              variant="primary"
              minHeight={52}
              onPress={async () => {
                const place = needOriginPlace;
                if (!place) return;
                try {
                  if (place.poi) {
                    await nav.setDestinationLoja(place.poi);
                  } else {
                    await nav.setDestinationNode(place.node);
                  }
                  setNeedOriginPlace(null);
                  router.replace("/(tabs)/?manualOrigin=1");
                } catch (err) {
                  setActionError(err instanceof Error ? err.message : "Erro ao selecionar destino.");
                }
              }}
            >
              Definir meu ponto de partida
            </DsButton>
            <DsButton
              variant="outline"
              minHeight={48}
              onPress={async () => {
                const place = needOriginPlace;
                if (!place) return;
                try {
                  if (place.poi) {
                    await nav.setDestinationLoja(place.poi);
                  } else {
                    await nav.setDestinationNode(place.node);
                  }
                  setNeedOriginPlace(null);
                  router.push("/scan");
                } catch (err) {
                  setActionError(err instanceof Error ? err.message : "Erro ao selecionar destino.");
                }
              }}
            >
              Ler placa QR Code mais próxima
            </DsButton>
          </View>
        }
      >
        <View style={styles.modalContent}>
          {needOriginPlace && (
            <View style={styles.modalDestCard}>
              <View style={styles.modalDestIconBox}>
                <WayfindingIcon name="arrive" color={colors.primaryDark} size={22} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.modalDestLabel}>Destino pretendido:</Text>
                <Text style={styles.modalDestName}>{needOriginPlace.name}</Text>
                <Text style={styles.modalDestFloor}>
                  {floors.find((f) => f.id === needOriginPlace.node.piso_id)?.nome || "Piso"}
                </Text>
              </View>
            </View>
          )}
          <Text style={styles.modalText}>
            Para traçar o caminho passo a passo até este local, precisamos saber onde você está no shopping.
          </Text>
          <Text style={d.muted}>
            Você poderá escolher uma loja ou entrada próxima ou escanear um QR Code na parede.
          </Text>
        </View>
      </AccessibleSheet>

      {/* Detalhes de POI e Local */}
      <PoiDetails
        poi={detail?.poi ?? null}
        node={
          detail
            ? directory.graphs
                .flatMap((g) => g.nos)
                .find((n) => n.id === detail.node.id) ?? detail.node
            : null
        }
        onClose={() => setDetail(null)}
        onNavigate={() => {
          if (detail) {
            if (!originNode) {
              setNeedOriginPlace(detail);
              setDetail(null);
            } else {
              void navigateTo(detail, true);
            }
          }
        }}
      />

      <AccessibleSheet
        visible={!!detail && !detail.poi}
        title={detail?.name || "Detalhes do local"}
        onClose={() => setDetail(null)}
      >
        <Text style={styles.intro}>
          {detail?.category} · {floors.find((floor) => floor.id === detail?.node.piso_id)?.nome}
        </Text>
        {detail?.node.tipo === "elevador" && (
          <Text style={d.text}>
            Conexões cadastradas: {connectedFloors.join(", ") || "Nenhum outro piso disponível"}
          </Text>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.primary}
          onPress={() => {
            if (detail) {
              if (!originNode) {
                setNeedOriginPlace(detail);
                setDetail(null);
              } else {
                void navigateTo(detail);
              }
            }
          }}
        >
          <Text style={styles.primaryText}>Traçar rota até este ponto</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.secondary} onPress={() => setDetail(null)}>
          <Text style={styles.secondaryText}>Fechar detalhes</Text>
        </TouchableOpacity>
      </AccessibleSheet>

      <AccessibleSheet
        visible={filters}
        title="Filtros e ordenação"
        onClose={() => setFilters(false)}
        footer={
          <DsButton variant="primary" onPress={() => setFilters(false)} style={styles.primarySheet}>
            Mostrar resultados
          </DsButton>
        }
      >
        <DsLabel>O que você procura?</DsLabel>
        <View style={styles.quickFilters}>
          {shortcuts.map(([value, label]) => filterButton(label, shortcut === value, () => setShortcut(value)))}
        </View>
        <DsLabel>Em qual piso?</DsLabel>
        <View style={styles.quickFilters}>
          {filterButton("Todos os pisos", floorId === undefined, () => setFloorId(undefined))}
          {floors.map((floor) => filterButton(floor.nome, floorId === floor.id, () => setFloorId(floor.id)))}
        </View>
        <DsLabel>Algum tipo de loja?</DsLabel>
        <View style={styles.quickFilters}>
          {filterButton("Todas", category === undefined, () => setCategory(undefined))}
          {directory.categories.map((label) => filterButton(label, category === label, () => setCategory(label)))}
        </View>
        <DsLabel>Qual ordem ajuda você?</DsLabel>
        <View style={styles.quickFilters}>
          {sorting.map(([value, label]) => filterButton(label, sort === value, () => setSort(value), value === "distance" && !originNode))}
        </View>
        <DsLabel>Está funcionando?</DsLabel>
        <View style={styles.quickFilters}>
          {[
            ["all", "Todos os estados"],
            ["aberto", "Abertos"],
            ["fechado", "Fechados"],
            ["manutencao", "Em manutenção"],
          ].map(([value, label]) => filterButton(label, status === value, () => setStatus(value)))}
        </View>
        <DsLabel>Precisa evitar escadas?</DsLabel>
        <View style={styles.quickFilters}>
          {filterButton("Todos os percursos", !accessibleOnly, () => setAccessibleOnly(false))}
          {filterButton(
            "Com rota sem escadas",
            accessibleOnly,
            () => {
              setAccessibleOnly(true);
              nav.setAcessivel(true);
            },
            !originNode
          )}
        </View>
        <Text style={styles.intro}>
          Mostra destinos alcançáveis por trechos acessíveis e elevadores a partir de você. Também ativa a preferência de rota sem escadas no mapa.
        </Text>
        <Text style={styles.intro}>
          A acessibilidade do interior da loja não é avaliada por este filtro. Limpar o filtro não altera sua preferência de rota no mapa.
        </Text>
        {!originNode && (
          <Text style={styles.intro}>Defina sua localização para ordenar por distância e filtrar rotas sem escadas.</Text>
        )}
        <TouchableOpacity accessibilityRole="button" style={styles.secondary} onPress={clearFilters}>
          <Text style={styles.secondaryText}>Limpar filtros</Text>
        </TouchableOpacity>
      </AccessibleSheet>

      <SavedPlacesSheet visible={savedOpen} onClose={() => setSavedOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  directoryHeader: {
    paddingTop: 18,
    paddingBottom: 6,
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 12,
  },
  directoryHeaderWide: {
    width: "100%",
    maxWidth: 860,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 32,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  savedHeader: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  savedHeaderText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  headerSub: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 21,
  },

  // Banner Chamativo de Definição de Posição
  welcomeBanner: {
    backgroundColor: colors.sunSoft,
    borderWidth: 1.5,
    borderColor: colors.accent,
    borderRadius: 16,
    padding: 16,
    marginVertical: 12,
    gap: 12,
  },
  welcomeTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  welcomeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeTitle: {
    color: colors.primaryDark,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
  },
  welcomeSub: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
  },
  welcomeButton: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  welcomeButtonText: {
    color: colors.primaryDark,
    fontSize: 15,
    fontWeight: "800",
  },

  // Banner quando Localização Confirmada
  locatedBanner: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  locatedIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.successSoft,
  },
  locatedTitle: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
  },
  locatedSub: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  locatedBadge: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  locatedBadgeText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },

  shortcutStrip: {
    gap: 8,
    paddingVertical: 10,
    paddingRight: 20,
  },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
  },
  actionButton: {
    flexGrow: 1,
    minHeight: 46,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  actionText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "600",
  },
  resultRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 4,
  },
  alphabetStrip: {
    gap: 3,
    paddingVertical: 3,
    paddingRight: 20,
  },

  // Layout dos Cards: Separador sutil com border-bottom (sem caixa completa)
  storeCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 18,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: 12,
    backgroundColor: "transparent",
  },
  storeCardSelected: {
    backgroundColor: colors.sunSoft,
  },
  storeMainTouchable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minWidth: 0,
  },
  storeInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
    justifyContent: "center",
  },
  storeName: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
    color: colors.text,
  },
  storeMeta: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
  },
  storeStatus: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
  storeStatusOpen: {
    color: colors.success,
  },
  storeHere: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "800",
  },

  // Bloco da Direita: Distância e Ações
  storeRightBlock: {
    alignItems: "flex-end",
    gap: 4,
    flexShrink: 0,
  },
  storeDistance: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 17,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  goButton: {
    minWidth: 76,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: colors.sun,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  goButtonHere: {
    backgroundColor: colors.primarySoft,
  },
  goButtonText: {
    color: colors.primaryDark,
    fontSize: 15,
    fontWeight: "800",
  },
  saveIconButton: {
    width: 40,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },

  entryReturnContainer: {
    paddingVertical: 20,
    alignItems: "center",
  },
  entryReturnButton: {
    width: "100%",
    maxWidth: 400,
  },

  // Modal de Definição de Origem
  modalFooter: {
    width: "100%",
    gap: 10,
  },
  modalContent: {
    gap: 12,
    paddingVertical: 8,
  },
  modalDestCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.sunSoft,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 12,
    padding: 12,
  },
  modalDestIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  modalDestLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.primaryDark,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  modalDestName: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },
  modalDestFloor: {
    fontSize: 13,
    color: colors.textMuted,
  },
  modalText: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },

  intro: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    flexShrink: 1,
  },
  quickFilters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  primary: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: ink,
    borderRadius: 12,
    marginVertical: 4,
  },
  primaryText: {
    color: "white",
    fontWeight: "600",
    fontSize: 15,
  },
  secondary: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  secondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "600",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: "center",
    paddingHorizontal: 32,
    lineHeight: 20,
  },
  emptyButton: {
    alignSelf: "center",
    marginTop: 8,
  },
  primarySheet: {
    alignSelf: "center",
    marginTop: 8,
  },
});
