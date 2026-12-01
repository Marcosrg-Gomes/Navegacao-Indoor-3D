import React from "react";
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import {
  getStatusOperacional,
  STATUS_OPERACIONAL_LABEL,
  type StatusOperacional,
} from "@/types";
import { colors } from "@/constants/colors";
import { WayfindingIcon } from "./WayfindingIcon";
import { PlaceIdentity } from "./PlaceIdentity";
import type { PlaceSearchItem } from "@/hooks/usePlaceSearch";

type SearchResultListProps = {
  items: PlaceSearchItem[];
  query?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSelect: (item: PlaceSearchItem) => void;
  actionLabel?: string;
  /** Distâncias de percurso (nó → metros) para exibir junto de cada resultado. */
  distances?: Record<string, number> | null;
  emptyText?: string;
  /** Resultados inline (seletor de origem) em vez de lista suspensa. */
  scroll?: boolean;
  maxHeight?: number;
  accessibilityHint?: string;
};

/**
 * Apresentação única dos resultados de busca: identidade visual, nome,
 * categoria, piso, status operacional, distância e ação de confirmação.
 */
export function SearchResultList({
  items,
  query,
  loading = false,
  error,
  onRetry,
  onSelect,
  actionLabel = "Ir",
  distances,
  emptyText,
  scroll = false,
  maxHeight,
  accessibilityHint = "Seleciona este destino para calcular a rota",
}: SearchResultListProps) {
  if (error) {
    return (
      <View style={styles.feedback}>
        <Text style={styles.errorText}>{error}</Text>
        {onRetry && (
          <TouchableOpacity
            onPress={onRetry}
            style={styles.retryButton}
            accessibilityRole="button"
            accessibilityLabel="Tentar buscar novamente"
          >
            <Text style={styles.retryText}>Tentar novamente</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  if (loading && items.length === 0) {
    return (
      <View style={styles.loading} accessibilityLabel="Buscando destinos">
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (items.length === 0) {
    const trimmed = query?.trim();
    if (!trimmed) return null;
    return (
      <Text style={styles.emptyText}>
        {emptyText || `Nenhum destino encontrado para “${trimmed}”.`}
      </Text>
    );
  }

  const rows = items.map((item) => {
    const status: StatusOperacional = item.kind === "loja" ? getStatusOperacional(item.loja) : "aberto";
    const meta = [item.subtitle, item.floorName].filter(Boolean).join(" · ");
    const distance = distances?.[item.nodeId];
    const showDistance = distance !== undefined && Number.isFinite(distance) && distance > 0;
    return (
      <TouchableOpacity
        key={item.id}
        style={styles.resultItem}
        onPress={() => onSelect(item)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${meta}, ${STATUS_OPERACIONAL_LABEL[status]}${
          showDistance ? `, a ${Math.round(distance)} metros` : ""
        }`}
        accessibilityHint={accessibilityHint}
      >
        <View style={styles.resultItemContent}>
          <PlaceIdentity
            name={item.name}
            code={item.kind === "loja" ? item.loja.codigo : item.node.codigo}
            logo={item.kind === "loja" ? item.loja.logo_url : undefined}
            type={item.kind === "loja" ? "loja" : item.node.tipo}
            size={40}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={styles.resultRow}>
              <Text style={styles.resultName} numberOfLines={1}>
                {item.name}
              </Text>
              {status !== "aberto" && (
                <View
                  style={[
                    styles.unavailableBadge,
                    status === "manutencao" ? styles.maintenanceBadge : styles.closedBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.unavailableText,
                      status === "manutencao" ? styles.maintenanceText : styles.closedText,
                    ]}
                  >
                    {STATUS_OPERACIONAL_LABEL[status]}
                  </Text>
                </View>
              )}
            </View>
            <Text style={styles.resultCategory} numberOfLines={1}>
              {meta}
            </Text>
          </View>
          <View style={styles.resultActions}>
            {showDistance && (
              <Text style={styles.distance} numberOfLines={1}>
                ≈ {Math.round(distance)} m
              </Text>
            )}
            <View style={styles.actionPill}>
              <Text style={styles.actionPillText}>{actionLabel} →</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  });

  if (!scroll) return <View style={styles.list}>{rows}</View>;

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={maxHeight ? { maxHeight } : undefined}
      contentContainerStyle={styles.list}
    >
      {rows}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: 14,
  },
  resultItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
  },
  resultItemContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resultName: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
    flex: 1,
  },
  resultCategory: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: "500",
  },
  resultActions: {
    alignItems: "flex-end",
    gap: 3,
    flexShrink: 0,
  },
  distance: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primary,
  },
  actionPill: {
    backgroundColor: colors.sunSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  unavailableBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 8,
  },
  closedBadge: {
    backgroundColor: colors.danger + "20",
  },
  maintenanceBadge: {
    backgroundColor: colors.warning + "24",
  },
  unavailableText: {
    fontSize: 11,
    fontWeight: "600",
  },
  closedText: {
    color: colors.danger,
  },
  maintenanceText: {
    color: "#a16207",
  },
  feedback: {
    padding: 16,
    gap: 10,
    alignItems: "center",
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    textAlign: "center",
  },
  retryButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
  },
  retryText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  loading: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 10,
  },
  emptyText: {
    padding: 16,
    color: colors.textMuted,
    fontSize: 13,
    textAlign: "center",
  },
});
