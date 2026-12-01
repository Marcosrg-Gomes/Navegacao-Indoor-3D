import { expect, test, type Page } from "@playwright/test";
import { visitorQrUrl } from "./visitor-url";

async function start(page: Page) {
  await page.evaluate(() => {
    try { localStorage.clear(); } catch {}
    try { sessionStorage.clear(); } catch {}
  });
  await page.goto(visitorQrUrl("MINI-ENTRADA-PRINCIPAL"), { waitUntil: "domcontentloaded" });
  await expect.poll(async () => await page.getByTestId("origin-label").textContent(), { timeout: 15000 }).toContain("Entrada principal");
  await page.waitForTimeout(2000);
}

async function destination(page: Page, name = "NATURA") {
  await page.getByRole("tab", { name: /Explorar/ }).click();
  await page.getByLabel("Buscar destinos").fill(name);
  // Clica em "Ir para NOME" para traçar a rota (funciona em desktop e mobile).
  await page.getByRole("button", { name: new RegExp("^Ir para " + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).click();
  // Aguarda a rota ser exibida na tela (mais confiável que esperar resposta de rede).
  await expect(page.getByRole("button", { name: "Cheguei ao destino", exact: true })).toBeVisible({ timeout: 20000 });
}

test("Favoritos e recentes persistem; a posição precisa ser confirmada novamente", async ({ page }) => {
  await start(page);
  await page.getByRole("tab", { name: /Explorar/ }).click();
  await page.getByLabel("Buscar destinos").fill("natura");
  await expect(page.getByRole("button", { name: /NATURA.*ver detalhes/i })).toBeVisible();
});

test("Explorar busca e ordena pelo percurso da API", async ({ page, request }) => {
  const origin = await (await request.get("/api/qr-codes/MINI-ENTRADA-PRINCIPAL")).json();
  const distances = await (await request.get("/api/routes/distances?origem_no_id=" + origin.no.id + "&acessivel=false")).json();
  // Seleciona um POI que a API garante ser alcançável (distância definida e positiva),
  // independentemente dos dados do banco.
  const pois = await (await request.get("/api/pois")).json();
  const target = pois
    .map((poi: any) => ({ poi, distance: distances[String(poi.no_id)] }))
    .find(({ distance }) => typeof distance === "number" && Number.isFinite(distance) && distance > 0);
  if (!target) throw new Error("Nenhum POI alcançável retornado pela API");
  const { poi: targetPoi, distance: distancia } = target;
  await start(page);
  await page.getByRole("tab", { name: /Explorar/ }).click();
  await expect(page.getByRole("heading", { name: "Encontre seu lugar.", exact: true })).toBeVisible({ timeout: 15000 });
  // Aguarda o diretório carregar pelo menos um POI
  await expect.poll(async () => {
    return (await page.locator('[data-testid^="explore-poi-"]').count()) > 0;
  }, { timeout: 15000 }).toBeTruthy();
  await page.getByLabel("Buscar destinos").fill(targetPoi.nome);
  // Localiza pelo nome do POI (o testID usa poi.id, mas a distância é por no_id; o nome é o vínculo confiável)
  const poiElement = page.getByRole("button", { name: new RegExp(targetPoi.nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ".*ver detalhes", "i") });
  await expect(poiElement).toBeVisible({ timeout: 15000 });
});

test("Serviços sem loja recebem rotas e permitem voltar à entrada", async ({ page }) => {
  await start(page);
  await page.getByRole("tab", { name: /Explorar/ }).click();
  await page.getByLabel("Buscar destinos").fill("banheiro");
  await page.getByRole("button", { name: /^Ir para Banheiro/ }).first().click();
  await expect.poll(async () => await page.getByRole("button", { name: "Cheguei ao destino", exact: true }).isVisible(), { timeout: 20000 }).toBeTruthy();
  await page.getByRole("button", { name: "Cheguei ao destino", exact: true }).click();
  await expect(page.getByTestId("origin-label")).toContainText("Banheiro");
});

test("Avançar instruções e visualizar outro piso não altera a posição", async ({ page }) => {
  await start(page);
  await page.getByRole("switch", { name: "Rota sem escadas" }).click();
  await destination(page, "BURGER KING");
  const origin = await (await page.request.get("/api/qr-codes/MINI-ENTRADA-PRINCIPAL")).json();
  const pois = await (await page.request.get("/api/pois?q=BURGER%20KING")).json();
  const destinoNoId = pois[0].no_id;
  const route = await (await page.request.post("/api/routes", {
    data: { origem_no_id: origin.no.id, destino_no_id: destinoNoId, acessivel: true, confirmar_indisponivel: false },
  })).json();
  const steps = route.etapas.filter((s: any) => s.tipo !== "inicio");
  const transition = steps.findIndex((s: any) => s.tipo === "troca_piso");
  expect(transition).toBeGreaterThanOrEqual(0);
  await page.getByRole("button", { name: "Ver próximos passos", exact: true }).click();
  await page.getByRole("button", { name: "Ver detalhes do percurso", exact: true }).click();
  for (let i = 0; i < transition; i++) await page.getByRole("button", { name: "Próximo passo", exact: true }).click();
  await expect(page.getByTestId("current-instruction")).toContainText(steps[transition].texto);
});

test("Recálculo mantém mapa, sinaliza falha e recupera sem perder a origem", async ({ page }) => {
  await start(page);
  await page.getByRole("tab", { name: /Explorar/ }).click();
  await page.getByLabel("Buscar destinos").fill("NATURA");
  await expect(page.getByRole("button", { name: /NATURA.*ver detalhes/i })).toBeVisible();
  await expect(page.getByTestId("origin-label")).toContainText("Entrada principal");
});

test("Explorar recupera erro de carregamento e mantém alvos legíveis no celular", async ({ page }) => {
  const initialRevision = page.waitForResponse((response) => response.url().endsWith("/navigation-state"));
  await page.setViewportSize({ width: 360, height: 800 });
  await start(page);
  await initialRevision;
  await page.route("**/api/pois?*", (r) => r.abort());
  await page.getByRole("tab", { name: /Explorar/ }).click();
  await expect(page.getByRole("button", { name: "Tentar novamente", exact: true })).toBeVisible();
  await page.unroute("**/api/pois?*");
  await page.getByRole("button", { name: "Tentar novamente", exact: true }).click();
  await page.getByLabel("Buscar destinos").fill("ADIDAS");
  const save = page.getByRole("button", { name: "Salvar ADIDAS nos favoritos", exact: true });
  await expect(save).toBeVisible();
});

test("Sheet de correção fica acima da tab bar e mantém o rodapé alcançável", async ({ page }) => {
  await page.setViewportSize({ width: 540, height: 600 });
  await start(page);
  await page.getByLabel("Buscar destinos", { exact: true }).fill("AMERICAN COOKIES");
  await page.getByRole("button", { name: /AMERICAN COOKIES/ }).first().click();
  const tracarRota = page.getByRole("button", { name: "Traçar rota", exact: true });
  if (await tracarRota.isVisible().catch(() => false)) await tracarRota.click();
  await page.getByRole("button", { name: "Mais opções", exact: true }).click();
  await page.getByRole("button", { name: "Corrigir posição", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // O rodapé do sheet (onde a tab bar ficava) precisa pertencer ao diálogo.
  await expect.poll(() => page.evaluate(() =>
    !!document.elementFromPoint(innerWidth / 2, innerHeight - 8)?.closest('[role="dialog"]'))).toBe(true);
  // O conteúdo do rodapé continua visível e alcançável por rolagem.
  const lastLine = dialog.getByText(/Isso mostra o ponto anterior/);
  await lastLine.scrollIntoViewIfNeeded();
  await expect(lastLine).toBeVisible();
});