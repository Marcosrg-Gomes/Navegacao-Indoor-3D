/**
 * @file src/vite-env.d.ts
 * @description Declarações de ambiente TypeScript específicas do Vite para o Painel Admin.
 *
 * Responsabilidades:
 * - Inclui os tipos padrão de cliente do Vite (`vite/client`).
 * - Tipifica as variáveis de ambiente expostas em `import.meta.env`, como `VITE_PUBLIC_APP_URL`,
 *   usada na montagem dos links públicos codificados nos QR Codes.
 *
 * Rotas/Abas: N/A (declaração de tipos globais).
 * Chamadas de API: N/A.
 */
/// <reference types="vite/client" />

/** Variáveis de ambiente públicas disponíveis via `import.meta.env`. */
interface ImportMetaEnv {
  /** URL base do aplicativo do visitante utilizada como destino dos QR Codes gerados. */
  readonly VITE_PUBLIC_APP_URL: string;
}

/** Extensão da interface global `ImportMeta` reconhecida pelo compilador TypeScript. */
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
