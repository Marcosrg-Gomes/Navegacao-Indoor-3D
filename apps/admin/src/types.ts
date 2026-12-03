/**
 * @file src/types.ts
 * @description Definições de tipos TypeScript e constantes visuais de domínio do Painel Administrativo.
 *
 * Responsabilidades:
 * - Espelha os contratos retornados pela API administrativa FastAPI para Shoppings, Pisos, Nós,
 *   Arestas, Categorias, Lojas, QR Codes e Relatórios de Validação do Grafo.
 * - Centraliza listas e mapas de tradução/cor para tipos de nós (`TIPOS_NO`, `TIPO_NO_LABEL`,
 *   `TIPO_NO_COR`) e status operacional das lojas (`STATUS_OPERACIONAL_LABEL`).
 *
 * Rotas/Abas: Consumido por todas as páginas e componentes do painel.
 * Chamadas de API: Nenhuma (módulo puramente declarativo).
 */

/** Centro comercial cadastrado no sistema de navegação indoor. */
export type Shopping = {
  codigo: string;
  id: number;
  nome: string;
  endereco?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  ativo: boolean;
  criado_em: string;
  atualizado_em?: string | null;
};

/** Andar/pavimento pertencente a um shopping, com dimensões métricas usadas no cálculo de distância. */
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
  criado_em: string;
  atualizado_em?: string | null;
};

/** Classificações semânticas suportadas para pontos (nós) no grafo de navegação. */
export type TipoNo = "corredor" | "loja" | "entrada" | "escada" | "escada_rolante" | "elevador" | "banheiro" | "saida";

/** Vértice do grafo de navegação posicionado em coordenadas normalizadas (0.0 a 1.0) sobre o piso. */
export type No = {
  codigo: string;
  id: number;
  piso_id: number;
  coord_x: number;
  coord_y: number;
  tipo: TipoNo | string;
  nome?: string | null;
  ativo: boolean;
  criado_em: string;
  atualizado_em?: string | null;
};

/** Ligação entre dois nós do grafo (pode conectar pisos diferentes do mesmo shopping). */
export type Aresta = {
  id: number;
  no_origem_id: number;
  no_destino_id: number;
  distancia?: number | null;
  bidirecional: boolean;
  acessivel: boolean;
  ativa: boolean;
  criado_em: string;
  atualizado_em?: string | null;
};

/** Agrupamento temático para classificação e filtragem de lojas/POIs. */
export type Categoria = {
  id: number;
  nome: string;
  icone?: string | null;
  criado_em: string;
};

/** Estado exibido ao visitante antes de iniciar uma rota para uma loja/POI. */
export type StatusOperacional = "aberto" | "fechado" | "manutencao";

/** Loja ou ponto de interesse (POI) associado obrigatoriamente a um nó do grafo. */
export type Loja = {
  codigo: string;
  id: number;
  no_id: number;
  nome: string;
  descricao?: string | null;
  categoria_id?: number | null;
  horario_funcionamento?: string | null;
  telefone?: string | null;
  logo_url?: string | null;
  status_operacional: StatusOperacional;
  ativo: boolean;
  criado_em: string;
  atualizado_em?: string | null;
  categoria_nome?: string | null;
};

/** Rótulos em português exibidos na UI para cada estado operacional de loja. */
export const STATUS_OPERACIONAL_LABEL: Record<StatusOperacional, string> = {
  aberto: "Aberto",
  fechado: "Fechado",
  manutencao: "Em manutenção",
};

/** Etiqueta de QR Code vinculada a um nó de origem para posicionamento do visitante. */
export type QRCode = {
  id: number;
  no_id: number;
  token: string;
  ativo: boolean;
  criado_em: string;
  atualizado_em?: string | null;
};

/** Categoria de inconsistência detectada pelo validador estrutural do grafo. */
export type ProblemaGrafo = {
  tipo: string;
  descricao: string;
  ids: number[];
};

/** Resultado agregado da validação de integridade do grafo (`/api/admin/graph/validate`). */
export type ValidacaoGrafo = {
  valido: boolean;
  problemas: ProblemaGrafo[];
};

/** Lista ordenada de tipos de nós disponíveis nos seletores do painel e do editor visual. */
export const TIPOS_NO: TipoNo[] = [
  "corredor",
  "loja",
  "entrada",
  "escada",
  "escada_rolante",
  "elevador",
  "banheiro",
  "saida",
];

/** Nomes legíveis exibidos para cada `TipoNo` em tabelas, filtros e formulários. */
export const TIPO_NO_LABEL: Record<string, string> = {
  corredor: "Corredor",
  loja: "Loja",
  entrada: "Entrada",
  escada: "Escada",
  escada_rolante: "Escada rolante",
  elevador: "Elevador",
  banheiro: "Banheiro",
  saida: "Saída",
};

/** Paleta de cores hexadecimais usada para distinguir visualmente cada tipo de nó no mapa/grafo. */
export const TIPO_NO_COR: Record<string, string> = {
  corredor: "#7dd3c7",
  loja: "#e8a54b",
  entrada: "#6ea8fe",
  escada: "#c4b5fd",
  escada_rolante: "#a78bfa",
  elevador: "#f0abfc",
  banheiro: "#86efac",
  saida: "#fda4af",
};
