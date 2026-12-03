/**
 * @file directoryDesign.ts
 * @description Tokens visuais, helpers de identificação espacial e folha de estilos do diretório de lojas e serviços (Web e Native).
 *
 * Centraliza a formatação legível de códigos de nós (`T_LOJA_...`, `M_...`), a identidade visual
 * por tipo de local (WC, elevador, entradas, gastronomia, lojas) e estilos tipográficos editoriais
 * compartilhados entre `DirectoryMap`, `PlaceIdentity`, `PoiDetails` e `SavedPlacesSheet`.
 */
import { Platform, StyleSheet } from "react-native";
import { colors } from "@/constants/colors";
import { fontFamily, monoFamily } from "@/constants/typography";
import type { Place } from "@/hooks/useDirectory";
import type { No, Piso } from "@/types";

/** Tokens semânticos de cor mapeados para o vocabulário editorial do diretório. */
export const ink = colors.text, paper = colors.bg, muted = colors.textMuted, rule = colors.border, accent = colors.accent;
/** Família tipográfica principal para títulos do diretório. */
export const editorial = fontFamily;
/** Família monoespaçada para códigos técnicos e placas de identificação. */
export const mono = monoFamily;

/**
 * Converte o código técnico de um nó ou POI em um rótulo curto amigável para exibição em placas.
 * Remove prefixos de pavimento (`T_`, `M_`, `T_LOJA_`, `M_LOJA_`) e substitui sublinhados por espaços.
 *
 * @param node Nó do grafo espacial.
 * @param poiCode Código explícito do POI associado, quando disponível.
 * @returns Código limpo para exibição ao visitante.
 */
export function spaceCode(node: No, poiCode?: string) { return poiCode || node.codigo.replace(/^(T|M)_LOJA_/, "").replace(/^(T|M)_/, "").replace(/_/g, " "); }

/**
 * Deriva o emblema visual (símbolo/código curto, rótulo de categoria e cor de destaque) de um lugar do diretório.
 * Normaliza acentos para reconhecer categorias de alimentação/gastronomia mesmo com grafias variadas.
 *
 * @param place Entrada consolidada do diretório (`useDirectory`).
 * @returns Objeto com `{ sign, label, color }` usado no badge `PlaceIdentity`.
 */
export function placeIdentity(place: Place) {
  if (place.node.tipo === "banheiro") return { sign: "WC", label: "Banheiros", color: "#38586b" };
  if (place.node.tipo === "elevador") return { sign: "↕", label: "Elevadores", color: "#69502f" };
  if (["entrada", "saida"].includes(place.node.tipo)) return { sign: "↗", label: "Entradas e saídas", color: "#366044" };
  if (/alimenta|cafe|gastronom/i.test(place.category.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))) return { sign: "☕", label: place.category, color: "#9c4426" };
  return { sign: spaceCode(place.node, place.poi?.codigo), label: place.category, color: ink };
}

/**
 * Resolve o nome legível do piso a partir de seu identificador numérico.
 *
 * @param floors Lista de pisos carregados da API.
 * @param id Identificador do piso desejado.
 * @returns Nome do piso ou `"Piso"` como fallback seguro.
 */
export function floorLabel(floors: Piso[], id: number) { return floors.find((floor) => floor.id === id)?.nome || "Piso"; }

/** Estilos compartilhados das telas e cartões do diretório de locais. */
export const directoryStyles = StyleSheet.create({
  title: { fontFamily: editorial, fontSize: 34, lineHeight: 40, fontWeight: "700", color: ink },
  section: { fontFamily: editorial, fontSize: 24, lineHeight: 30, fontWeight: "700", color: ink },
  text: { fontSize: 16, lineHeight: 24, color: ink },
  muted: { fontSize: 14, lineHeight: 21, color: muted },
  label: { fontSize: 13, fontWeight: "700", color: muted, letterSpacing: .5 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  button: { minHeight: 52, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: colors.primary, borderRadius: 10, justifyContent: "center", alignItems: "center" },
  buttonText: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
  link: { minWidth: 44, minHeight: 44, justifyContent: "center", paddingVertical: 10, paddingHorizontal: 4 },
  linkText: { fontSize: 15, color: colors.primary, fontWeight: "700", textDecorationLine: "underline", textDecorationColor: accent },
  line: { borderTopWidth: 1, borderTopColor: rule, paddingVertical: 14, gap: 8 },
});
