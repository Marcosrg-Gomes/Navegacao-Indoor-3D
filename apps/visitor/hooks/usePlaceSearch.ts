import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getFloorGraph, listFloors, listPois } from "@/services/api";
import { useNavigation } from "@/context/NavigationContext";
import { TIPO_NO_LABEL, type Loja, type No } from "@/types";

/**
 * Item de busca compartilhado entre o Explorar (SearchBar) e o seletor de
 * origem (OrientationPicker). Reúne lojas e entradas/saídas com os mesmos
 * campos exibidos nos dois fluxos.
 */
export type PlaceSearchItem =
  | {
      kind: "loja";
      id: string;
      loja: Loja;
      node: No | null;
      name: string;
      subtitle: string;
      floorName?: string;
      nodeId: number;
    }
  | {
      kind: "node";
      id: string;
      node: No;
      name: string;
      subtitle: string;
      floorName?: string;
      nodeId: number;
    };

export const normalizeSearchText = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Cache dos nós por shopping/pisos: a busca e as entradas padrão usam a mesma lista. */
const nodesCache = new Map<string, Promise<No[]>>();

function loadShoppingNodes(
  key: string,
  shoppingId: number | undefined,
  floors: { id: number }[],
  currentNodes: No[] | undefined
): Promise<No[]> {
  const cached = nodesCache.get(key);
  if (cached) return cached;
  const promise = (async () => {
    let activeFloors = floors;
    if (!activeFloors.length && shoppingId !== undefined) {
      activeFloors = await listFloors(shoppingId).catch(() => []);
    }
    if (!activeFloors.length) return currentNodes ?? [];
    const graphs = await Promise.all(activeFloors.map((floor) => getFloorGraph(floor.id).catch(() => null)));
    return graphs.flatMap((graph) => graph?.nos ?? []);
  })();
  nodesCache.set(key, promise);
  promise.catch(() => nodesCache.delete(key));
  return promise;
}

type UsePlaceSearchOptions = {
  /** Limita os resultados ao shopping da origem, conforme RN04. */
  shoppingId?: number;
  /** Evita carregar as entradas quando o seletor está fechado. */
  active?: boolean;
  debounceMs?: number;
};

/**
 * Busca incremental por lojas, entradas e categorias, com debounce e proteção
 * contra respostas fora de ordem. Fonte única da lógica de pesquisa do app.
 */
export function usePlaceSearch({ shoppingId, active = true, debounceMs = 250 }: UsePlaceSearchOptions = {}) {
  const nav = useNavigation();
  const [query, setQueryState] = useState("");
  const [results, setResults] = useState<PlaceSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nodes, setNodes] = useState<No[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);
  const selectionRef = useRef<string | null>(null);
  const nodesRef = useRef<No[]>([]);
  nodesRef.current = nodes;

  const floorNameById = useMemo(() => new Map(nav.floors.map((floor) => [floor.id, floor.nome])), [nav.floors]);
  const nodesKey = `${shoppingId ?? "?"}:${nav.floors.map((floor) => floor.id).join(",")}`;

  useEffect(() => {
    if (!active) return;
    let live = true;
    void loadShoppingNodes(nodesKey, shoppingId, nav.floors, nav.graph?.nos)
      .then((list) => {
        if (live) setNodes(list);
      })
      .catch(() => {
        if (live) setNodes(nav.graph?.nos ?? []);
      });
    return () => {
      live = false;
    };
  }, [active, nodesKey, shoppingId, nav.floors, nav.graph]);

  const toNodeItem = useCallback(
    (node: No): PlaceSearchItem => ({
      kind: "node",
      id: `node-${node.id}`,
      node,
      name: node.nome || TIPO_NO_LABEL[node.tipo],
      subtitle: TIPO_NO_LABEL[node.tipo],
      floorName: floorNameById.get(node.piso_id),
      nodeId: node.id,
    }),
    [floorNameById]
  );

  /** Entradas e saídas ativas, usadas como sugestões iniciais do seletor de origem. */
  const entryItems = useMemo(
    () =>
      nodes
        .filter((node) => node.ativo && (node.tipo === "entrada" || node.tipo === "saida"))
        .map(toNodeItem)
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [nodes, toNodeItem]
  );

  const search = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (selectionRef.current === text) return;
      if (trimmed.length < 1) {
        setLoading(false);
        setResults([]);
        setOpen(false);
        setError(null);
        return;
      }

      const requestId = ++requestIdRef.current;
      setLoading(true);
      setError(null);
      setOpen(true);
      try {
        const [poisData, allNodes] = await Promise.all([
          listPois({
            q: trimmed,
            ...(shoppingId !== undefined ? { shopping_id: shoppingId } : {}),
          }),
          loadShoppingNodes(nodesKey, shoppingId, nav.floors, nav.graph?.nos).catch(() => nodesRef.current),
        ]);
        if (requestId !== requestIdRef.current) return;

        setNodes(allNodes);
        const nodeById = new Map(allNodes.map((node) => [node.id, node]));
        const poiItems: PlaceSearchItem[] = poisData.map((loja) => {
          const node = nodeById.get(loja.no_id) ?? nav.graph?.nos.find((item) => item.id === loja.no_id) ?? null;
          return {
            kind: "loja",
            id: `loja-${loja.id}`,
            loja,
            node,
            name: loja.nome,
            subtitle: loja.categoria_nome || "Loja",
            floorName: node ? floorNameById.get(node.piso_id) : undefined,
            nodeId: loja.no_id,
          };
        });

        const normQuery = normalizeSearchText(trimmed);
        const matchingEntries: PlaceSearchItem[] = allNodes
          .filter(
            (node) =>
              node.ativo &&
              (node.tipo === "entrada" || node.tipo === "saida") &&
              (normalizeSearchText(node.nome || "").includes(normQuery) ||
                normalizeSearchText(node.codigo || "").includes(normQuery) ||
                normalizeSearchText(TIPO_NO_LABEL[node.tipo] || "").includes(normQuery))
          )
          .map(toNodeItem);

        setResults([...poiItems, ...matchingEntries]);
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setResults([]);
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível conectar ao servidor. Verifique a rede e tente novamente."
        );
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    },
    [shoppingId, nodesKey, nav.floors, nav.graph, floorNameById, toNodeItem]
  );

  useEffect(() => {
    if (!active) return;
    requestIdRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void search(query);
    }, debounceMs);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query, search, active, debounceMs]);

  const setQuery = useCallback((value: string) => {
    selectionRef.current = null;
    setQueryState(value);
  }, []);

  /** Evita reabrir a busca com o nome que o usuário acabou de escolher. */
  const markSelected = useCallback((item: PlaceSearchItem) => {
    selectionRef.current = item.name;
    requestIdRef.current += 1;
    setLoading(false);
    setQueryState(item.name);
    setOpen(false);
  }, []);

  const clear = useCallback(() => {
    selectionRef.current = null;
    requestIdRef.current += 1;
    setQueryState("");
    setResults([]);
    setOpen(false);
    setError(null);
    setLoading(false);
  }, []);

  const retry = useCallback(() => {
    selectionRef.current = null;
    void search(query);
  }, [search, query]);

  return {
    query,
    setQuery,
    results,
    entryItems,
    loading,
    error,
    open,
    retry,
    clear,
    markSelected,
  };
}
