import { executeFunction } from "../utils/functionHelpers";

/**
 * Client for the `stash-meta` serverless function.
 *
 * Token values are only ever sent TO the server (save) and are never returned:
 * `status` exposes booleans and a source label, never the credentials.
 */

export interface MetaStatus {
  ok: boolean;
  has_app: boolean;
  has_instagram: boolean;
  app_id_hint: string;
  ig_user_id: string;
  login_type: "instagram" | "facebook" | string;
  /** "secret" when an admin-set TaruviBase secret is in force, "user" for the user's own, "" when unset */
  source_app: "" | "user" | "secret";
  source_instagram: "" | "user" | "secret";
  secret_active: boolean;
  saved?: boolean;
  cleared?: boolean;
  error?: string;
}

export interface MetaOEmbed {
  ok: boolean;
  mode: "app-token" | "tokenless" | "opengraph" | "none";
  html: string;
  author: string;
  handle: string;
  caption: string;
  thumbnail_url: string;
  title: string;
  hashtags: string[];
  mentions: string[];
  topics: string[];
  login_required: boolean;
  error: string;
}

export interface MetaTest {
  ok: boolean;
  app: string;
  instagram: string;
  username?: string;
}

export interface ImportResult {
  ok: boolean;
  imported?: number;
  skipped?: number;
  scanned?: number;
  items?: Array<{ url: string; title: string }>;
  error?: string;
  message?: string;
  detail?: string;
}

export interface DigestResult {
  ok: boolean;
  days: number;
  count: number;
  favorites: number;
  headline: string;
  platforms: Record<string, number>;
  types: Record<string, number>;
  top_topics: string[];
  top_tags: string[];
  highlights: Array<{ id: string; title: string; platform: string; summary: string }>;
  resurface: Array<{ id: string; title: string; platform: string }>;
  generated_at: string;
  error?: string;
}

const unwrap = <T>(raw: unknown): T => {
  const r = raw as { result?: T; data?: { result?: T } } & T;
  return (r?.result ?? r?.data?.result ?? r) as T;
};

const call = async <T>(params: Record<string, unknown>): Promise<T> =>
  unwrap<T>(await executeFunction<unknown>("stash-meta", params));

export const metaStatus = () => call<MetaStatus>({ action: "status" });

export const metaSave = (values: {
  app_id?: string;
  client_token?: string;
  ig_access_token?: string;
  ig_user_id?: string;
  ig_login_type?: string;
}) => call<MetaStatus>({ action: "save_credentials", ...values });

export const metaClear = () => call<MetaStatus>({ action: "clear_credentials" });

export const metaTest = () => call<MetaTest>({ action: "test" });

export const metaOEmbed = (url: string) => call<MetaOEmbed>({ action: "oembed", url });

export const metaImportReels = (opts: { limit?: number; only_reels?: boolean } = {}) =>
  call<ImportResult>({ action: "import_reels", ...opts });

export const metaDigest = (days = 7) => call<DigestResult>({ action: "digest", days });
