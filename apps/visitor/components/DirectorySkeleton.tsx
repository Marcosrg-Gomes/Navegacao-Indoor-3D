/**
 * @file DirectorySkeleton.tsx
 * @description Placeholder de carregamento (skeleton) acessível para a listagem do diretório de lojas (Web e Native).
 *
 * Exibe três cartões simulados com `accessibilityRole="progressbar"` e `accessibilityState={{ busy: true }}`
 * enquanto os dados dos pisos e POIs são carregados da API.
 */
import { StyleSheet, View } from "react-native";
import { colors } from "@/constants/colors";

/** Skeleton de carregamento com 3 cartões ilustrativos e anúncio acessível de progresso. */
export function DirectorySkeleton() {
  return <View accessibilityRole="progressbar" aria-label="Carregando lojas e serviços" accessibilityLabel="Carregando lojas e serviços" accessibilityState={{ busy: true }} style={{ gap: 12 }}>
    {[0, 1, 2].map((item) => <View key={item} style={styles.card} accessible={false}>
      <View style={[styles.line, { width: "45%", height: 12 }]} /><View style={[styles.line, { width: "70%", height: 24 }]} />
      <View style={[styles.line, { width: "35%", height: 38, alignSelf: "flex-end" }]} />
    </View>)}
  </View>;
}
const styles = StyleSheet.create({
  card: { padding: 18, gap: 20, borderRadius: 8, backgroundColor: colors.surface },
  line: { backgroundColor: colors.border, borderRadius: 4 },
});
