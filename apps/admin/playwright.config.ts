/**
 * @file playwright.config.ts
 * @description Configuração da suíte de testes E2E e acessibilidade (Playwright) do Painel Admin.
 *
 * Responsabilidades:
 * - Aponta o diretório de testes para `./tests` e executa sequencialmente (`workers: 1`)
 *   para evitar conflitos de mutação no banco durante os cenários administrativos.
 * - Permite sobrescrever `baseURL`, pasta de artefatos e caminho do relatório JSON via variáveis
 *   de ambiente (`AUDIT_URL`, `AUDIT_ARTIFACTS`, `AUDIT_REPORT`).
 * - Configura projetos cross-browser (`chromium`, `firefox`, `webkit`, `chrome`, `msedge`).
 *
 * Rotas/Abas: N/A (configuração de testes automatizados).
 * Chamadas de API: N/A.
 */
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  // Diretório para screenshots, vídeos e traces retidos em caso de falha
  outputDir: process.env.AUDIT_ARTIFACTS || "../../evidence/final-browser-artifacts",
  // Execução serial para garantir determinismo nos testes contra a mesma API/banco
  workers: 1,
  timeout: 45000,
  use: { baseURL: process.env.AUDIT_URL || "http://127.0.0.1:8765", trace: "retain-on-failure" },
  reporter: [["list"], ["json", { outputFile: process.env.AUDIT_REPORT || "../../evidence/browser-tests.json" }]],
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "chrome", use: { browserName: "chromium", channel: "chrome" } },
    { name: "msedge", use: { browserName: "chromium", channel: "msedge" } },
  ],
});
