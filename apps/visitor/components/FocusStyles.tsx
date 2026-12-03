/**
 * @file FocusStyles.tsx
 * @description Fallback nativo (no-op) do injetor de estilos globais e anéis de foco (`FocusStyles.web.tsx`).
 *
 * Em Android/iOS o foco de acessibilidade e a fonte IBM Plex Sans são tratados nativamente
 * pelo sistema operacional e por `AppText.tsx`, portanto este componente retorna `null`.
 */

/** Componente nulo nas plataformas nativas para manter resolução simétrica de imports com a Web. */
export function FocusStyles() { return null; }
