/**
 * @file src/api.ts
 * @description Barrel de reexportação do cliente HTTP administrativo (`./services/api`).
 *
 * Responsabilidades:
 * - Mantém compatibilidade com importações curtas (`from "../api"`) utilizadas em diversas páginas
 *   do painel, reexportando todas as funções de sessão, URL de assets, `api` e `uploadFile`.
 *
 * Rotas/Abas: Utilizado transversalmente pelas páginas do painel.
 * Chamadas de API: Reexportadas de `src/services/api.ts`.
 */
export * from "./services/api";
