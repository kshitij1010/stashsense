import { taruviAuthProvider, taruviDataProvider, taruviStorageProvider } from "../providers/refineProviders";
import { executeFunction } from "../utils/functionHelpers";
import type {
  EnrichResult,
  GeminiTags,
  ItemCollectionLink,
  StashCollection,
  StashItem,
  StructureResult,
  StructuredRecord,
  TranscribeResult,
} from "./types";

export const BUCKET = "stash-images";

/**
 * Unwrap a provider response down to the record itself.
 *
 * Datatable writes arrive as `{ data: <sdk body> }` and the SDK body may itself
 * be `{ data: record }`, `{ data: [record] }` or the record, depending on the
 * endpoint. Walk down through `data` wrappers and single-element arrays until an
 * object that carries an `id` is found, so callers always get a usable record.
 */
const unwrap = <T>(res: unknown): T => {
  let cur: unknown = res;
  for (let depth = 0; depth < 5; depth++) {
    if (Array.isArray(cur)) {
      cur = cur[0];
      continue;
    }
    if (cur && typeof cur === "object") {
      const o = cur as Record<string, unknown>;
      if ("id" in o && o.id !== undefined && o.id !== null) return cur as T;
      if ("data" in o) {
        cur = o.data;
        continue;
      }
      if ("results" in o) {
        cur = o.results;
        continue;
      }
    }
    break;
  }
  return cur as T;
};

/** Same as unwrap, but fails loudly when the server returned no record id. */
const unwrapRecord = <T extends { id?: string }>(res: unknown, what: string): T => {
  const rec = unwrap<T>(res);
  if (!rec || typeof rec !== "object" || !rec.id) {
    throw new Error(`The ${what} was saved but the server did not return its id. Refresh to see it.`);
  }
  return rec;
};

let cachedUserId: string | null = null;

/**
 * Current signed-in user's id. Every record is stamped with it on create and
 * every list is filtered by it, which is how a personal library stays private
 * (datatable policies are table-level, so isolation is enforced in the query).
 */
export const getCurrentUserId = async (): Promise<string | null> => {
  if (cachedUserId) return cachedUserId;
  try {
    const identity = (await taruviAuthProvider.getIdentity?.()) as { id?: string | number } | null | undefined;
    if (identity?.id !== undefined && identity.id !== null) {
      cachedUserId = String(identity.id);
      return cachedUserId;
    }
  } catch {
    /* handled by the caller */
  }
  return null;
};

/** Like getCurrentUserId but throws, for paths that must never run un-owned. */
export const requireUserId = async (): Promise<string> => {
  const id = await getCurrentUserId();
  if (!id) throw new Error("Could not determine who you are signed in as. Please sign in again.");
  return id;
};

export const resetCachedUser = () => {
  cachedUserId = null;
};

/* ---------------------------- items ---------------------------- */

export const createItem = async (values: Partial<StashItem>): Promise<StashItem> => {
  const now = new Date().toISOString();
  const owner = await requireUserId();
  const res = await taruviDataProvider.create({
    resource: "stash_items",
    variables: {
      ...values,
      owner_user_id: owner,
      created_at: now,
      updated_at: now,
    },
    meta: {},
  });
  return unwrapRecord<StashItem>(res, "item");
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
  const owner = await requireUserId();
  const res = await taruviDataProvider.create({
    resource: "stash_collections",
    variables: {
      color: "#7C3AED",
      emoji: "",
      ...values,
      owner_user_id: owner,
      created_at: new Date().toISOString(),
    },
    meta: {},
  });
  return unwrapRecord<StashCollection>(res, "collection");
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
  return unwrapRecord<ItemCollectionLink>(res, "link");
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
  transcript?: string;
  skip_fetch?: boolean;
  known_title?: string;
  known_author?: string;
}): Promise<EnrichResult> => {
  const raw = await executeFunction<unknown>("stash-enrich", params as Record<string, unknown>);
  const r = raw as { result?: EnrichResult; data?: { result?: EnrichResult } } & EnrichResult;
  return (r?.result ?? r?.data?.result ?? r) as EnrichResult;
};

/* --------------------------- transcripts -------------------------- */

const unwrapResult = <T>(raw: unknown): T => {
  const r = raw as { result?: T; data?: { result?: T } } & T;
  return (r?.result ?? r?.data?.result ?? r) as T;
};

/** Whether the server has an ElevenLabs key configured (the key itself is never exposed). */
export const transcriptionStatus = async (): Promise<TranscribeResult> => {
  try {
    const raw = await executeFunction<unknown>("stash-transcribe", { action: "status" });
    return unwrapResult<TranscribeResult>(raw);
  } catch {
    return { ok: false, configured: false };
  }
};

/** Transcribe a direct audio/video file URL with ElevenLabs Scribe, server-side. */
export const transcribeMedia = async (mediaUrl: string, language?: string): Promise<TranscribeResult> => {
  const raw = await executeFunction<unknown>("stash-transcribe", {
    action: "transcribe",
    media_url: mediaUrl,
    ...(language ? { language } : {}),
  });
  return unwrapResult<TranscribeResult>(raw);
};

/** Re-run metadata generation for an existing item, treating its transcript as primary content. */
export const reanalyzeItem = async (item: StashItem, transcript: string): Promise<EnrichResult> =>
  enrich({
    url: item.url ?? undefined,
    text: item.user_text ?? undefined,
    kind: item.kind,
    extracted_text: item.extracted_text ?? undefined,
    image_description: item.image_description ?? undefined,
    transcript,
    skip_fetch: true,
    known_title: item.title ?? undefined,
    known_author: item.author ?? undefined,
  });

/* --------------------------- structured read --------------------------- */

/**
 * Ask the server to read one item (a link, a screenshot or some text) and return the
 * single structured record. Never throws: a failure comes back as { ok: false, message }.
 */
export const structureItem = async (args: {
  url?: string;
  text?: string;
  hint?: string;
  base64?: string;
  mimeType?: string;
}): Promise<StructureResult> => {
  try {
    const raw = await executeFunction<unknown>("stash-structure", {
      ...(args.url ? { url: args.url } : {}),
      ...(args.text ? { text: args.text } : {}),
      ...(args.hint ? { hint: args.hint } : {}),
      ...(args.base64 ? { image_base64: args.base64, mime_type: args.mimeType ?? "image/jpeg" } : {}),
    });
    const r = raw as { result?: StructureResult; data?: { result?: StructureResult } } & StructureResult;
    return (r?.result ?? r?.data?.result ?? r) as StructureResult;
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not read this item." };
  }
};

/** Parse the stored JSON string back into a record, or null when there is none or it is damaged. */
export const parseStructured = (raw: string | null | undefined): StructuredRecord | null => {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as StructuredRecord;
    return v && typeof v === "object" && typeof v.headline === "string" ? v : null;
  } catch {
    return null;
  }
};

/* ----------------------------- gemini ----------------------------- */

/** Whether the server has a Gemini key configured (the key itself is never exposed). */
export const geminiStatus = async (): Promise<GeminiTags> => {
  try {
    const raw = await executeFunction<unknown>("stash-gemini", { action: "status" });
    return unwrapResult<GeminiTags>(raw);
  } catch {
    return { ok: false, configured: false };
  }
};

/** Gemini watches the whole YouTube video and returns compact metadata tags. */
export const geminiTags = async (url: string): Promise<GeminiTags> => {
  const raw = await executeFunction<unknown>("stash-gemini", { action: "tags", url });
  return unwrapResult<GeminiTags>(raw);
};

/** Gemini reads an item's text (caption, page text, transcript, OCR, note) and returns the same compact tags. */
export const geminiAnalyze = async (args: { text: string; platform?: string; url?: string }): Promise<GeminiTags> => {
  const raw = await executeFunction<unknown>("stash-gemini", { action: "analyze", ...args });
  return unwrapResult<GeminiTags>(raw);
};

/**
 * Gemini looks at a screenshot or image: describes it, transcribes visible text and returns tags.
 * The image is sent as base64 (already downsized in the browser).
 */
export const geminiImage = async (args: { base64: string; mimeType: string; text?: string }): Promise<GeminiTags> => {
  const raw = await executeFunction<unknown>("stash-gemini", {
    action: "image",
    image_base64: args.base64,
    mime_type: args.mimeType,
    ...(args.text ? { text: args.text } : {}),
  });
  return unwrapResult<GeminiTags>(raw);
};

/** Ask a question about a YouTube video; prior turns keep follow-ups in context. */
export const geminiChat = async (
  url: string,
  question: string,
  history: Array<{ role: "user" | "assistant"; text: string }>
): Promise<GeminiTags> => {
  const raw = await executeFunction<unknown>("stash-gemini", { action: "chat", url, question, history });
  return unwrapResult<GeminiTags>(raw);
};

/** Gemini watches the whole YouTube video and writes a NotebookLM-style explanation. */
export const geminiExplain = async (url: string): Promise<GeminiTags> => {
  const raw = await executeFunction<unknown>("stash-gemini", { action: "explain", url });
  return unwrapResult<GeminiTags>(raw);
};