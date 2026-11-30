import { defineConfig } from "@playwright/test";

// Habilita WebGL via SwiftShader no Chromium para ambientes sem GPU real
// (ex.: Windows local headless/headless sem aceleração). É um fallback seguro:
// em sistemas com GPU dedicada as flags são ignoradas e a aceleração de
// hardware segue sendo usada.
const chromiumLaunchOptions = {
  launchOptions: { args: ["--use-gl=swiftshader", "--ignore-gpu-blocklist"] },
};

export default defineConfig({
  testDir: "./tests",
  outputDir: process.env.AUDIT_ARTIFACTS || "../../evidence/final-browser-artifacts",
  workers: 1,
  // Em execuções longas os motores headless podem derrubar o renderer ou
  // perder o contexto WebGL (limitação de engine, não do produto). Uma nova
  // tentativa isola esse ruído; regressões determinísticas falham nas duas.
  retries: 1,
  timeout: 45000,
  use: { baseURL: process.env.AUDIT_URL || "http://127.0.0.1:8765", trace: "retain-on-failure" },
  reporter: [["list"], ["json", { outputFile: process.env.AUDIT_REPORT || "../../evidence/browser-tests.json" }]],
  projects: [
    { name: "chromium", use: { browserName: "chromium", ...chromiumLaunchOptions } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "chrome", use: { browserName: "chromium", channel: "chrome", ...chromiumLaunchOptions } },
    { name: "msedge", use: { browserName: "chromium", channel: "msedge", ...chromiumLaunchOptions } },
  ],
});
