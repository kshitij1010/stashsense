export type ItemKind = "link" | "image" | "note";

export interface StashItem {
  id: string;
  owner_user_id?: string | null;
  kind: ItemKind;
  url?: string | null;
  platform: string;
  author?: string | null;
  posted_at?: string | null;
  title?: string | null;
  summary?: string | null;
  content_type?: string | null;
  sentiment?: string | null;
  language?: string | null;
  thumbnail_url?: string | null;
  image_path?: string | null;
  image_url?: string | null;
  embed_html?: string | null;
  extracted_text?: string | null;
  image_description?: string | null;
  user_text?: string | null;
  notes?: string | null;
  topics?: string[] | null;
  entities?: string[] | null;
  hashtags?: string[] | null;
  tags?: string[] | null;
  suggested_tags?: string[] | null;
  is_favorite?: boolean | null;
  is_archived?: boolean | null;
  enrich_status?: string | null;
  transcript?: string | null;
  transcript_status?: string | null;
  transcript_lang?: string | null;
  key_points?: string[] | null;
  sentiment_score?: number | null;
  sentiment_detail?: string | null;
  post_meta?: string | null;
  mentions?: string[] | null;
  outbound_links?: string[] | null;
  ai_explanation?: string | null;
  ai_status?: string | null;
  ai_model?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface TranscribeResult {
  ok: boolean;
  status?: string;
  message?: string;
  transcript?: string;
  language?: string;
  words?: number;
  configured?: boolean;
}

export interface StashCollection {
  id: string;
  owner_user_id?: string | null;
  name: string;
  description?: string | null;
  color?: string | null;
  emoji?: string | null;
  created_at?: string | null;
}

export interface ItemCollectionLink {
  id: string;
  item_id: string;
  collection_id: string;
  created_at?: string | null;
}

export interface EnrichResult {
  platform: string;
  author: string;
  posted_at: string | null;
  title: string;
  thumbnail_url: string;
  embed_html: string;
  preview_status: string;
  summary: string;
  topics: string[];
  entities: string[];
  hashtags: string[];
  content_type: string;
  sentiment: string;
  language: string;
  suggested_tags: string[];
  notes: string[];
  page_text: string;
  key_points?: string[];
  transcript?: string;
  transcript_status?: string;
  transcript_lang?: string;
  sentiment_score?: number;
  sentiment_confidence?: number;
  mentions?: string[];
  outbound_links?: string[];
  post_meta?: Record<string, unknown>;
}

export interface SearchFilters {
  platform: string[];
  contentType: string[];
  tag: string[];
  addedFrom: string | null;
  addedTo: string | null;
  postedFrom: string | null;
  postedTo: string | null;
}

export type SortMode = "relevance" | "added" | "posted";

export const EMPTY_FILTERS: SearchFilters = {
  platform: [],
  contentType: [],
  tag: [],
  addedFrom: null,
  addedTo: null,
  postedFrom: null,
  postedTo: null,
};

export interface MatchReason {
  field: string;
  label: string;
  /** terms from the query (or concept expansion) that hit this field */
  terms: string[];
  /** true when the match came from meaning rather than a literal word */
  semantic: boolean;
  /** concept the match was routed through, e.g. "pricing" */
  concept?: string;
}

export interface SearchHit {
  item: StashItem;
  score: number;
  reasons: MatchReason[];
  /** highlight tokens (lowercased) to emphasise in the UI */
  highlight: string[];
}

export interface GeminiTags {
  ok: boolean;
  status?: string;
  message?: string;
  configured?: boolean;
  model?: string;
  title?: string;
  summary?: string;
  topics?: string[];
  tags?: string[];
  hashtags?: string[];
  entities?: string[];
  content_type?: string;
  sentiment?: string;
  language?: string;
  explanation?: string;
  answer?: string;
  /** image action: what the picture shows, transcribed visible text, detected source app, visible author */
  description?: string;
  extracted_text?: string;
  source_platform?: string;
  author?: string;
}

export interface VideoExplanation {
  overview: string;
  sections: Array<{ heading: string; explanation: string; timestamp?: string }>;
  key_takeaways: string[];
  worth_knowing?: string;
}