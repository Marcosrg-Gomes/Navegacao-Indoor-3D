import React from "react";
import { useRouter } from "expo-router";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { getStatusOperacional, STATUS_OPERACIONAL_LABEL, type Loja, type No } from "@/types";
import { colors } from "@/constants/colors";
import { useVisitorPreferences } from "@/context/VisitorPreferences";
import { useNavigation } from "@/context/NavigationContext";
import { AccessibleSheet } from "./AccessibleSheet";
import { PlaceIdentity } from "./PlaceIdentity";
import { WayfindingIcon } from "./WayfindingIcon";
import { DsButton, DsCard } from "@/components/DesignSystem";

export function PoiDetails({
  poi,
  node: nodeProp,
  onClose,
  onNavigate,
}: {
  poi: Loja | null;
  /** Nó já resolvido pelo chamador (ex: explore.tsx via directory.graphs). */
  node?: No | null;
  onClose: () => void;
  onNavigate: (poi: Loja) => void;
}) {
  const { shopping, originNode, graph, floors, route } = useNavigation();
  const router = useRouter();
  const saved = useVisitorPreferences();
  const status = poi ? getStatusOperacional(poi) : "aberto";
  const favorite =
    !!poi &&
    !!shopping &&
    (saved.data.favorites[shopping.codigo] || []).includes(`poi:${poi.codigo}`);
  // Prioriza o nó passado pelo chamador; fallback: busca no grafo do piso atual e na rota ativa.
  const node =
    nodeProp ??
    graph?.nos.find((item) => item.id === poi?.no_id) ??
    route?.nos.find((item) => item.id === poi?.no_id) ??
    null;
  const floor = floors.find((item) => item.id === node?.piso_id);

  if (!poi) return null;

  const isHere = originNode?.id === poi.no_id;

  return (
    <AccessibleSheet
      visible={!!poi}
      title={poi.nome}
      onClose={onClose}
      footer={
        <View style={styles.footerContainer}>
          <DsButton
            variant="primary"
            minHeight={52}
            style={styles.mainNavButton}
            onPress={() => onNavigate(poi)}
          >
            {isHere
              ? "Você está neste local"
              : status === "aberto"
              ? "Traçar rota até aqui  →"
              : "Ver trajeto mesmo assim  →"}
          </DsButton>
          <DsButton variant="outline" minHeight={46} onPress={onClose}>
            Fechar
          </DsButton>
        </View>
      }
    >
      <View style={styles.container}>
        {/* Cabeçalho de Destaque com Logo e Informações Principais */}
        <View style={styles.headerRow}>
          <PlaceIdentity
            name={poi.nome}
            code={poi.codigo}
            logo={poi.logo_url}
            type="loja"
            size={80}
          />
          <View style={styles.headerInfo}>
            <Text style={styles.storeName}>{poi.nome}</Text>
            <Text style={styles.storeCategory}>
              {poi.categoria_nome || "Loja"}
              {floor ? ` · ${floor.nome}` : ""}
            </Text>

            {/* Badge de Status Operacional */}
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.statusBadge,
                  status === "aberto"
                    ? styles.statusBadgeOpen
                    : status === "manutencao"
                    ? styles.statusBadgeMaintenance
                    : styles.statusBadgeClosed,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor:
                        status === "aberto"
                          ? colors.success
                          : status === "manutencao"
                          ? "#b45309"
                          : colors.danger,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    status === "aberto"
                      ? styles.statusTextOpen
                      : status === "manutencao"
                      ? styles.statusTextMaintenance
                      : styles.statusTextClosed,
                  ]}
                >
                  {STATUS_OPERACIONAL_LABEL[status]}
                </Text>
              </View>

              {isHere && (
                <View style={styles.hereBadge}>
                  <Text style={styles.hereBadgeText}>Você está aqui</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Botão de Favorito Destacado */}
        {shopping && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
              favorite ? "Remover dos favoritos" : "Salvar nos favoritos"
            }
            disabled={!saved.ready}
            style={[styles.favAction, favorite && styles.favActionActive]}
            onPress={() => saved.toggleFavorite(shopping.codigo, `poi:${poi.codigo}`)}
          >
            <WayfindingIcon
              name="star"
              color={favorite ? colors.accentDark : colors.textMuted}
              size={22}
            />
            <Text
              style={[
                styles.favActionText,
                favorite && { color: colors.accentDark, fontWeight: "700" },
              ]}
            >
              {favorite ? "Salvo em Meus Lugares" : "Salvar nos favoritos"}
            </Text>
          </TouchableOpacity>
        )}

        {/* Alerta de local fechado ou em manutenção */}
        {status !== "aberto" && (
          <View style={styles.closedAlert} accessibilityRole="alert">
            <WayfindingIcon name="alert" color={colors.warning} size={20} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.closedAlertTitle}>
                Local {status === "fechado" ? "fechado no momento" : "em manutenção"}
              </Text>
              <Text style={styles.closedAlertText}>
                Você ainda pode consultar o caminho no mapa, mas o atendimento presencial está suspenso.
              </Text>
            </View>
          </View>
        )}

        {status !== "aberto" && poi.categoria_nome && (
          <DsButton
            variant="outline"
            minHeight={44}
            onPress={() => {
              onClose();
              router.push({
                pathname: "/explore",
                params: { category: poi.categoria_nome!, status: "aberto" },
              });
            }}
          >
            Ver outras lojas de {poi.categoria_nome} abertas
          </DsButton>
        )}

        {/* Card com Detalhes e Contatos */}
        <DsCard padding={16} style={styles.detailsCard}>
          {poi.horario_funcionamento || poi.horario_resumo ? (
            <View style={styles.infoRow}>
              <View style={styles.infoIconBox}>
                <WayfindingIcon name="clock" color={colors.primary} size={18} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Horário de funcionamento</Text>
                <Text style={styles.infoValue}>
                  {poi.horario_funcionamento || poi.horario_resumo}
                </Text>
              </View>
            </View>
          ) : null}

          {poi.telefone ? (
            <View style={styles.infoRow}>
              <View style={styles.infoIconBox}>
                <WayfindingIcon name="service" color={colors.primary} size={18} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Telefone / Contato</Text>
                <Text style={styles.infoValue}>{poi.telefone}</Text>
              </View>
            </View>
          ) : null}

          {poi.descricao ? (
            <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Sobre a loja</Text>
                <Text style={styles.infoDesc}>{poi.descricao}</Text>
              </View>
            </View>
          ) : null}
        </DsCard>
      </View>
    </AccessibleSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
    paddingVertical: 4,
  },
  footerContainer: {
    gap: 8,
    width: "100%",
  },
  mainNavButton: {
    backgroundColor: colors.primary,
    borderRadius: 14,
  },
  headerRow: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
  },
  headerInfo: {
    flex: 1,
    gap: 4,
  },
  storeName: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.2,
  },
  storeCategory: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: "500",
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeOpen: {
    backgroundColor: colors.successSoft,
  },
  statusBadgeMaintenance: {
    backgroundColor: colors.warningSoft,
  },
  statusBadgeClosed: {
    backgroundColor: colors.dangerSoft,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  statusTextOpen: {
    color: colors.success,
  },
  statusTextMaintenance: {
    color: "#b45309",
  },
  statusTextClosed: {
    color: colors.danger,
  },
  hereBadge: {
    backgroundColor: colors.sunSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  hereBadgeText: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: "800",
  },
  favAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  favActionActive: {
    backgroundColor: colors.sunSoft,
    borderColor: colors.accent,
  },
  favActionText: {
    fontSize: 14,
    color: colors.text,
    fontWeight: "600",
  },
  closedAlert: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning + "40",
    borderRadius: 12,
    padding: 14,
  },
  closedAlertTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#92400e",
  },
  closedAlertText: {
    fontSize: 13,
    color: "#78350f",
    lineHeight: 18,
  },
  detailsCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 14,
    gap: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight,
  },
  infoIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
    marginTop: 2,
  },
  infoDesc: {
    fontSize: 13,
    color: colors.text,
    lineHeight: 19,
    marginTop: 2,
  },
});
