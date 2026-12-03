/**
 * @file src/toast.ts
 * @description Contexto e hook React para exibição de notificações temporárias (toasts) no Painel Admin.
 *
 * Responsabilidades:
 * - Define os tipos de severidade (`ToastKind`) e assinatura da função disparadora (`ToastFn`).
 * - Disponibiliza `ToastContext` (provido por `App.tsx`) e o hook `useToast()` para feedback
 *   imediato de sucesso, erro ou informação nas páginas e formulários.
 *
 * Rotas/Abas: Transversal a toda a aplicação.
 * Chamadas de API: Nenhuma.
 */
import { createContext, useContext } from "react";

/** Categoria visual e semântica da notificação exibida ao administrador. */
export type ToastKind = "ok" | "erro" | "info";

/** Função para enfileirar um toast na tela (padrão de duração controlado em `App.tsx`). */
export type ToastFn = (mensagem: string, kind?: ToastKind) => void;

/** Contexto React que transporta a função `toast` para toda a árvore de componentes. */
export const ToastContext = createContext<ToastFn>(() => undefined);

/**
 * Hook utilitário para acessar a função de disparo de notificações toast.
 *
 * @returns Função `ToastFn` para exibir mensagens temporárias no canto da interface.
 */
export function useToast() {
  return useContext(ToastContext);
}
