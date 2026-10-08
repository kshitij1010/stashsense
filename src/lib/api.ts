import { taruviDataProvider, taruviStorageProvider } from "../providers/refineProviders";
import { taruviClient } from "../taruviClient";
import { executeFunction } from "../utils/functionHelpers";
import type {
  EnrichResult,
  ItemCollectionLink,
  StashCollection,
  StashItem,
} from "./types";

export const BUCKET = "stash-images";

/** Unwrap a provider response that may arrive as `{data}` or as the record itself. */
const unwrap = <T>(res: unknown): T => {
  const r = res as { data?: T };
  return (r && typeof r === "object" && "data" in r ? (r.data as T) : (res as T));
};

let cachedUserId: string | null = null;

/** Current signed-in user's id (owner of every record they create). */
export const getCurrentUserId = async (): Promise<string | null> => {
  if (cachedUserId) return cachedUserId;
  try {
    const me = await taruviClient.httpClient.get<{ data?: { id?: string }; id?: string }>(
      "_allauth/app/v1/auth/session"
    );
    const id = (me as { data?: { user?: { id?: string | number } } })?.data?.user?.id;
    if (id !== undefined && id !== null && String(id).includes("-")) {
      cachedUserId = String(id);
      return cachedUserId;
    }
  } catch {
    /* fall through */
  }
  try {
    const res = await taruviClient.httpClient.get<{ data?: { id?: string } }>("api/users/me/");
    const id = (res as { data?: { id?: string } })?.data?.id ?? (res as { id?: string })?.id;
    if (id) {
      cachedUserId = String(id);
      return cachedUserId;
    }
  } catch {
    /* owner will be set by the server default if available */
  }
  return null;
};

export const resetCachedUser = () => {
  cachedUserId = null;
};

/* ---------------------------- items ---------------------------- */

export const createItem = async (values: Partial<StashItem>): Promise<StashItem> => {
  const now = new Date().toISOString();
  const owner = await getCurrentUserId();
  const res = await taruviDataProvider.create({
    resource: "stash_items",
    variables: {
      ...values,
      ...(owner ? { owner_user_id: owner } : {}),
      created_at: now,
      updated_at: now,
    },
    meta: {},
  });
  return unwrap<StashItem>(res);
};

export const updateItem = async (id: string, values: Partial<StashItem>): Promise<StashItem> => {
  const res = await taruviDataProvider.update({
    resource: "stash_items",
    id,
    variables: { ...values, updated_at: new Date().toISOString() },
    meta: {},
  });
  return unwrap<StashItem>(res);
};

export const deleteItem = async (id: string): Promise<void> => {
  await taruviDataProvider.deleteOne({ resource: "stash_items", id, meta: {} });
};

/* -------------------------- collections ------------------------- */

export const createCollection = async (
  values: Pick<StashCollection, "name"> & Partial<StashCollection>
): Promise<StashCollection> => {
  const owner = await getCurrentUserId();
  const res = await taruviDataProvider.create({
    resource: "stash_collections",
    variables: {
      color: "#7C3AED",
      emoji: "",
      ...values,
      ...(owner ? { owner_user_id: owner } : {}),
      created_at: new Date().toISOString(),
    },
    meta: {},
  });
  return unwrap<StashCollection>(res);
};

export const updateCollection = async (id: string, values: Partial<StashCollection>) => {
  const res = await taruviDataProvider.update({
    resource: "stash_collections",
    id,
    variables: values,
    meta: {},
  });
  return unwrap<StashCollection>(res);
};

export const deleteCollection = async (id: string) => {
  await taruviDataProvider.deleteOne({ resource: "stash_collections", id, meta: {} });
};

export const addToCollection = async (itemId: string, collectionId: string) => {
  const res = await taruviDataProvider.create({
    resource: "stash_item_collections",
    variables: { item_id: itemId, collection_id: collectionId, created_at: new Date().toISOString() },
    meta: {},
  });
  return unwrap<ItemCollectionLink>(res);
};

export const removeFromCollection = async (linkId: string) => {
  await taruviDataProvider.deleteOne({ resource: "stash_item_collections", id: linkId, meta: {} });
};

/* ---------------------------- storage --------------------------- */

export const publicObjectUrl = (path: string): string =>
  `${__TARUVI_SITE_URL__}/api/apps/${__TARUVI_APP_SLUG__}/storage/buckets/${BUCKET}/objects/${path}`;

export interface UploadedImage {
  path: string;
  url: string;
}

export const uploadImage = async (file: File): Promise<UploadedImage> => {
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safe}`;
  const res = await taruviStorageProvider.create({
    resource: BUCKET,
    variables: { files: [file], paths: [path] },
    meta: {},
  });
  const body = unwrap<unknown>(res);
  const first = Array.isArray(body) ? body[0] : (body as { data?: unknown[] })?.data?.[0] ?? body;
  const found = first as { url?: string; path?: string; file?: string } | undefined;
  const finalPath = found?.path ?? path;
  const url = found?.url && /^https?:/.test(found.url) ? found.url : publicObjectUrl(finalPath);
  return { path: finalPath, url };
};

export const deleteImage = async (path: string) => {
  try {
    await taruviStorageProvider.deleteOne({ resource: BUCKET, id: path, meta: {} });
  } catch {
    /* best effort */
  }
};

/* ---------------------------- enrich ---------------------------- */

export const enrich = async (params: {
  url?: string;
  text?: string;
  kind: "link" | "image" | "note";
  extracted_text?: string;
  image_description?: string;
}): Promise<EnrichResult> => {
  const raw = await executeFunction<unknown>("stash-enrich", params as Record<string, unknown>);
  const r = raw as { result?: EnrichResult; data?: { result?: EnrichResult } } & EnrichResult;
  return (r?.result ?? r?.data?.result ?? r) as EnrichResult;
};
