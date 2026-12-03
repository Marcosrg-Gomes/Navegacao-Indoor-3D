/**
 * @file src/App.tsx
 * @description Componente raiz do Painel Administrativo: controla autenticação, layout lateral,
 * roteamento das páginas e pilha global de notificações toast.
 *
 * Responsabilidades:
 * - Verifica na inicialização se há `X-API-Key` salva em `sessionStorage` (`getApiKey()`).
 * - Renderiza `<Login />` quando não autenticado ou o shell principal com barra lateral e `<Routes />`.
 * - Mantém a lista de notificações temporárias (`toasts`) removidas automaticamente após 3,5 segundos
 *   e expõe a função disparadora via `ToastContext.Provider`.
 *
 * Rotas/Abas configuradas:
 * - `/` (`Dashboard`), `/shoppings` (`Shoppings`), `/pisos` (`Floors`), `/nos` (`Nodes`),
 *   `/editor` (redireciona para `/nos`), `/arestas` (`Edges`), `/lojas` (`Stores`),
 *   `/categorias` (`Categories`), `/qr` (`QRCodes`), `/validacao` (`Validation`),
 *   `/cena-3d` (`SceneValidation`), `/auditoria` (`Audit`), `*` (redireciona para `/`).
 *
 * Chamadas de API: Nenhuma diretamente (delegadas às páginas e a `<Login />`).
 */
import { useMemo, useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { clearApiKey, getApiKey } from "./services/api";
import { ToastContext, ToastFn, ToastKind } from "./toast";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Shoppings from "./pages/Shoppings";
import Floors from "./pages/Floors";
import Nodes from "./pages/Nodes";
import Edges from "./pages/Edges";
import Stores from "./pages/Stores";
import Categories from "./pages/Categories";
import QRCodes from "./pages/QRCodes";
import Validation from "./pages/Validation";
import SceneValidation from "./pages/SceneValidation";
import Audit from "./pages/Audit";
import { Icon, type IconName } from "./components/Icon";

/** Itens do menu lateral: tupla `[rota, rótulo, ícone]`. */
const links: readonly (readonly [string, string, IconName])[] = [
  ["/", "Dashboard", "dashboard"],
  ["/shoppings", "Shoppings", "mall"],
  ["/pisos", "Pisos", "floors"],
  ["/nos", "Editor de Nós", "node"],
  ["/arestas", "Arestas", "edge"],
  ["/lojas", "Lojas", "store"],
  ["/categorias", "Categorias", "tag"],
  ["/qr", "QR Codes", "qr"],
  ["/validacao", "Validação", "check"],
  ["/cena-3d", "Cena 3D", "cube"],
  ["/auditoria", "Histórico e falhas", "history"],
];

/**
 * Componente raiz do painel administrativo.
 * Alterna entre a tela de login e o layout autenticado, mantendo o provedor global de toasts.
 */
export default function App() {
  // Inicializa estado de autenticação verificando se já existe chave na sessão atual
  const [authed, setAuthed] = useState(() => Boolean(getApiKey()));
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: ToastKind }[]>([]);

  /** Enfileira um toast e agenda sua remoção automática após 3,5 segundos. */
  const toast: ToastFn = (msg, kind = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  };

  // Memoiza a estrutura do shell para evitar recriar rotas/sidebar a cada toast exibido
  const shell = useMemo(
    () => (
      <div className="app">
        <aside className="sidebar no-print">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <div>
              <small>Navegação Indoor</small>
              <strong>Painel Admin</strong>
            </div>
          </div>
          <nav className="nav" aria-label="Seções do painel">
            {links.map(([to, label, icon]) => (
              <NavLink key={to} to={to} end={to === "/"}>
                <Icon name={icon} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-foot">
            <button
              className="logout"
              onClick={() => {
                // Limpa a chave de sessionStorage e retorna imediatamente para a tela de login
                clearApiKey();
                setAuthed(false);
              }}
            >
              <Icon name="logout" /> Sair
            </button>
          </div>
        </aside>
        <main className="main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/shoppings" element={<Shoppings />} />
            <Route path="/pisos" element={<Floors />} />
            <Route path="/nos" element={<Nodes />} />
            {/* Mantém redirecionamento legado de /editor para o editor de nós */}
            <Route path="/editor" element={<Navigate to="/nos" replace />} />
            <Route path="/arestas" element={<Edges />} />
            <Route path="/lojas" element={<Stores />} />
            <Route path="/categorias" element={<Categories />} />
            <Route path="/qr" element={<QRCodes />} />
            <Route path="/validacao" element={<Validation />} />
            <Route path="/cena-3d" element={<SceneValidation />} />
            <Route path="/auditoria" element={<Audit />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    ),
    []
  );

  return (
    <ToastContext.Provider value={toast}>
      {authed ? shell : <Login onOk={() => setAuthed(true)} />}
      {/* Região acessível para anúncios de status e alertas temporários */}
      <div className="toasts no-print" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`} role={t.kind === "erro" ? "alert" : undefined}>
            {t.msg}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
