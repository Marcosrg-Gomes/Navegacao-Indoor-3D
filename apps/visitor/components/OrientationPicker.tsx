import React, { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { useRouter } from "expo-router";
import { useNavigation } from "@/context/NavigationContext";
import { getFloorGraph } from "@/services/api";
import { useDirectory } from "@/hooks/useDirectory";
import type { No } from "@/types";
import { AccessibleSheet } from "./AccessibleSheet";
import { colors } from "@/constants/colors";
import { DirectoryMap } from "./DirectoryMap";
import { directoryStyles as d } from "./directoryDesign";
import { WayfindingIcon } from "./WayfindingIcon";
import { DsButton } from "./DesignSystem";
import { SearchBar } from "./SearchBar";

export function OrientationPicker({
  visible,
  lost = false,
  onClose,
  onLocate,
}: {
  visible: boolean;
  lost?: boolean;
  onClose: () => void;
  onLocate: () => void;
}) {
  const nav = useNavigation();
  const router = useRouter();
  const directory = useDirectory(visible);
  const [selected, setSelected] = useState<No | null>(null);
  const [activeTab, setActiveTab] = useState<"search" | "map">("search");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pendingDestinationName = nav.destinationLoja?.nome || nav.destinationNode?.nome;

  useEffect(() => {
    if (visible) {
      setSelected(null);
      setError("");
      setActiveTab("search");
    }
  }, [visible]);

  async function confirm() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await nav.setOriginNode(selected, "manual");
      onClose();
      onLocate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar a posição.");
    } finally {
      setBusy(false);
    }
  }

  /** Localiza o nó do resultado mesmo quando ele está em outro piso ainda não carregado. */
  async function findNode(nodeId: number): Promise<No | null> {
    const known =
      directory.graphs.flatMap((graph) => graph.nos).find((node) => node.id === nodeId) ??
      nav.graph?.nos.find((node) => node.id === nodeId);
    if (known) return known;
    for (const floor of nav.floors) {
      const graph = await getFloorGraph(floor.id).catch(() => null);
      const found = graph?.nos.find((node) => node.id === nodeId);
      if (found) return found;
    }
    return null;
  }

  /** Selecionar um resultado da busca confirma a origem e fecha o seletor. */
  async function chooseOrigin(nodeId: number) {
    setBusy(true);
    setError("");
    try {
      const node = await findNode(nodeId);
      if (!node) {
        setError("Não foi possível localizar este ponto na planta. Tente outra loja ou escolha no mapa.");
        return;
      }
      setSelected(node);
      await nav.setOriginNode(node, "manual");
      onClose();
      onLocate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar a posição.");
    } finally {
      setBusy(false);
    }
  }

  const selectedFloorName = selected
    ? nav.floors.find((f) => f.id === selected.piso_id)?.nome || "Piso"
    : "";

  return (
    <AccessibleSheet
      visible={visible}
      title={lost ? "Corrigir localização" : "Onde você está?"}
      onClose={onClose}
      footer={
        selected ? (
          <View style={styles.footerContainer}>
            <DsButton
              variant="primary"
              disabled={busy}
              loading={busy}
              minHeight={52}
              onPress={() => void confirm()}
              style={styles.confirmButton}
            >
              Confirmar onde estou
            </DsButton>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.clearSelectionBtn}
              onPress={() => setSelected(null)}
              disabled={busy}
            >
              <Text style={styles.clearSelectionText}>← Escolher outro local</Text>
            </TouchableOpacity>
          </View>
        ) : undefined
      }
    >
      {/* Subtítulo explicativo */}
      <Text style={styles.sheetSub}>
        {lost
          ? "Escolha uma loja ou ponto de referência próximo para recalcularmos sua rota."
          : "Defina seu ponto de partida para calcular rotas e ver distâncias até os destinos."}
      </Text>

      {/* Indicador de progresso claro: Passo 1 -> Passo 2 */}
      <View style={styles.stepperContainer}>
        <View style={styles.stepBlock}>
          <View
            style={[
              styles.stepBadge,
              selected ? styles.stepBadgeDone : styles.stepBadgeActive,
            ]}
          >
            {selected ? (
              <WayfindingIcon name="check" color="#fff" size={13} strokeWidth={3} />
            ) : (
              <Text style={styles.stepBadgeText}>1</Text>
            )}
          </View>
          <Text
            style={[
              styles.stepLabel,
              !selected ? styles.stepLabelActive : styles.stepLabelMuted,
            ]}
          >
            {selected ? "Local selecionado" : "1. Escolha onde você está"}
          </Text>
        </View>

        <Text style={styles.stepArrow}>→</Text>

        <View style={styles.stepBlock}>
          <View
            style={[
              styles.stepBadge,
              selected ? styles.stepBadgeAccent : styles.stepBadgeInactive,
            ]}
          >
            <Text
              style={[
                styles.stepBadgeText,
                selected ? styles.stepBadgeTextAccent : styles.stepBadgeTextInactive,
              ]}
            >
              2
            </Text>
          </View>
          <Text
            style={[
              styles.stepLabel,
              selected ? styles.stepLabelActive : styles.stepLabelInactive,
            ]}
          >
            2. Confirme sua posição
          </Text>
        </View>
      </View>

      {/* Aviso de Destino Aguardando Confirmação de Origem */}
      {pendingDestinationName && (
        <View style={styles.pendingNotice}>
          <WayfindingIcon name="arrive" color={colors.primaryDark} size={20} strokeWidth={2.4} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={styles.pendingNoticeLabel}>Destino pretendido:</Text>
            <Text style={styles.pendingNoticeText}>
              <Text style={{ fontWeight: "800" }}>{pendingDestinationName}</Text> · A rota será
              traçada assim que você confirmar sua posição.
            </Text>
          </View>
        </View>
      )}

      {/* Três métodos organizados claramente em grade horizontal */}
      <View style={styles.methodStrip}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: activeTab === "search" }}
          style={[styles.methodBtn, activeTab === "search" && styles.methodBtnActive]}
          onPress={() => setActiveTab("search")}
        >
          <WayfindingIcon
            name="search"
            color={activeTab === "search" ? "#fff" : colors.primary}
            size={16}
            strokeWidth={2.2}
          />
          <Text
            style={[
              styles.methodBtnText,
              activeTab === "search" && styles.methodBtnTextActive,
            ]}
          >
            Buscar por nome
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: activeTab === "map" }}
          style={[styles.methodBtn, activeTab === "map" && styles.methodBtnActive]}
          onPress={() => setActiveTab("map")}
        >
          <WayfindingIcon
            name="map"
            color={activeTab === "map" ? "#fff" : colors.primary}
            size={16}
            strokeWidth={2.2}
          />
          <Text
            style={[
              styles.methodBtnText,
              activeTab === "map" && styles.methodBtnTextActive,
            ]}
          >
            Escolher no mapa
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.methodBtn}
          onPress={() => {
            onClose();
            router.push("/scan");
          }}
        >
          <WayfindingIcon name="scan" color={colors.primary} size={16} strokeWidth={2.2} />
          <Text style={styles.methodBtnText}>Ler QR Code</Text>
        </TouchableOpacity>
      </View>

      {lost && nav.originNode && (
        <View style={d.line}>
          <Text style={d.label}>ÚLTIMA POSIÇÃO CONFIRMADA</Text>
          <Text style={d.text}>{nav.originNode.nome}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={d.link}
            onPress={() => {
              onClose();
              onLocate();
            }}
          >
            <Text style={d.linkText}>Rever o caminho a partir daqui</Text>
          </TouchableOpacity>
          <Text style={d.muted}>
            Isso mostra o ponto anterior; não significa que você voltou fisicamente até ele.
          </Text>
        </View>
      )}

      {/* Passo 2: Card de Confirmação quando há um nó selecionado */}
      {selected ? (
        <View style={styles.selectedCard}>
          <View style={styles.selectedIconBox}>
            <WayfindingIcon name="pin" color={colors.primary} size={24} strokeWidth={2.4} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.selectedPreLabel}>PONTO DE PARTIDA SELECIONADO</Text>
            <Text style={styles.selectedName}>{selected.nome}</Text>
            <Text style={styles.selectedFloor}>{selectedFloorName}</Text>
          </View>
          <View style={styles.selectedCheckBadge}>
            <WayfindingIcon name="check" color="#fff" size={16} strokeWidth={3} />
          </View>
        </View>
      ) : null}

      {error ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {error}
        </Text>
      ) : null}

      {directory.error ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {directory.error}
        </Text>
      ) : null}

      {/* Conteúdo da Aba Escolhida */}
      {activeTab === "map" ? (
        <DirectoryMap
          floors={nav.floors}
          graphs={directory.graphs}
          selected={selected}
          origin={nav.originNode}
          onSelect={(node) => setSelected(node)}
        />
      ) : (
        <>
          {/* Mesma busca do Explorar: lojas e entradas com categoria, piso,
              status operacional, distância e ação de confirmação. */}
          <SearchBar
            inline
            showEntriesWhenEmpty
            shoppingId={nav.shopping?.id}
            distances={directory.distances}
            actionLabel="Estou aqui"
            placeholder="Digite o nome de uma loja ou entrada..."
            accessibilityLabel="Buscar loja ou entrada para definir sua localização"
            emptyText="Nenhum local encontrado com esse nome. Tente outro termo ou escolha na planta do mapa."
            onSelect={(loja) => void chooseOrigin(loja.no_id)}
            onSelectNode={(node) => void chooseOrigin(node.id)}
          />

          <Text style={styles.inputInstruction}>
            Toque em um resultado para confirmar que você está nesse local.
          </Text>
        </>
      )}
    </AccessibleSheet>
  );
}

const styles = StyleSheet.create({
  sheetSub: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    marginBottom: 10,
  },
  stepperContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: 10,
  },
  stepBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBadgeActive: {
    backgroundColor: colors.primary,
  },
  stepBadgeDone: {
    backgroundColor: colors.success,
  },
  stepBadgeAccent: {
    backgroundColor: colors.accent,
  },
  stepBadgeInactive: {
    backgroundColor: colors.borderLight,
  },
  stepBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  stepBadgeTextAccent: {
    color: colors.primaryDark,
  },
  stepBadgeTextInactive: {
    color: colors.textMuted,
  },
  stepArrow: {
    fontSize: 15,
    color: colors.textMuted,
    fontWeight: "700",
  },
  stepLabel: {
    fontSize: 13,
  },
  stepLabelActive: {
    color: colors.primaryDark,
    fontWeight: "800",
  },
  stepLabelMuted: {
    color: colors.text,
    fontWeight: "600",
  },
  stepLabelInactive: {
    color: colors.textMuted,
    fontWeight: "500",
  },
  pendingNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.sunSoft,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.accent,
    marginBottom: 10,
  },
  pendingNoticeLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.primaryDark,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  pendingNoticeText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  methodStrip: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  methodBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surface,
    paddingHorizontal: 6,
  },
  methodBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  methodBtnText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  methodBtnTextActive: {
    color: "#fff",
  },
  selectedCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.primarySoft,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.primary,
    marginBottom: 10,
  },
  selectedIconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary,
  },
  selectedPreLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.primaryDark,
    letterSpacing: 0.8,
  },
  selectedName: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
  },
  selectedFloor: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: "500",
  },
  selectedCheckBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    marginBottom: 8,
  },
  inputInstruction: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 6,
    marginBottom: 6,
    lineHeight: 18,
  },
  footerContainer: {
    width: "100%",
    gap: 8,
    alignItems: "center",
  },
  confirmButton: {
    width: "100%",
  },
  clearSelectionBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  clearSelectionText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: "700",
  },
});
