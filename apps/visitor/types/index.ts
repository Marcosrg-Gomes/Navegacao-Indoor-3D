/**
 * Contrato de tipos de domínio do aplicativo do visitante (`apps/visitor`).
 *
 * Centraliza as estruturas recebidas da API FastAPI (`/api/shoppings`, `/floors`,
 * `/graph`, `/pois`, `/qr-codes`, `/routes`) e utilitários puros para normalização
 * de coordenadas, classificação de nós e verificação de status operacional de lojas.
 */

/** Representa um shopping cadastrado e disponível para navegação indoor. */
export type Shopping = {
  codigo: string;
  id: number;
  nome: string;
  endereco?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  ativo: boolean;
};

/** Representa um pavimento (piso) pertencente a um shopping, com planta 2D opcional. */
export type Piso = {
  codigo: string;
  id: number;
  shopping_id: number;
  nome: string;
  nivel: number;
  imagem_planta_url?: string | null;
  largura_metros?: number | null;
  altura_metros?: number | null;
  ativo: boolean;
};

/** Valores aceitos pelo enum `No.tipo` da API. */
export const TIPOS_NO = [
  "corredor",
  "loja",
  "entrada",
  "escada",
  "escada_rolante",
  "elevador",
  "banheiro",
  "saida",
] as const;

/** União literal dos tipos válidos de nó no grafo de navegação. */
export type TipoNo = (typeof TIPOS_NO)[number];

/**
 * Type guard que verifica se uma string corresponde a um `TipoNo` válido da API.
 *
 * @param value - Valor textual recebido de uma resposta ou filtro.
 * @returns `true` quando o valor pertence a `TIPOS_NO`.
 */
export function isTipoNo(value: string): value is TipoNo {
  return (TIPOS_NO as readonly string[]).includes(value);
}

/**
 * Nó do grafo espacial de um piso.
 * `coord_x` e `coord_y` são coordenadas normalizadas no intervalo `[0, 1]`.
 */
export type No = {
  codigo: string;
  id: number;
  piso_id: number;
  coord_x: number;
  coord_y: number;
  tipo: TipoNo;
  nome?: string | null;
  ativo: boolean;
};

/**
 * Aresta ligando dois nós do grafo de caminhamento.
 * `acessivel = true` indica trecho livre de barreiras (ex.: sem escadas).
 */
export type Aresta = {
  id: number;
  no_origem_id: number;
  no_destino_id: number;
  distancia?: number | null;
  bidirecional: boolean;
  acessivel: boolean;
  ativa: boolean;
};

/**
 * Ponto de Interesse (loja ou serviço) vinculado a um nó do grafo (`no_id`).
 * Distingue cadastro ativo (`ativo`) da disponibilidade momentânea (`status_operacional`).
 */
export type Loja = {
  codigo: string;
  id: number;
  no_id: number;
  nome: string;
  descricao?: string | null;
  categoria_id?: number | null;
  horario_funcionamento?: string | null;
  horario_resumo?: string | null;
  aberto_agora?: boolean | null;
  telefone?: string | null;
  logo_url?: string | null;
  /** Situação temporária de atendimento, distinta do soft-delete `ativo`. */
  status_operacional: StatusOperacional;
  ativo: boolean;
  categoria_nome?: string | null;
};

/** Estado operacional exibido ao visitante na busca, diretório e cartão de destino. */
export type StatusOperacional = "aberto" | "fechado" | "manutencao";

/** Rótulos legíveis em português para cada `StatusOperacional`. */
export const STATUS_OPERACIONAL_LABEL: Record<StatusOperacional, string> = {
  aberto: "Aberto",
  fechado: "Fechado",
  manutencao: "Em manutenção",
};

/**
 * Compatibilidade defensiva com dados cadastrados antes de `status_operacional`.
 * `ativo` continua significando ciclo de vida do cadastro, não disponibilidade.
 *
 * @param loja - Objeto de loja retornado pela API `/api/pois`.
 * @returns Estado operacional normalizado (`"aberto"`, `"fechado"` ou `"manutencao"`).
 */
export function getStatusOperacional(loja: Loja): StatusOperacional {
  if (loja.status_operacional === "aberto" && loja.aberto_agora === false) return "fechado";
  if (
    loja.status_operacional === "aberto" ||
    loja.status_operacional === "fechado" ||
    loja.status_operacional === "manutencao"
  ) {
    return loja.status_operacional;
  }
  return loja.ativo ? "aberto" : "fechado";
}

/**
 * Indica se o POI exige confirmação explícita do visitante antes de traçar rota,
 * pois não se encontra em atendimento normal (`"aberto"`).
 */
export function isPoiIndisponivel(loja: Loja): boolean {
  return getStatusOperacional(loja) !== "aberto";
}

/** Grafo completo de um piso retornado por `GET /api/floors/{id}/graph`. */
export type GraphResponse = {
  piso_id: number;
  piso_nome: string;
  nos: No[];
  arestas: Aresta[];
  conexoes_entre_pisos?: Record<string, number[]>;
};

/** Subconjunto mínimo de informações de um nó dentro da sequência de uma rota calculada. */
export type NoRota = {
  id: number;
  coord_x: number;
  coord_y: number;
  tipo: TipoNo;
  nome?: string | null;
  piso_id: number;
};

/** Resposta de `POST /api/routes` com a sequência oficial de nós, etapas e revisão do grafo. */
export type RotaResponse = {
  sucesso: boolean;
  nos: NoRota[];
  distancia_total_metros: number;
  instrucoes: string[];
  etapas?: EtapaRota[];
  resumo?: { metros_corredor: number; elevadores: number; escadas: number; minutos_estimados: number };
  revisao: string;
};

/** Passo detalhado de uma rota, usado na lista de instruções e na trilha de simulação. */
export type EtapaRota = {
  /** Peso da aresta usado pela API. Obrigatório para simular, opcional em respostas antigas. */
  distancia_exata_metros?: number;
  distancia_metros?: number;
  referencia?: string | null;
  referencia_no_id?: number | null;
  texto: string;
  tipo: "inicio" | "caminho" | "troca_piso" | "chegada";
  no_origem_id: number;
  no_destino_id: number;
  piso_origem_id: number;
  piso_destino_id: number;
};

/** Resposta da resolução de um token de QR Code via `GET /api/qr-codes/{token}`. */
export type QRCodeResolveResponse = {
  qr_code: { id: number; no_id: number; token: string; ativo: boolean };
  no: No;
};

/** Paleta de cores associada a cada `TipoNo` no mapa 2D e legendas. */
export const TIPO_NO_COR: Record<TipoNo, string> = {
  corredor: "#7dd3c7",
  loja: "#e8a54b",
  entrada: "#6ea8fe",
  escada: "#c4b5fd",
  escada_rolante: "#a78bfa",
  elevador: "#f0abfc",
  banheiro: "#86efac",
  saida: "#fda4af",
};

/** Rótulos em português para exibição de tipos de nó na interface e acessibilidade. */
export const TIPO_NO_LABEL: Record<TipoNo, string> = {
  corredor: "Corredor",
  loja: "Loja",
  entrada: "Entrada",
  escada: "Escada",
  escada_rolante: "Escada rolante",
  elevador: "Elevador",
  banheiro: "Banheiro",
  saida: "Saída",
};

/**
 * Devolve o rótulo amigável de um tipo de nó, com fallback seguro para valores desconhecidos.
 *
 * @param tipo - Tipo do nó vindo da API.
 * @returns Nome legível em português.
 */
export function getTipoNoLabel(tipo: TipoNo | string): string {
  return isTipoNo(tipo) ? TIPO_NO_LABEL[tipo] : "Tipo não reconhecido";
}

/** Mantém a renderização dentro do mapa mesmo se uma resposta inválida escapar da API. */
export function coordenadaNormalizada(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  return Math.min(1, Math.max(0, valor));
}
