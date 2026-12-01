import React, { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { useRouter } from "expo-router";
import { useNavigation } from "@/context/NavigationContext";
import { useVisitorPreferences } from "@/context/VisitorPreferences";
import { useVisitPlan } from "@/context/VisitPlan";
import { useDirectory } from "@/hooks/useDirectory";
import { getStatusOperacional, STATUS_OPERACIONAL_LABEL } from "@/types";
import { colors } from "@/constants/colors";
import { AccessibleSheet } from "./AccessibleSheet";
import { PlaceIdentity } from "./PlaceIdentity";
import { WayfindingIcon } from "./WayfindingIcon";
import { DsButton, DsCard, DsEmptyState, DsToggle } from "@/components/DesignSystem";

export function SavedPlacesSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const nav = useNavigation();
  const preferences = useVisitorPreferences();
  const plan = useVisitPlan();
  const router = useRouter();
  const directory = useDirectory(visible);
  // Mapa pisoId → nome para resolver o piso de cada lugar
  const floorMap = Object.fromEntries(nav.floors.map((f) => [f.id, f.nome]));
  const [selection, setSelection] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const favorites = preferences.data.favorites[nav.shopping?.codigo || ""] || [];
  const places = directory.places.filter((place) => favorites.includes(place.key));

  useEffect(() => {
    if (!visible) setSelection([]);
  }, [visible]);

  async function start() {
    setBusy(true);
    try {
      await plan.start(
        selection.flatMap((key) => {
          const place = places.find((item) => item.key === key);
          return place ? [place.node] : [];
        })
      );
      onClose();
      router.replace(nav.originNode ? "/(tabs)/" : "/(tabs)/?manualOrigin=1");
    } finally {
      setBusy(false);
    }
  }

  const toggleSelectPlace = (key: string) => {
    setSelection((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key]
    );
  };

  return (
    <AccessibleSheet
      visible={visible}
      title="Meus lugares"
      onClose={onClose}
      footer={
        places.length > 0 ? (
          <DsButton
            variant="primary"
            disabled={!selection.length || busy}
            loading={busy}
            onPress={() => void start()}
            style={{ width: "100%" }}
          >
            {selection.length
              ? `Visitar ${selection.length} lugar${selection.length > 1 ? "es" : ""} nesta ordem`
              : "Selecione paradas para visitar em ordem"}
          </DsButton>
        ) : undefined
      }
    >
      {places.length === 0 ? (
        <DsEmptyState
          icon="★"
          title="Nenhum lugar salvo ainda"
          message="Toque na estrela dos locais no Explorar para fixá-los aqui e planejar seu roteiro."
          actionLabel="Explorar lojas e serviços"
          onAction={() => {
            onClose();
            router.push("/explore");
          }}
        />
      ) : (
        <View style={styles.container}>
          <Text style={styles.introText}>
            Seus lugares salvos para acesso rápido. Toque em um card para incluí-lo na ordem de visitação do seu passeio.
          </Text>

          {/* Toggle de proximidade */}
          <View style={styles.alertBox}>
            <DsToggle
              checked={preferences.data.nearbyAlerts}
              disabled={!preferences.ready}
              label="Avisar sobre favoritos a até 35 m"
              onPress={preferences.toggleNearbyAlerts}
            />
            <Text style={styles.alertSubtext}>
              O aviso aparece no mapa após confirmar uma posição. Não usa rastreamento em segundo plano.
            </Text>
          </View>

          {directory.error && (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {directory.error}
            </Text>
          )}

          {/* Lista de lugares salvos em cards */}
          <View style={styles.cardsList}>
            {places.map((place) => {
              const index = selection.indexOf(place.key);
              const isSelected = index >= 0;
              const status = place.poi ? getStatusOperacional(place.poi) : "aberto";
              const unavailable = status !== "aberto";
              const distance =
                directory.distances?.[place.node.id] !== undefined
                  ? `${Math.round(directory.distances[place.node.id])} m`
                  : null;

              return (
                <DsCard
                  key={place.key}
                  padding={12}
                  style={[
                    styles.placeCard,
                    isSelected && styles.placeCardSelected,
                    unavailable && { opacity: 0.75 },
                  ]}
                >
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`${place.name}, ${
                      isSelected ? `selecionado para parada ${index + 1}` : "não selecionado"
                    }`}
                    style={styles.cardContent}
                    onPress={() => toggleSelectPlace(place.key)}
                  >
                    <PlaceIdentity
                      name={place.name}
                      code={place.node.codigo}
                      type={place.node.tipo}
                      logo={place.poi?.logo_url}
                      size={48}
                    />

                    <View style={styles.cardDetails}>
                      <View style={styles.cardHeader}>
                        <Text style={styles.placeName} numberOfLines={1}>
                          {place.name}
                        </Text>
                      </View>

                      <View style={styles.metaRow}>
                        <Text style={styles.placeCategory} numberOfLines={1}>
                          {place.category || "Ponto de interesse"}
                          {floorMap[place.node.piso_id] ? ` · ${floorMap[place.node.piso_id]}` : ""}
                        </Text>
                      </View>

                      <View style={styles.statusRow}>
                        <View
                          style={[
                            styles.statusDot,
                            {
                              backgroundColor:
                                status === "aberto"
                                  ? colors.success
                                  : status === "manutencao"
                                  ? colors.warning
                                  : colors.danger,
                            },
                          ]}
                        />
                        <Text style={styles.statusText}>
                          {STATUS_OPERACIONAL_LABEL[status]}
                        </Text>
                        {distance ? (
                          <Text style={styles.distanceText}>· {distance}</Text>
                        ) : (
                          <Text style={styles.distanceMuted}>· Sem distância</Text>
                        )}
                      </View>
                    </View>

                    {/* Ordem de parada no roteiro */}
                    <View
                      style={[
                        styles.orderBadge,
                        isSelected ? styles.orderBadgeActive : styles.orderBadgeInactive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.orderBadgeText,
                          isSelected && styles.orderBadgeTextActive,
                        ]}
                      >
                        {isSelected ? String(index + 1) : "+"}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Botão de desfavoritar */}
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Remover ${place.name} dos favoritos`}
                    style={styles.favButton}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => {
                      if (nav.shopping) {
                        preferences.toggleFavorite(nav.shopping.codigo, place.key);
                      }
                    }}
                  >
                    <WayfindingIcon name="star" color={colors.accentDark} size={22} />
                  </TouchableOpacity>
                </DsCard>
              );
            })}
          </View>

          {/* Resumo da ordem planejada */}
          {selection.length > 0 && (
            <View style={styles.selectionSummary}>
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle}>ORDEM DO PASSEIO</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setSelection([])}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Text style={styles.clearSelectionText}>Limpar</Text>
                </TouchableOpacity>
              </View>
              {selection.map((key, i) => (
                <Text key={key} style={styles.summaryItem} numberOfLines={1}>
                  <Text style={styles.summaryIndex}>{i + 1}. </Text>
                  {places.find((p) => p.key === key)?.name}
                </Text>
              ))}
              <Text style={styles.summaryHint}>
                Toque em um local selecionado para removê-lo ou reorganizar a ordem.
              </Text>
            </View>
          )}
        </View>
      )}
    </AccessibleSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
    paddingVertical: 4,
  },
  introText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  alertBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  alertSubtext: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
  },
  cardsList: {
    gap: 10,
  },
  placeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 14,
  },
  placeCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  cardContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 6,
  },
  cardDetails: {
    flex: 1,
    gap: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  placeName: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  placeCategory: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: "500",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.text,
  },
  distanceText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  distanceMuted: {
    fontSize: 11,
    color: colors.textMuted,
  },
  orderBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  orderBadgeInactive: {
    backgroundColor: "#f3f4f6",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  orderBadgeActive: {
    backgroundColor: colors.primary,
  },
  orderBadgeText: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.textMuted,
  },
  orderBadgeTextActive: {
    color: "#ffffff",
  },
  favButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
  selectionSummary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 12,
    padding: 14,
    gap: 6,
    marginTop: 4,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  clearSelectionText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.danger,
  },
  summaryItem: {
    fontSize: 13,
    color: colors.text,
    fontWeight: "600",
  },
  summaryIndex: {
    color: colors.primary,
    fontWeight: "800",
  },
  summaryHint: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 4,
  },
});
