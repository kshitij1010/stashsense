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
  /** JSON string of a StructuredRecord: the one consistent reading of this item */
  structured?: string | null;
  /** structured | fallback | failed */
  structured_status?: string | null;
  /** how it was read: instagram+cover, youtube+video, web, image, text ... */
  structured_source?: string | null;
  structured_at?: string | null;
  /** JSON string of public counts such as likes and comments */
  metrics?: string | null;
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

export type CollectionKind = "general" | "trip" | "recipes" | "shopping" | "learning";

/** Fields the library API may write on a collection. */

/**
 * The single structured reading of any saved item, produced by the stash-structure
 * function from a link, a screenshot, a YouTube Short, an Instagram Reel or a note.
 * Every field is optional in practice: empty means "not known", never a guess.
 */
export interface StructuredRecord {
  kind: string;
  headline: string;
  summary: string;
  key_points: string[];
  action_items: string[];
  category: string;
  topics: string[];
  tags: string[];
  hashtags: string[];
  mentions: string[];
  people: string[];
  companies: string[];
  products: string[];
  places: string[];
  creator: string;
  creator_handle: string;
  posted_date: string;
  content_type: string;
  sentiment: string;
  language: string;
  audio: string;
  on_screen_text: string;
  price: string;
  recipe_ingredients: string[];
  recipe_steps: string[];
  links: string[];
  /** high = full media or text, medium = caption or description only, low = little more than a URL */
  confidence: "high" | "medium" | "low" | string;
  /** one sentence on what could not be seen, shown to the user as-is */
  missing: string;
  source: string;
  metrics: { likes?: string; comments?: string; views?: string };
  thumbnail_url: string;
  embed_html: string;
}

export interface StructureResult {
  ok: boolean;
  status?: "structured" | "fallback" | string;
  message?: string;
  record?: StructuredRecord;
}

export interface StashCollection {
  id: string;
  owner_user_id?: string | null;
  name: string;
  description?: string | null;
  color?: string | null;
  emoji?: string | null;
  kind?: CollectionKind | null;
  is_shared?: boolean | null;
  created_at?: string | null;
}

/* ------------------------- sharing / collaboration ------------------------- */

export type ShareRole = "viewer" | "commenter" | "editor";
export type MyRole = ShareRole | "owner";

export interface SharedCollection {
  id: string;
  name: string;
  description: string;
  color: string;
  emoji: string;
  kind: CollectionKind;
  owner_user_id: string;
  is_shared: boolean;
  /** caller's role; "pending:<role>" while an invite is unanswered */
  role: string;
  member_count: number;
  created_at?: string | null;
  updated_at?: string | null;
  owner?: { id: string; name: string };
  invite_id?: string;
}

export interface Member {
  id: string;
  user_id: string;
  email: string;
  name: string;
  role: MyRole;
  status: "active" | "pending" | "removed";
  is_owner?: boolean;
  joined_at?: string | null;
}

export interface Person {
  user_id: string;
  name: string;
  role: string;
  status: string;
}

export interface CollectionEntry {
  id: string;
  collection_id: string;
  item_id?: string | null;
  title?: string | null;
  url?: string | null;
  platform?: string | null;
  author?: string | null;
  summary?: string | null;
  thumbnail_url?: string | null;
  tags?: string[] | null;
  topics?: string[] | null;
  entities?: string[] | null;
  category?: string | null;
  day?: number | null;
  place?: string | null;
  price?: number | null;
  currency?: string | null;
  status?: string | null;
  ingredients?: string[] | null;
  steps?: string[] | null;
  cuisine?: string | null;
  servings?: number | null;
  minutes?: number | null;
  note?: string | null;
  position?: number | null;
  /** ISO dates read from a link or typed by hand: check-in/out, departure/return, event date */
  start_date?: string | null;
  end_date?: string | null;
  /** type-specific facts: provider, rating, origin, destination, airline, guests, amenities ... */
  details?: EntryDetails | null;
  /** done = read from the page, partial = inferred, failed = could not read */
  extract_status?: "done" | "partial" | "failed" | string | null;
  extract_note?: string | null;
  added_by?: string | null;
  added_by_name: string;
  claimed_by?: string | null;
  claimed_by_name?: string | null;
  assignee?: string | null;
  assignee_name?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  comment_count: number;
  reactions: Record<string, number>;
  my_reactions: string[];
  votes_up: number;
  votes_down: number;
  my_vote: "" | "up" | "down";
  score: number;
}

export interface EntryDetails {
  city?: string;
  provider?: string;
  price_note?: string;
  rating?: string;
  origin?: string;
  destination?: string;
  airline?: string;
  flight_number?: string;
  depart_time?: string;
  arrive_time?: string;
  guests?: number;
  bedrooms?: number;
  amenities?: string[];
  cuisine?: string;
  duration?: string;
}

export interface EntryComment {
  id: string;
  user_id: string;
  user_name: string;
  body: string;
  created_at: string;
}

export interface SharedCollectionView {
  ok: boolean;
  error?: string;
  message?: string;
  collection: SharedCollection;
  entries: CollectionEntry[];
  people: Person[];
  role: MyRole;
  me: { id: string; name: string };
  version: string;
}

export type EntryFields = Partial<
  Pick<
    CollectionEntry,
    | "title" | "url" | "platform" | "author" | "summary" | "thumbnail_url" | "tags" | "topics" | "entities"
    | "category" | "day" | "place" | "price" | "currency" | "status" | "ingredients" | "steps" | "cuisine"
    | "servings" | "minutes" | "note" | "position" | "start_date" | "end_date" | "details"
  >
>;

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