/**
 * @file src/components/FormField.tsx
 * @description Componente acessível de campo de formulário com rótulo, dica e erro.
 *
 * Responsabilidades:
 * - Associa automaticamente `<label htmlFor={fieldId}>` ao controle filho via `useId()` e
 *   `cloneElement` (exceto quando `htmlFor` explícito aponta para um input interno em wrappers).
 * - Exibe marcador visual de obrigatoriedade (`*`), texto auxiliar (`hint`) e mensagem de erro (`error`).
 *
 * Rotas/Abas: Utilizado em `Floors.tsx`, `Nodes.tsx`, `Edges.tsx`, `QRCodes.tsx`.
 * Chamadas de API: Nenhuma.
 */
import React, { useId, cloneElement, isValidElement } from "react";

/** Propriedades aceitas pelo componente `FormField`. */
type FormFieldProps = {
  /** Texto descritivo do campo exibido no `<label>`. */
  label: string;
  /** Instrução complementar exibida abaixo do controle. */
  hint?: string;
  /** Mensagem de erro de validação exibida em destaque. */
  error?: string;
  /** Classe CSS adicional no `<label>` (ex.: `"full"` para ocupar 2 colunas no grid). */
  className?: string;
  /** Indica visualmente obrigatoriedade com asterisco vermelho. */
  required?: boolean;
  /**
   * Id de um controle já renderizado pelo filho (ex.: input dentro de um
   * wrapper flex). Quando informado, o id não é injetado no filho — caso
   * contrário o `for` apontaria para um wrapper e o controle ficaria sem
   * nome acessível.
   */
  htmlFor?: string;
  /** Controle único (`input`, `select`, `textarea`) ou wrapper com controle identificado por `htmlFor`. */
  children: React.ReactNode;
};

/**
 * Renderiza um campo de formulário acessível com rótulo, dica e validação opcional.
 */
export function FormField({
  label,
  hint,
  error,
  className = "",
  required,
  htmlFor,
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const fieldId = htmlFor ?? generatedId;
  // Só injeta `id` via cloneElement quando não há `htmlFor` manual apontando para um input aninhado
  const input = htmlFor
    ? children
    : isValidElement(children as any)
      ? cloneElement(children as any, { id: fieldId })
      : children;
  return (
    <label className={`field ${className}`} htmlFor={fieldId}>
      <span className="field-label">
        {label}
        {required && <span style={{ color: "#ef4444", marginLeft: 4 }}>*</span>}
      </span>
      {input}
      {hint && <span className="field-hint muted">{hint}</span>}
      {error && <span className="field-error" style={{ color: "#ef4444", fontSize: "0.8rem" }}>{error}</span>}
    </label>
  );
}

export default FormField;
