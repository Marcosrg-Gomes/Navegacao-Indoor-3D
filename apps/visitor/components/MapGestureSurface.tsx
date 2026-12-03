/**
 * @file MapGestureSurface.tsx
 * @description Ponto de entrada padrão/fallback para resolução de módulos do `MapGestureSurface`.
 *
 * O bundler do Metro/Expo seleciona automaticamente `MapGestureSurface.web.tsx` na Web e
 * `MapGestureSurface.native.tsx` em Android/iOS; este arquivo atua como fallback para TypeScript
 * e ambientes sem sufixo de plataforma explícito.
 */
export { MapGestureSurface } from "./MapGestureSurface.native";
