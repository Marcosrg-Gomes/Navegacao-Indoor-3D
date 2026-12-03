/**
 * @file vite.config.ts
 * @description Configuração de build e servidor de desenvolvimento (Vite) do Painel Administrativo.
 *
 * Responsabilidades:
 * - Define `base: "/admin/"` para servir a SPA sob o prefixo `/admin/` em produção (montado pelo FastAPI).
 * - Direciona o build final (`outDir`) para `../../services/api/app/static/admin`, limpando artefatos antigos.
 * - Configura proxy local na porta `5173` encaminhando `/api` e `/static` para o backend FastAPI (`http://127.0.0.1:8000`).
 *
 * Rotas/Abas: N/A (configuração de bundler).
 * Chamadas de API: Redireciona `/api/*` e `/static/*` para o backend local em desenvolvimento.
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Prefixo público obrigatório para que assets e Router funcionem em /admin/
  base: "/admin/",
  build: {
    // Saída integrada diretamente nos arquivos estáticos servidos pela API FastAPI
    outDir: "../../services/api/app/static/admin",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      // Encaminha chamadas da API administrativa e pública durante `npm run dev`
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      // Encaminha arquivos estáticos (ex.: plantas baixas enviadas via upload)
      "/static": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
