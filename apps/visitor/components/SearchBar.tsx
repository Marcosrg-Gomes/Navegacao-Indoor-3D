import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { TextInput } from "@/components/AppText";
import { useNavigation } from "@/context/NavigationContext";
import type { Loja, No } from "@/types";
import { colors } from "@/constants/colors";
import { WayfindingIcon } from "./WayfindingIcon";
import { SearchResultList } from "./SearchResultList";
import { usePlaceSearch, type PlaceSearchItem } from "@/hooks/usePlaceSearch";

type SearchBarProps = {
  /** Chamado quando o usuário seleciona uma loja da lista de sugestões. */
  onSelect: (loja: Loja) => void | Promise<void>;
  /** Chamado quando o usuário seleciona uma entrada/saída (nó sem Loja). */
  onSelectNode?: (node: No) => void | Promise<void>;
  /** Limita resultados ao shopping da origem, conforme RN04. */
  shoppingId?: number;
  placeholder?: string;
  actionLabel?: string;
  containerStyle?: any;
  inputContainerStyle?: any;
  /** Resultados inline (sem lista suspensa), usados pelo seletor de origem. */
  inline?: boolean;
  /** Mostra entradas/saídas cadastradas quando a busca está vazia. */
  showEntriesWhenEmpty?: boolean;
  /** Distâncias de percurso (nó → metros) exibidas em cada resultado. */
  distances?: Record<string, number> | null;
  accessibilityLabel?: string;
  emptyText?: string;
};

/**
 * Busca incremental por lojas, entradas e categorias, com debounce e proteção
 * contra respostas fora de ordem. Mesma lógica e apresentação do Explorar e
 * do seletor de origem.
 */
export function SearchBar({
  onSelect,
  onSelectNode,
  shoppingId,
  placeholder = "Para onde você vai?",
  actionLabel = "Ir",
  containerStyle,
  inputContainerStyle,
  inline = false,
  showEntriesWhenEmpty = false,
  distances,
  accessibilityLabel = "Buscar destinos",
  emptyText,
}: SearchBarProps) {
  const nav = useNavigation();
  const { query, setQuery, results, entryItems, loading, error, open, retry, clear, markSelected } =
    usePlaceSearch({ shoppingId });

  const showEntries = showEntriesWhenEmpty && !query.trim() && entryItems.length > 0;
  const items = open ? results : showEntries ? entryItems : [];
  const visible = inline ? open || showEntries : open;

  const handleSelect = async (item: PlaceSearchItem) => {
    markSelected(item);
    if (item.kind === "loja") {
      await onSelect(item.loja);
    } else if (onSelectNode) {
      await onSelectNode(item.node);
    } else {
      await nav.setDestinationNode(item.node);
    }
  };

  return (
    <View style={[styles.container, inline && styles.containerInline, containerStyle]}>
      <View style={[styles.inputContainer, inputContainerStyle]}>
        <View style={{ marginRight: 8 }}>
          <WayfindingIcon name="search" size={20} color={colors.textMuted} />
        </View>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={accessibilityLabel}
          accessibilityHint="Digite uma ou mais letras para ver sugestões de lojas ou entradas"
        />
        {query.length > 0 && (
          <TouchableOpacity
            onPress={clear}
            style={styles.touchTarget}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Limpar busca"
          >
            <WayfindingIcon name="close" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {visible && (
        <View style={inline ? styles.inlineResults : styles.resultsContainer}>
          <SearchResultList
            items={items}
            query={query}
            loading={loading}
            error={error}
            onRetry={retry}
            onSelect={(item) => void handleSelect(item)}
            actionLabel={actionLabel}
            distances={distances}
            emptyText={emptyText}
            scroll
            maxHeight={inline ? 280 : 300}
            accessibilityHint={
              inline
                ? "Confirma este local como seu ponto de partida"
                : "Seleciona este destino para calcular a rota"
            }
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 999,
    position: "relative",
  },
  containerInline: {
    zIndex: 1,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.borderLight,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  touchTarget: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  input: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
    paddingVertical: 10,
    ...(typeof document !== "undefined" ? ({ outlineStyle: "none" } as any) : {}),
  },
  resultsContainer: {
    position: "absolute",
    top: "100%",
    left: 0,
    right: 0,
    marginTop: 6,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    maxHeight: 300,
    borderWidth: 1,
    borderColor: colors.borderLight,
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
    zIndex: 9999,
    overflow: "hidden",
  },
  inlineResults: {
    marginTop: 8,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: "hidden",
  },
});
