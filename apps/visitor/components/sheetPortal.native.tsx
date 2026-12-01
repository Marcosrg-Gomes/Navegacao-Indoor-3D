import type { ReactNode } from "react";

/** No nativo não há portal DOM: o sheet é renderizado na própria árvore. */
export function renderSheetPortal(node: ReactNode) {
  return node;
}
