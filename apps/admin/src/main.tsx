/**
 * @file src/main.tsx
 * @description Ponto de entrada (bootstrap) da aplicação React do Painel Administrativo.
 *
 * Responsabilidades:
 * - Carrega a fonte `@fontsource/ibm-plex-sans` (pesos 400, 500, 600 e 700) e os estilos globais (`./styles.css`).
 * - Inicializa a raiz React (`ReactDOM.createRoot`) envolvendo `<App />` em `<BrowserRouter>`
 *   com `basename` derivado de `import.meta.env.BASE_URL` (ex.: `/admin`).
 *
 * Rotas/Abas: Configura o roteador raiz para todas as rotas sob `/admin/*`.
 * Chamadas de API: Nenhuma diretamente.
 */
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "./styles.css";

// Remove a barra final de BASE_URL para alinhar com a convenção do React Router v6
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
