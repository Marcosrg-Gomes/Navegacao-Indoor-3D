/**
 * @file src/ui.tsx
 * @description Utilitários e componentes leves de formulário compartilhados entre páginas CRUD simples.
 *
 * Responsabilidades:
 * - Reexporta `Modal` de `./components/Modal`.
 * - Fornece `Field` (associação acessível `label` + `input` via `useId`), `confirmDelete`,
 *   `FormActions` (botões Cancelar/Salvar com estado de carregamento) e o hook `useBusySubmit`.
 *
 * Rotas/Abas: Usado em `Shoppings.tsx`, `Categories.tsx` e `Stores.tsx`.
 * Chamadas de API: Nenhuma diretamente.
 */
import { FormEvent, ReactNode, useState, useId, cloneElement, isValidElement } from "react";

export { Modal } from "./components/Modal";

/**
 * Envolve um controle de formulário com rótulo `<label>` e vinculação automática via `htmlFor`/`id`.
 *
 * @param props.label Texto do rótulo exibido acima do campo.
 * @param props.children Elemento React único (input, select ou textarea) que receberá `id` gerado.
 * @param props.className Classe CSS opcional aplicada ao `<label>` (ex.: `"full"` no grid).
 */
export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const fieldId = useId();
  // Injeta o id gerado diretamente no elemento filho para garantir associação acessível
  const input = isValidElement(children as any)
    ? cloneElement(children as any, { id: fieldId })
    : children;
  return (
    <label className={className} htmlFor={fieldId}>
      <span className="field-label">{label}</span>
      {input}
    </label>
  );
}

/**
 * Exibe diálogo nativo de confirmação antes de executar exclusões destrutivas.
 *
 * @param nome Nome amigável do registro que será excluído.
 * @returns `true` se o administrador confirmar a exclusão.
 */
export function confirmDelete(nome: string) {
  return window.confirm(`Excluir ${nome}? Esta ação não pode ser desfeita.`);
}

/**
 * Barra padrão de ações no rodapé de modais de formulário (Cancelar + Salvar).
 *
 * @param props.onCancel Callback disparado ao clicar em Cancelar.
 * @param props.busy Indica envio em andamento, desabilitando o botão principal.
 * @param props.saveLabel Rótulo do botão de envio (padrão `"Salvar"`).
 */
export function FormActions({
  onCancel,
  busy,
  saveLabel = "Salvar",
}: {
  onCancel: () => void;
  busy?: boolean;
  saveLabel?: string;
}) {
  return (
    <div className="modal-actions">
      <button type="button" onClick={onCancel}>
        Cancelar
      </button>
      <button className="primary" disabled={busy}>
        {busy ? "Salvando…" : saveLabel}
      </button>
    </div>
  );
}

/**
 * Hook para controlar o estado de envio (`busy`) de formulários assíncronos.
 * Garante `e.preventDefault()` e restaura `busy = false` mesmo em caso de erro.
 *
 * @returns Objeto `{ busy, run }` onde `run(e, fn)` encapsula o handler de `onSubmit`.
 */
export function useBusySubmit() {
  const [busy, setBusy] = useState(false);
  async function run(e: FormEvent, fn: () => Promise<void>) {
    e.preventDefault();
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}
