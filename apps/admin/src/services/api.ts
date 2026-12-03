/**
 * @file src/services/api.ts
 * @description Camada central de comunicação HTTP, autenticação por chave e auditoria do Painel Admin.
 *
 * Responsabilidades:
 * - Gerencia a chave administrativa (`admin_api_key`) exclusivamente em `sessionStorage`, garantindo
 *   que a credencial seja descartada ao fechar a aba/navegador.
 * - Normaliza URLs relativas de assets retornadas pelo backend (`assetUrl`) para funcionarem sob `/admin/`.
 * - Envia automaticamente `X-API-Key` em todas as chamadas sob `/api/*`.
 * - Intercepta métodos de escrita (`POST`, `PUT`, `PATCH`, `DELETE`) para exigir e codificar via
 *   `encodeURIComponent` o cabeçalho `X-Audit-Reason` (3 a 240 caracteres) antes de atingir a API.
 * - Aplica timeout de 15 segundos com `AbortController` e traduz erros de validação FastAPI/Pydantic.
 *
 * Rotas/Abas: Utilizado por todas as páginas administrativas.
 * Chamadas de API: Executa requisições `fetch("/api" + path, ...)` para quaisquer endpoints passados.
 */

/** Chave fixa usada no `sessionStorage` para guardar o token de acesso administrativo na sessão atual. */
const KEY = "admin_api_key";

/**
 * Recupera a chave de API administrativa armazenada na sessão corrente do navegador.
 *
 * @returns A chave `X-API-Key` salva ou `null` caso o usuário não esteja autenticado.
 */
export function getApiKey(): string | null {
  return sessionStorage.getItem(KEY);
}

/**
 * Persiste a chave de API administrativa em `sessionStorage` após login ou tentativa de autenticação.
 *
 * @param key Credencial fornecida pelo administrador.
 */
export function setApiKey(key: string) {
  sessionStorage.setItem(KEY, key);
}

/**
 * Remove a chave de API administrativa da sessão (usado no logout ou quando a credencial falha).
 */
export function clearApiKey() {
  sessionStorage.removeItem(KEY);
}

/**
 * Normaliza caminhos retornados pelo backend para que uploads locais como
 * `static/plantas/piso.svg` também funcionem quando o painel está em /admin/.
 */
export function assetUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  const url = value.trim();
  if (!url) return undefined;
  if (/^(?:https?:|data:|blob:)/i.test(url)) return url;
  return url.startsWith("/") ? url : `/${url}`;
}

/**
 * Extrai uma mensagem legível a partir do campo `detail` retornado pelo FastAPI/Pydantic.
 *
 * @param detail String simples ou lista de erros de validação (`[{ msg: string }]`).
 * @param fallback Texto padrão quando o formato de `detail` não é reconhecido.
 */
function detailMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) =>
        typeof item === "object" && item && "msg" in item
          ? String(item.msg)
          : String(item)
      )
      .join("; ");
  }
  return fallback;
}

/**
 * Cliente HTTP para a API administrativa FastAPI.
 * Injeta automaticamente o cabeçalho X-API-Key armazenado na sessão.
 *
 * Regras de negócio aplicadas:
 * - Para mutações (`POST`, `PUT`, `PATCH`, `DELETE`) sem `X-Audit-Reason` explícito, solicita o
 *   motivo via `window.prompt`, valida comprimento entre 3 e 240 caracteres e envia codificado
 *   com `encodeURIComponent` (suporte seguro a acentuação em cabeçalhos HTTP).
 * - Define `Content-Type: application/json` automaticamente quando há `body` que não seja `FormData`.
 * - Trata HTTP `204 No Content` retornando `undefined` e aborta requisições que excedam 15s.
 */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  // Exige justificativa de auditoria em toda operação de escrita antes de disparar a requisição
  if (["POST", "PUT", "PATCH", "DELETE"].includes((init?.method || "GET").toUpperCase()) && !headers.has("X-Audit-Reason")) {
    const reason = window.prompt("Motivo da alteração (3 a 240 caracteres). Será registrado no histórico:");
    if (reason === null) throw new Error("Alteração cancelada.");
    if (reason.trim().length < 3 || reason.trim().length > 240) throw new Error("Informe um motivo com 3 a 240 caracteres.");
    // Codifica em URI para preservar caracteres Unicode/acentos no cabeçalho HTTP
    headers.set("X-Audit-Reason", encodeURIComponent(reason.trim()));
  }
  if (!headers.has("Content-Type") && init?.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const key = getApiKey();
  if (key) {
    headers.set("X-API-Key", key);
  }

  // Cancela automaticamente chamadas travadas após 15 segundos
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`/api${path}`, { ...init, headers, signal: controller.signal });
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : null; }
    catch { throw new Error("O servidor retornou uma resposta inválida."); }
    if (!res.ok) throw new Error(detailMessage(data?.detail, res.statusText || "Erro na API"));
    return data as T;
  } catch (err) {
    if (controller.signal.aborted) throw new Error("Tempo de conexão esgotado. Verifique a rede e tente novamente.");
    if (err instanceof TypeError) throw new Error("Não foi possível conectar ao servidor. Verifique a rede.");
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Faz upload multipart de arquivo para um endpoint da API.
 * Reutiliza `api<T>` para herdar autenticação (`X-API-Key`), motivo de auditoria e timeout.
 *
 * @param path Caminho relativo sob `/api` (ex.: `/admin/floors/1/upload-planta`).
 * @param file Arquivo selecionado pelo usuário.
 * @param fieldName Nome do campo multipart esperado pelo backend (padrão `"file"`).
 */
export async function uploadFile<T>(path: string, file: File, fieldName = "file"): Promise<T> {
  const formData = new FormData();
  formData.append(fieldName, file);

  return api<T>(path, { method: "POST", body: formData });
}
