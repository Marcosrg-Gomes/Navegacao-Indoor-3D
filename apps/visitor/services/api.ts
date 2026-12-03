/**
 * Cliente HTTP oficial do aplicativo do visitante (`apps/visitor`).
 *
 * Responsável por:
 * - Resolver a URL base da API considerando variáveis de ambiente (`EXPO_PUBLIC_API_URL`,
 *   `VISITOR_URL`, `AUDIT_URL`), `expoConfig.extra.apiUrl`, `hostUri` em dev nativo
 *   e `window.location.origin` no build web servido junto com o backend.
 * - Executar chamadas `fetch` com timeout fixo de 10 s (`REQUEST_TIMEOUT_MS`),
 *   retry automático (até 2 tentativas com backoff de 1 s e 2 s) apenas para `GET`
 *   em falhas transitórias de rede ou timeout, e tipagem uniforme via `ApiError`.
 * - Enfileirar e enviar diagnósticos anônimos de falha (`POST /api/diagnostics/events`)
 *   com limitação de taxa (throttle de 30 s por par `tipo:codigo`) e timeout de 3 s.
 */
import Constants from "expo-constants";
import { Platform } from "react-native";
import type {
  GraphResponse,
  Loja,
  Piso,
  QRCodeResolveResponse,
  RotaResponse,
  Shopping,
} from "@/types";

/** Tempo máximo de espera por resposta de requisição HTTP da API (10 segundos). */
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Erro padronizado lançado pelo cliente da API para falhas HTTP, respostas JSON
 * inválidas, timeouts ou indisponibilidade de rede.
 */
export class ApiError extends Error {
  /**
   * @param message - Mensagem amigável em português para exibição ao visitante.
   * @param status - Código HTTP retornado pelo servidor (quando houver resposta).
   * @param code - Código semântico extraído do header `X-Error-Code` ou interno (`RESPOSTA_INVALIDA`).
   */
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Determina a URL raiz da API conforme o ambiente de execução (variáveis de
 * ambiente, metadados Expo em dispositivos físicos ou origem da página no web).
 */
function getBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return normalizarBaseUrl(fromEnv);

  const fromVisitor = process.env.VISITOR_URL || process.env.AUDIT_URL;
  if (fromVisitor) return normalizarBaseUrl(fromVisitor);

  const fromExtra = Constants.expoConfig?.extra?.apiUrl as string | undefined;
  if (fromExtra) return normalizarBaseUrl(fromExtra);

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) return `http://${hostUri.split(":")[0]}:8000`;

  // No navegador (CI e producao), o visitante e servido pelo mesmo mini_server
  // que expoe a API, entao a origem da pagina e a base URL da API.
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }

  return "http://localhost:8000";
}

/** Remove barras finais redundantes e o sufixo `/api` para padronizar `BASE_URL`. */
function normalizarBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "").replace(/\/api$/, "");
}

const BASE_URL = getBaseUrl();

/** Categoria funcional da falha reportada ao endpoint de telemetria diagnóstica. */
type FailureType = "rota" | "qr" | "mapa_2d" | "mapa_3d";
/** Motivo técnico classificado para o evento de diagnóstico. */
type FailureCode = "rede" | "timeout" | "resposta_invalida" | "indisponivel" | "sem_rota";
/** Fila em memória deduplicada por `${tipo}:${codigo}` aguardando envio ao backend. */
const pendingDiagnostics = new Map<string, { tipo: FailureType; codigo: FailureCode }>();
/** Registro temporal do último envio por chave, usado para aplicar throttle de 30 s. */
const lastDiagnostic = new Map<string, number>();
/** Trava de concorrência para evitar múltiplos envios simultâneos da fila. */
let sendingDiagnostics = false;

/**
 * Drena a fila `pendingDiagnostics` enviando cada evento para
 * `POST /api/diagnostics/events` com timeout curto de 3 s. Interrompe o envio
 * ao primeiro erro para tentar novamente quando a conectividade voltar.
 */
async function flushDiagnostics() {
  if (sendingDiagnostics || pendingDiagnostics.size === 0) return;
  sendingDiagnostics = true;
  try {
    for (const [key, event] of pendingDiagnostics) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      try {
        const response = await fetch(`${BASE_URL}/api/diagnostics/events`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(event), signal: controller.signal,
        });
        if (!response.ok) break;
        pendingDiagnostics.delete(key);
      } catch { break; } finally { clearTimeout(timeout); }
    }
  } finally { sendingDiagnostics = false; }
}

/**
 * Enfileira um evento de diagnóstico com limitação de taxa (mínimo 30 s entre
 * ocorrências idênticas `tipo:codigo`) e dispara o envio em segundo plano.
 *
 * @param tipo - Fluxo afetado (`"rota"`, `"qr"`, `"mapa_2d"` ou `"mapa_3d"`).
 * @param codigo - Classificação da falha ocorrida.
 */
export function reportDiagnostic(tipo: FailureType, codigo: FailureCode) {
  const key = `${tipo}:${codigo}`;
  if (Date.now() - (lastDiagnostic.get(key) || 0) < 30_000) return;
  lastDiagnostic.set(key, Date.now());
  pendingDiagnostics.set(key, { tipo, codigo });
  void flushDiagnostics();
}

/** Extrai mensagem legível do campo `detail` de respostas de erro FastAPI/Pydantic. */
function detailMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) =>
        typeof item === "object" && item && "msg" in item
          ? String((item as { msg: string }).msg)
          : String(item)
      )
      .join("; ");
  }
  return fallback;
}

/** Faz parse seguro de JSON, retornando `null` em corpo vazio ou malformado. */
function parseJson(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Classifica apenas falhas transitórias de rede reconhecidas como candidatos a retry.
 * Erros de programação (TypeError de acesso a propriedade indefinida, ReferenceError, etc.)
 * NÃO são considerados falhas de rede e não devem ser repetidos.
 *
 * @param signalAborted - verdadeiro quando o AbortController interno foi abortado por timeout (10s).
 */
function isTransientNetworkError(error: unknown, signalAborted: boolean): boolean {
  // Timeout interno do AbortController — falha transitória reconhecida.
  if (signalAborted) return true;

  if (error instanceof TypeError) {
    const message = (error as Error).message?.toLowerCase() ?? "";
    // Padrões de erro de rede do fetch em navegadores e React Native:
    // "Failed to fetch", "Network request failed", "net::ERR_INTERNET_DISCONNECTED", etc.
    return (
      message.includes("failed to fetch") ||
      message.includes("network") ||
      message.includes("net::") ||
      message.includes("connection")
    );
  }

  // Outros erros (programação, parse, etc.) não são falhas transitórias de rede.
  return false;
}

/**
 * Executa uma requisição HTTP contra `${BASE_URL}/api${path}` com timeout de 10 s,
 * retries exponenciais curtos (`1 s`, `2 s`) apenas para `GET` em falhas de rede,
 * drenagem da fila diagnóstica após sucesso e conversão de falhas em `ApiError`.
 *
 * @param path - Caminho relativo sob `/api` (ex.: `"/shoppings"`).
 * @param init - Opções opcionais do `fetch`.
 * @returns Dados tipados decodificados da resposta JSON.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }

  const isGet = !init?.method || init.method === "GET";
  const maxRetries = isGet ? 2 : 0;
  const retryDelays = [1000, 2000];

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt - 1]));
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(`${BASE_URL}/api${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const text = await res.text();
      const data = parseJson(text);

      if (!res.ok) {
        const detail =
          typeof data === "object" && data !== null && "detail" in data
            ? (data as { detail?: unknown }).detail
            : undefined;
        throw new ApiError(
          detailMessage(detail, res.statusText || "Erro na API"),
          res.status,
          res.headers.get("X-Error-Code") || undefined
        );
      }

      if (data === null && res.status !== 204) {
        throw new ApiError("A API retornou uma resposta inválida.", res.status, "RESPOSTA_INVALIDA");
      }

      void flushDiagnostics();
      return data as T;
    } catch (error) {
      clearTimeout(timeout);
      lastError = error;

      const isTransient = isTransientNetworkError(error, controller.signal.aborted);

      // Repete apenas requisições GET idempotentes em falha de rede ou timeout.
      // Não repete erros HTTP (4xx/5xx) nem operações com efeitos colaterais.
      if (attempt < maxRetries && isGet && isTransient) {
        continue;
      }

      const tipo: FailureType = path.startsWith("/qr-codes/") ? "qr" : path.startsWith("/routes") ? "rota" : path.endsWith("/scene") ? "mapa_3d" : "mapa_2d";
      if (!(error instanceof ApiError)) {
        if (isTransient) {
          reportDiagnostic(tipo, controller.signal.aborted ? "timeout" : "rede");
        }
      } else if (error.code === "RESPOSTA_INVALIDA") {
        reportDiagnostic(tipo, "resposta_invalida");
      }
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted) {
        throw new ApiError(
          "A conexão demorou demais. Verifique a rede e tente novamente."
        );
      }
      throw new ApiError(
        "Não foi possível conectar ao servidor. Verifique a rede e tente novamente."
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError;
}

/** Retorna a URL base resolvida da API (sem sufixo `/api`). */
export function getApiBaseUrl(): string {
  return BASE_URL;
}

/** Converte caminhos de upload como `/static/plantas/...` em uma URL utilizável no app. */
export function getAssetUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const value = url.trim();
  if (!value) return undefined;
  if (/^(?:https?:|data:|file:|blob:)/i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;
  return `${BASE_URL}/${value.replace(/^\/+/, "")}`;
}

/** Aceita token puro, URL do QR ou deep link com `token` na query string. */
export function extractQrToken(value: string): string {
  const scanned = value.trim();
  if (!scanned) throw new ApiError("O QR Code lido não contém um token.");

  try {
    const url = new URL(scanned);
    const token =
      url.searchParams.get("token") ??
      url.searchParams.get("qr_token") ??
      url.searchParams.get("qr");
    if (token?.trim()) return token.trim();

    const match = url.pathname.match(/\/(?:api\/)?qr-codes\/([^/]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]);
  } catch {
    // Um token simples não é uma URL — esse é o formato mais comum do MVP.
  }

  return scanned;
}

/** Lista todos os shoppings ativos disponíveis (`GET /api/shoppings`). */
export function listShoppings() {
  return request<Shopping[]>("/shoppings");
}

/** Obtém os detalhes de um shopping específico (`GET /api/shoppings/{id}`). */
export function getShopping(id: number) {
  return request<Shopping>(`/shoppings/${id}`);
}

/** Lista os pisos ativos de um shopping (`GET /api/shoppings/{shoppingId}/floors`). */
export function listFloors(shoppingId: number) {
  return request<Piso[]>(`/shoppings/${shoppingId}/floors`);
}

/** Carrega os nós, arestas e conexões entre pisos de um pavimento (`GET /api/floors/{pisoId}/graph`). */
export function getFloorGraph(pisoId: number) {
  return request<GraphResponse>(`/floors/${pisoId}/graph`);
}

/**
 * Consulta pontos de interesse (lojas e serviços) filtrando opcionalmente por
 * texto (`q`), categoria, shopping ou piso (`GET /api/pois`).
 */
export function listPois(params?: {
  q?: string;
  categoria_id?: number;
  shopping_id?: number;
  piso_id?: number;
}) {
  const search = new URLSearchParams();
  if (params?.q) search.set("q", params.q);
  if (params?.categoria_id !== undefined) {
    search.set("categoria_id", String(params.categoria_id));
  }
  if (params?.shopping_id !== undefined) {
    search.set("shopping_id", String(params.shopping_id));
  }
  if (params?.piso_id !== undefined) search.set("piso_id", String(params.piso_id));
  const qs = search.toString();
  return request<Loja[]>(`/pois${qs ? `?${qs}` : ""}`);
}

/** Obtém os detalhes atualizados de uma loja/POI pelo ID (`GET /api/pois/{id}`). */
export function getPoi(id: number) {
  return request<Loja>(`/pois/${id}`);
}

/**
 * Extrai o token de um QR Code lido ou digitado e resolve o nó correspondente
 * na API (`GET /api/qr-codes/{token}`).
 */
export function resolveQrCode(scannedValue: string) {
  const token = extractQrToken(scannedValue);
  return request<QRCodeResolveResponse>(`/qr-codes/${encodeURIComponent(token)}`);
}

/**
 * Solicita o cálculo oficial de rota entre dois nós (`POST /api/routes`).
 *
 * @param origemNoId - ID do nó de partida confirmado.
 * @param destinoNoId - ID do nó de destino.
 * @param acessivel - Quando `true`, evita escadas e escadas rolantes.
 * @param confirmarIndisponivel - Permite traçar rota até loja fechada/em manutenção após ciência do usuário.
 */
export function calculateRoute(origemNoId: number, destinoNoId: number, acessivel = false, confirmarIndisponivel = false) {
  return request<RotaResponse>("/routes", {
    method: "POST",
    body: JSON.stringify({
      origem_no_id: origemNoId,
      destino_no_id: destinoNoId,
      acessivel,
      confirmar_indisponivel: confirmarIndisponivel,
    }),
  });
}

/** Carrega os metadados da cena 3D publicada do shopping (`GET /api/shoppings/{shoppingId}/scene`). */
export function getScene(shoppingId: number) {
  return request<import("../types/scene").Scene>(`/shoppings/${shoppingId}/scene`);
}

/**
 * Consulta o mapa de distâncias em metros a partir de `originId` até todos os nós
 * alcançáveis (`GET /api/routes/distances?origem_no_id=...&acessivel=...`).
 */
export function getRouteDistances(originId: number, acessivel: boolean) {
  return request<Record<string, number>>(`/routes/distances?origem_no_id=${originId}&acessivel=${acessivel}`);
}

/**
 * Consulta a revisão atual do grafo e o status ativo do shopping
 * (`GET /api/shoppings/{shoppingId}/navigation-state`), usada no polling de 2 s.
 */
export function getNavigationState(shoppingId: number) {
  return request<{ revisao: string; ativo: boolean }>(`/shoppings/${shoppingId}/navigation-state`);
}
