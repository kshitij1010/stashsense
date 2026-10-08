import React, {
  PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { taruviDataProvider } from "../../providers/refineProviders";
import {
  addToCollection as apiAddToCollection,
  createCollection as apiCreateCollection,
  deleteCollection as apiDeleteCollection,
  deleteImage,
  deleteItem as apiDeleteItem,
  removeFromCollection as apiRemoveFromCollection,
  requireUserId,
  updateCollection as apiUpdateCollection,
  updateItem as apiUpdateItem,
} from "../../lib/api";
import { captureOne, type CaptureInput, type CaptureProgress } from "../../lib/capture";
import { buildDuplicateIndex, type DuplicateIndex } from "../../lib/dedupe";
import { buildIndex, type SearchIndex } from "../../lib/semantic";
import type { ItemCollectionLink, StashCollection, StashItem } from "../../lib/types";

export interface QueueEntry {
  id: string;
  label: string;
  kind: CaptureInput["kind"];
  progress: CaptureProgress;
}

interface LibraryContextValue {
  items: StashItem[];
  collections: StashCollection[];
  links: ItemCollectionLink[];
  loading: boolean;
  error: string | null;
  index: SearchIndex;
  /** Canonical-URL lookup used to stop the same link being saved twice */
  duplicates: DuplicateIndex;
  queue: QueueEntry[];
  quickAddOpen: boolean;
  quickAddSeed: string;
  openQuickAdd: (seed?: string) => void;
  closeQuickAdd: () => void;
  refresh: () => Promise<void>;
  capture: (inputs: CaptureInput[], opts?: { allowDuplicates?: boolean }) => Promise<StashItem[]>;
  clearQueue: () => void;
  patchItem: (id: string, values: Partial<StashItem>) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  createCollection: (name: string, extra?: Partial<StashCollection>) => Promise<StashCollection>;
  renameCollection: (id: string, values: Partial<StashCollection>) => Promise<void>;
  removeCollection: (id: string) => Promise<void>;
  addItemsToCollection: (itemIds: string[], collectionId: string) => Promise<void>;
  removeItemFromCollection: (itemId: string, collectionId: string) => Promise<void>;
  collectionIdsForItem: (itemId: string) => string[];
}

const Ctx = createContext<LibraryContextValue | null>(null);

const PAGE = 500;

type LoadFilter = { field: string; operator: "eq" | "in"; value: unknown };

async function loadAll<T>(
  resource: string,
  filters: LoadFilter[],
  sorters?: Array<{ field: string; order: "asc" | "desc" }>
): Promise<T[]> {
  const out: T[] = [];
  let page = 1;
  // paginate until exhausted so search covers the whole library
  for (let guard = 0; guard < 40; guard++) {
    const res = await taruviDataProvider.getList({
      resource,
      pagination: { currentPage: page, pageSize: PAGE },
      filters: filters as never,
      sorters,
      meta: {},
    });
    const rows = (res.data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE || out.length >= (res.total ?? Infinity)) break;
    page++;
  }
  return out;
}

export const LibraryProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const [items, setItems] = useState<StashItem[]>([]);
  const [collections, setCollections] = useState<StashCollection[]>([]);
  const [links, setLinks] = useState<ItemCollectionLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddSeed, setQuickAddSeed] = useState("");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      // Always scoped to the signed-in user, in the query itself.
      const me = await requireUserId();
      const own: LoadFilter[] = [{ field: "owner_user_id", operator: "eq", value: me }];
      const [it, co] = await Promise.all([
        loadAll<StashItem>("stash_items", own, [{ field: "created_at", order: "desc" }]),
        loadAll<StashCollection>("stash_collections", own, [{ field: "created_at", order: "asc" }]),
      ]);
      // Links have no owner column: restrict them to this user's own collections.
      const li = co.length
        ? await loadAll<ItemCollectionLink>("stash_item_collections", [
            { field: "collection_id", operator: "in", value: co.map((c) => c.id) },
          ])
        : [];
      if (!mounted.current) return;
      setItems(it);
      setCollections(co);
      setLinks(li);
      setError(null);
    } catch (e) {
      if (!mounted.current) return;
      setError(e instanceof Error ? e.message : "Could not load your library");
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const index = useMemo(() => buildIndex(items), [items]);
  const duplicates = useMemo(() => buildDuplicateIndex(items), [items]);
  // Mutable mirror so a batch sees links saved earlier in the same batch.
  const dupRef = useRef<DuplicateIndex>(duplicates);
  useEffect(() => {
    dupRef.current = duplicates;
  }, [duplicates]);

  const openQuickAdd = useCallback((seed = "") => {
    setQuickAddSeed(seed);
    setQuickAddOpen(true);
  }, []);
  const closeQuickAdd = useCallback(() => setQuickAddOpen(false), []);

  const labelFor = (i: CaptureInput) =>
    i.kind === "link" ? i.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60) :
    i.kind === "image" ? i.file.name :
    i.text.slice(0, 60);

  const capture = useCallback(async (inputs: CaptureInput[], opts: { allowDuplicates?: boolean } = {}) => {
    setQueue((q) => [
      ...q,
      ...inputs.map<QueueEntry>((i) => ({
        id: i.id,
        label: labelFor(i),
        kind: i.kind,
        progress: { stage: "queued", pct: 0, label: "Waiting" },
      })),
    ]);
    const saved: StashItem[] = [];
    // process with small concurrency so several items can be added at once
    const concurrency = 2;
    let cursor = 0;
    const worker = async () => {
      while (cursor < inputs.length) {
        const input = inputs[cursor++];
        try {
          let wasDuplicate = false;
          const item = await captureOne(input, {
            known: dupRef.current,
            allowDuplicates: opts.allowDuplicates,
            onProgress: (progress) => {
              if (progress.stage === "duplicate") wasDuplicate = true;
              setQueue((q) => q.map((e) => (e.id === input.id ? { ...e, progress } : e)));
            },
          });
          saved.push(item);
          if (!wasDuplicate) {
            // register immediately so a later link in this batch is checked against it
            const k = item.url;
            if (k) {
              const next = buildDuplicateIndex([item, ...Array.from(dupRef.current.byKey.values())]);
              dupRef.current = next;
            }
            if (mounted.current) setItems((prev) => [item, ...prev]);
          }
        } catch {
          /* progress already marked as error */
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, inputs.length) }, worker));
    return saved;
  }, []);

  const clearQueue = useCallback(() => {
    setQueue((q) =>
      q.filter((e) => e.progress.stage !== "done" && e.progress.stage !== "error" && e.progress.stage !== "duplicate")
    );
  }, []);

  const patchItem = useCallback(async (id: string, values: Partial<StashItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...values } : i)));
    try {
      await apiUpdateItem(id, values);
    } catch (e) {
      await refresh();
      throw e;
    }
  }, [refresh]);

  const removeItem = useCallback(async (id: string) => {
    const target = items.find((i) => i.id === id);
    setItems((prev) => prev.filter((i) => i.id !== id));
    setLinks((prev) => prev.filter((l) => l.item_id !== id));
    try {
      await apiDeleteItem(id);
      if (target?.image_path) void deleteImage(target.image_path);
    } catch (e) {
      await refresh();
      throw e;
    }
  }, [items, refresh]);

  const createCollection = useCallback(async (name: string, extra: Partial<StashCollection> = {}) => {
    const c = await apiCreateCollection({ name, ...extra });
    setCollections((prev) => [...prev, c]);
    return c;
  }, []);

  const renameCollection = useCallback(async (id: string, values: Partial<StashCollection>) => {
    setCollections((prev) => prev.map((c) => (c.id === id ? { ...c, ...values } : c)));
    await apiUpdateCollection(id, values);
  }, []);

  const removeCollection = useCallback(async (id: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== id));
    setLinks((prev) => prev.filter((l) => l.collection_id !== id));
    await apiDeleteCollection(id);
  }, []);

  const addItemsToCollection = useCallback(async (itemIds: string[], collectionId: string) => {
    const existing = new Set(links.filter((l) => l.collection_id === collectionId).map((l) => l.item_id));
    const fresh = itemIds.filter((id) => !existing.has(id));
    const created: ItemCollectionLink[] = [];
    for (const id of fresh) {
      created.push(await apiAddToCollection(id, collectionId));
    }
    setLinks((prev) => [...prev, ...created]);
  }, [links]);

  const removeItemFromCollection = useCallback(async (itemId: string, collectionId: string) => {
    const link = links.find((l) => l.item_id === itemId && l.collection_id === collectionId);
    if (!link) return;
    setLinks((prev) => prev.filter((l) => l.id !== link.id));
    await apiRemoveFromCollection(link.id);
  }, [links]);

  const collectionIdsForItem = useCallback(
    (itemId: string) => links.filter((l) => l.item_id === itemId).map((l) => l.collection_id),
    [links]
  );

  const value: LibraryContextValue = {
    items,
    collections,
    links,
    loading,
    error,
    index,
    duplicates,
    queue,
    quickAddOpen,
    quickAddSeed,
    openQuickAdd,
    closeQuickAdd,
    refresh,
    capture,
    clearQueue,
    patchItem,
    removeItem,
    createCollection,
    renameCollection,
    removeCollection,
    addItemsToCollection,
    removeItemFromCollection,
    collectionIdsForItem,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useLibrary = (): LibraryContextValue => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLibrary must be used within LibraryProvider");
  return v;
};
