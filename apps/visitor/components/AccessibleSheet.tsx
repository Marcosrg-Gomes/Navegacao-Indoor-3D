/**
 * @file AccessibleSheet.tsx
 * @description Bottom sheet modal acessível (foco gerenciado, trap de Tab, fechamento por Escape e portal DOM).
 *
 * Comportamento por plataforma:
 * - **Web**: renderiza elementos HTML semânticos (`role="dialog"`, `aria-modal="true"`), aplica
 *   *focus trap* com `Tab`/`Shift+Tab`, fecha com `Escape`, restaura o foco ao elemento acionador
 *   e injeta o modal via `ReactDOM.createPortal` diretamente em `document.body` para escapar de
 *   *stacking contexts* (ex.: barra de abas).
 * - **Native**: retorna a árvore de elementos diretamente sem `createPortal` (nota: este componente
 *   é usado principalmente no fluxo Web/compartilhado onde `sheetPortal` decide a estratégia de portal).
 *
 * Relação com acessibilidade: segue diretrizes WAI-ARIA para diálogos modais, garantindo leitura
 * do título por `aria-labelledby` e devolução segura do foco ao fechar.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { AccessibilityInfo, findNodeHandle, Platform, StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/colors";
import { WayfindingIcon } from "./WayfindingIcon";

/**
 * Painel modal deslizante inferior (bottom sheet) com suporte completo a navegação por teclado e leitores de tela.
 *
 * @param props Propriedades de controle de visibilidade, título, conteúdo e rodapé opcional.
 * @param props.visible Controla se o modal está aberto e visível.
 * @param props.title Título exibido no cabeçalho e referenciado via `aria-labelledby`.
 * @param props.onClose Callback disparado ao clicar no backdrop, no botão fechar ou pressionar `Escape`.
 * @param props.children Conteúdo rolável principal do sheet.
 * @param props.footer Rodapé fixo opcional (ex.: botões de ação ou confirmação).
 */
export function AccessibleSheet({ visible, title, onClose, children, footer }: {
  visible: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  // Mantém a referência mais atual de `onClose` sem recriar os listeners de teclado a cada renderização.
  const close = useRef(onClose); close.current = onClose;
  const previousFocus = useRef<HTMLElement | null>(null);

  // Listener permanente para capturar o último elemento clicado antes de abrir qualquer sheet
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const handleGlobalMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target && target.tagName !== "BODY" && target.tagName !== "HTML") {
        (window as any).__lastFocusedElement = target;
      }
    };
    window.addEventListener("mousedown", handleGlobalMouseDown, true);
    return () => {
      window.removeEventListener("mousedown", handleGlobalMouseDown, true);
    };
  }, []);

  // Gerencia foco inicial, aprisionamento de Tab (focus trap), Escape e restauração de foco na Web.
  useEffect(() => {
    if (!visible || Platform.OS !== "web") return;

    // Captura o elemento que tinha foco antes de abrir o sheet
    previousFocus.current = document.activeElement as HTMLElement | null;

    const panelEl = panel.current;
    if (panelEl) panelEl.focus();

    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        // Restaura o foco ao elemento anterior ANTES de fechar o sheet (WebKit precisa disso)
        const target = previousFocus.current?.isConnected ? previousFocus.current : (window as any).__lastFocusedElement || document.getElementById("filtro-ordenar-btn");
        if (target?.focus) target.focus();
        close.current();
        return;
      }
      if (event.key !== "Tab") return;
      const element = panel.current;
      if (!element) { event.preventDefault(); return; }
      // Filtra apenas controles visíveis e habilitados dentro do painel para manter o foco preso ao diálogo.
      const focusable = Array.from(element.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex="0"]') || [])
        .filter((item) => item.getAttribute("aria-disabled") !== "true" && !item.hasAttribute("disabled") && item.getClientRects().length > 0);
      const first = focusable[0], last = focusable.at(-1);
      if (!first || !last) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || !focusable.includes(document.activeElement as HTMLElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !element.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown, true);

    return () => {
      document.removeEventListener("keydown", keydown, true);
      // Tenta localizar o elemento de origem mesmo que o DOM tenha sofrido re-renderizações assíncronas.
      const previous =
        previousFocus.current?.isConnected
          ? previousFocus.current
          : (window as any).__lastFocusedElement
          || document.getElementById("filtro-ordenar-btn")
          || document.querySelector('[aria-label="Filtrar e ordenar"]')
          || document.querySelector('button[aria-label*="Filtrar"]')
          || document.querySelector('[id="filtro-ordenar-btn"]');
      const restore = () => { if (previous?.focus) previous.focus(); };
      restore();
      // Reforça a restauração em múltiplos ticks para contornar atrasos de foco em navegadores WebKit/mobile.
      setTimeout(restore, 50);
      setTimeout(restore, 150);
      setTimeout(restore, 300);
    };
  }, [visible]);

  if (!visible) return null;

  const titleId = `sheet-title-${title.replace(/\s+/g, "-").toLowerCase()}`;

  const sheet = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        display: "flex", alignItems: "flex-end", justifyContent: "center",
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      {/* Backdrop: apenas visual, não captura cliques (cliques passam para o sheet) */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(16, 31, 43, 0.8)", pointerEvents: "none" }} />
      {/* Sheet */}
      <div
        ref={panel}
        style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          width: "100%", maxWidth: 660, maxHeight: "90%",
          backgroundColor: colors.surface, borderTopWidth: 5, borderTopColor: colors.accent,
          borderTopLeftRadius: 20, borderTopRightRadius: 20,
          boxShadow: "0 -14px 44px rgba(16, 31, 43, .3)",
          zIndex: 1001, pointerEvents: "auto", overflow: "hidden", display: "flex", flexDirection: "column",
        }}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: "16px 18px", display: "flex", flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border, pointerEvents: "auto", flexShrink: 0 }}>
          <h2 ref={heading} id={titleId} tabIndex={-1} style={{ flex: 1, minWidth: 0, margin: 0, lineHeight: 1.25, color: colors.text, fontSize: 23, fontWeight: "700" }}>{title}</h2>
          <button
            aria-label={`Fechar ${title}`}
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            style={{ minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center", background: colors.bg, borderRadius: 22, border: "none", cursor: "pointer", padding: 0, flexShrink: 0 }}
          >
            <WayfindingIcon name="close" />
          </button>
        </div>
        <div style={{ padding: "18px 20px 22px", display: "flex", flexDirection: "column", gap: 16, pointerEvents: "auto", overflowY: "auto", flex: 1, minHeight: 0 }}>
          {children}
        </div>
        {footer && <div style={{ padding: "14px 20px calc(14px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 8, borderTopWidth: 1, borderTopColor: colors.border, pointerEvents: "auto", flexShrink: 0 }}>{footer}</div>}
      </div>
    </div>
  );

  // Portal para o body: sem isso o sheet fica preso ao stacking context da tela
  // e a barra de abas (fora dele) cobre o rodapé do modal.
  if (Platform.OS !== "web" || typeof document === "undefined") return sheet;
  const { createPortal } = require("react-dom") as { createPortal: (children: ReactNode, container: Element) => ReactNode };
  return createPortal(sheet, document.body);
}
