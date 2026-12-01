import { createPortal } from "react-dom";
import type { ReactNode } from "react";

/**
 * Renderiza o sheet fora do stacking context da tela (no <body>), para que a
 * tab bar não pinte por cima do rodapé. Somente web.
 */
export function renderSheetPortal(node: ReactNode) {
  if (typeof document === "undefined") return node;
  return createPortal(node, document.body);
}
