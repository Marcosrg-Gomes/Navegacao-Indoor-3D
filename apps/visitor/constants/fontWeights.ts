/**
 * Mapeamento puro de pesos tipográficos para nomes de família IBM Plex Sans.
 *
 * Separado de `constants/typography.ts` para não depender de `react-native`,
 * permitindo importar e testar em Node sem runtime nativo.
 */

/** Arquivos IBM Plex Sans carregados pelo app (um por peso). Módulo puro, testável em Node. */
export const plexFamilies = {
  400: "IBMPlexSans_400Regular",
  500: "IBMPlexSans_500Medium",
  600: "IBMPlexSans_600SemiBold",
  700: "IBMPlexSans_700Bold",
} as const;

/** Conjunto dos pesos disponíveis na família empacotada (400, 500, 600, 700). */
export type PlexWeight = keyof typeof plexFamilies;

/**
 * Converte um peso CSS/React Native arbitrário (`"bold"`, `"600"`, `800`…) para
 * o peso Plex disponível mais próximo (`400`, `500`, `600` ou `700`).
 *
 * @param weight - Peso informado no estilo de texto.
 * @returns Peso numérico suportado por `plexFamilies`.
 */
export function plexWeight(weight?: string | number | null): PlexWeight {
  const value = weight === "bold" ? 700 : weight === "normal" || weight === undefined || weight === null ? 400 : Number(weight);
  if (!Number.isFinite(value) || value < 450) return 400;
  if (value < 550) return 500;
  if (value < 650) return 600;
  return 700;
}
