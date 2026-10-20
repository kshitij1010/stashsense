import type {
  MatchReason,
  SearchFilters,
  SearchHit,
  SortMode,
  StashItem,
} from "./types";

/* ------------------------------------------------------------------ */
/* Text normalisation                                                  */
/* ------------------------------------------------------------------ */

const STOP = new Set(
  `a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up us very was we were what when where which while who whom why will with would you your find show get want need things thing stuff about`.split(
    /\s+/
  )
);

/** Light suffix stemmer: good enough to unify plural / gerund / past forms. */
export const stem = (word: string): string => {
  let w = word.toLowerCase();
  if (w.length <= 3) return w;
  const rules: Array<[RegExp, string]> = [
    [/ies$/, "y"],
    [/(ss|us)$/, "$1"],
    [/sses$/, "ss"],
    [/([^s])s$/, "$1"],
    [/(ing|ed)$/, ""],
    [/ation$/, "ate"],
    [/ization$/, "ize"],
    [/ly$/, ""],
    [/ment$/, ""],
    [/ness$/, ""],
  ];
  for (const [rx, rep] of rules) {
    if (rx.test(w) && w.replace(rx, rep).length >= 3) {
      w = w.replace(rx, rep);
      break;
    }
  }
  return w;
};

export const tokenize = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z0-9][a-z0-9+#.'-]*/g) ?? [])
    .map((t) => t.replace(/^[.'-]+|[.'-]+$/g, ""))
    .filter((t) => t.length > 1 && !STOP.has(t));

/* ------------------------------------------------------------------ */
/* Concept graph: groups of terms that mean related things             */
/* ------------------------------------------------------------------ */

interface Concept {
  name: string;
  terms: string[];
}

const CONCEPTS: Concept[] = [
  {
    name: "pricing",
    terms: "pricing price prices priced subscription subscriptions tier tiers plan plans monetization monetisation revenue billing freemium paywall arr mrr cost costs fee fees usage-based discount discounts packaging charge charges charging paid pay payment payments cheap expensive affordable quote rate rates".split(" "),
  },
  {
    name: "saas",
    terms: "saas software service b2b startup startups product-led plg churn retention onboarding customers arr mrr cloud platform".split(" "),
  },
  {
    name: "startups",
    terms: "startup startups founder founders funding venture vc seed series fundraising bootstrapped entrepreneur entrepreneurship growth scale".split(" "),
  },
  {
    name: "marketing",
    terms: "marketing seo content campaign branding brand audience newsletter copywriting growth advertising ads funnel conversion social-media influencer".split(" "),
  },
  {
    name: "ai",
    terms: "ai artificial intelligence llm llms gpt chatgpt openai anthropic claude machine-learning ml model models prompt prompts agents agent neural generative automation copilot".split(" "),
  },
  {
    name: "programming",
    terms: "code coding programming developer developers software engineering javascript typescript python react api apis github bug debugging framework backend frontend devops".split(" "),
  },
  {
    name: "design",
    terms: "design designer ui ux figma typography layout interface visual branding palette color colour logo prototype wireframe aesthetic".split(" "),
  },
  {
    name: "productivity",
    terms: "productivity workflow habits routine focus notes notion obsidian planning todo time-management gtd efficiency systems organize organise".split(" "),
  },
  {
    name: "career",
    terms: "career job jobs hiring interview resume cv salary promotion leadership manager management mentor networking linkedin remote work workplace".split(" "),
  },
  {
    name: "finance",
    terms: "finance money investing investment invest stock stocks etf crypto bitcoin budget savings tax taxes retirement portfolio market economy inflation rich wealth wealthy income earn earning earnings profit profits equity financial freedom passive".split(" "),
  },
  {
    name: "health",
    terms: "health fitness workout exercise gym nutrition diet sleep wellness mental meditation running yoga protein weight".split(" "),
  },
  {
    name: "food",
    terms: "recipe recipes cooking cook food meal dinner lunch breakfast bake baking baked bread dough sourdough loaf yeast flour ingredients kitchen pasta vegan restaurant chef".split(" "),
  },
  {
    name: "travel",
    terms: "travel trip trips vacation flight flights hotel itinerary destination tourism visa backpacking city country holiday".split(" "),
  },
  {
    name: "learning",
    terms: "learn learning tutorial tutorials course courses guide guides lesson education study beginner how-to walkthrough explained teach".split(" "),
  },
  {
    name: "news",
    terms: "news breaking announced announcement launch launches report reports update headline press release acquisition".split(" "),
  },
  {
    name: "humor",
    terms: "meme memes funny lol joke humor humour comedy satire viral".split(" "),
  },
  {
    name: "science",
    terms: "science research study paper papers experiment physics biology chemistry space climate data findings journal".split(" "),
  },
  {
    name: "sales",
    terms: "sales selling outbound crm pipeline leads lead prospecting negotiation deal closing quota b2b customers".split(" "),
  },
  {
    name: "writing",
    terms: "writing writer essay blog newsletter storytelling copywriting editing author book books article headline".split(" "),
  },
  {
    name: "video",
    terms: "video videos youtube shorts reel reels clip film filming editing creator streaming vlog".split(" "),
  },
];

/* index: stem -> concept names */
const CONCEPT_INDEX: Map<string, Set<string>> = (() => {
  const m = new Map<string, Set<string>>();
  for (const c of CONCEPTS) {
    for (const t of c.terms) {
      for (const part of t.split("-")) {
        const s = stem(part);
        if (!m.has(s)) m.set(s, new Set());
        m.get(s)!.add(c.name);
      }
    }
  }
  return m;
})();

const CONCEPT_TERMS: Map<string, string[]> = new Map(
  CONCEPTS.map((c) => [c.name, c.terms])
);

export const conceptsForTokens = (tokens: string[]): string[] => {
  const hits = new Map<string, number>();
  for (const t of tokens) {
    const set = CONCEPT_INDEX.get(stem(t));
    if (set) set.forEach((c) => hits.set(c, (hits.get(c) ?? 0) + 1));
  }
  return [...hits.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
};

/* ------------------------------------------------------------------ */
/* Field extraction                                                    */
/* ------------------------------------------------------------------ */

interface FieldDef {
  key: string;
  label: string;
  weight: number;
  get: (it: StashItem) => string;
}

const entityNames = (it: StashItem) =>
  (it.entities ?? []).map((e) => (e.includes(":") ? e.split(":").slice(1).join(":") : e));

/** Readable text of a stored video explanation (overview, headings, takeaways), for indexing. */
const explanationText = (raw: string | null | undefined): string => {
  if (!raw) return "";
  try {
    const j = JSON.parse(raw) as {
      overview?: string;
      sections?: Array<{ heading?: string; explanation?: string }>;
      key_takeaways?: string[];
    };
    return [
      j.overview ?? "",
      ...(j.sections ?? []).map((s) => `${s.heading ?? ""} ${s.explanation ?? ""}`),
      ...(j.key_takeaways ?? []),
    ].join(" ");
  } catch {
    return "";
  }
};

const FIELDS: FieldDef[] = [
  { key: "title", label: "Title", weight: 5, get: (i) => i.title ?? "" },
  { key: "tags", label: "Tag", weight: 4.5, get: (i) => (i.tags ?? []).join(" ") },
  { key: "topics", label: "Topic", weight: 4, get: (i) => (i.topics ?? []).join(" ") },
  { key: "summary", label: "Summary", weight: 3, get: (i) => i.summary ?? "" },
  { key: "entities", label: "Entity", weight: 3, get: (i) => entityNames(i).join(" ") },
  { key: "hashtags", label: "Hashtag", weight: 2.5, get: (i) => (i.hashtags ?? []).join(" ") },
  { key: "notes", label: "Your note", weight: 2.5, get: (i) => i.notes ?? "" },
  { key: "author", label: "Author", weight: 2, get: (i) => i.author ?? "" },
  { key: "content_type", label: "Type", weight: 1.5, get: (i) => i.content_type ?? "" },
  { key: "extracted_text", label: "Extracted text", weight: 1.5, get: (i) => i.extracted_text ?? "" },
  { key: "image_description", label: "Image description", weight: 1.2, get: (i) => i.image_description ?? "" },
  { key: "user_text", label: "Pasted text", weight: 1.5, get: (i) => i.user_text ?? "" },
  { key: "suggested_tags", label: "Suggested tag", weight: 1.5, get: (i) => (i.suggested_tags ?? []).join(" ") },
  { key: "key_points", label: "Key point", weight: 2, get: (i) => (i.key_points ?? []).join(" ") },
  { key: "mentions", label: "Mention", weight: 1.5, get: (i) => (i.mentions ?? []).join(" ") },
  { key: "transcript", label: "Transcript", weight: 1.3, get: (i) => (i.transcript ?? "").slice(0, 20000) },
  { key: "ai_explanation", label: "Video explanation", weight: 1.1, get: (i) => explanationText(i.ai_explanation) },
];

interface IndexedField {
  def: FieldDef;
  raw: string;
  stems: Set<string>;
  stemList: string[];
  conceptSet: Set<string>;
}

interface IndexedItem {
  item: StashItem;
  fields: IndexedField[];
  conceptSet: Set<string>;
}

export interface SearchIndex {
  docs: IndexedItem[];
  /** document frequency per stem, for idf */
  df: Map<string, number>;
  n: number;
}

export const buildIndex = (items: StashItem[]): SearchIndex => {
  const df = new Map<string, number>();
  const docs: IndexedItem[] = items.map((item) => {
    const seen = new Set<string>();
    const conceptAll = new Set<string>();
    const fields: IndexedField[] = FIELDS.map((def) => {
      const raw = def.get(item);
      const stemList = tokenize(raw).map(stem);
      const stems = new Set(stemList);
      stems.forEach((s) => seen.add(s));
      const conceptSet = new Set<string>();
      stems.forEach((s) => CONCEPT_INDEX.get(s)?.forEach((c) => conceptSet.add(c)));
      conceptSet.forEach((c) => conceptAll.add(c));
      return { def, raw, stems, stemList, conceptSet };
    });
    seen.forEach((s) => df.set(s, (df.get(s) ?? 0) + 1));
    return { item, fields, conceptSet: conceptAll };
  });
  return { docs, df, n: items.length };
};

/* ------------------------------------------------------------------ */
/* Querying                                                            */
/* ------------------------------------------------------------------ */

export interface ParsedQuery {
  raw: string;
  tokens: string[];
  stems: string[];
  concepts: string[];
  phrases: string[];
}

export const parseQuery = (raw: string): ParsedQuery => {
  const phrases = [...raw.matchAll(/"([^"]+)"/g)].map((m) => m[1].toLowerCase());
  const cleaned = raw.replace(/"[^"]+"/g, " ");
  const tokens = tokenize(cleaned);
  return {
    raw,
    tokens,
    stems: tokens.map(stem),
    concepts: conceptsForTokens(tokens),
    phrases,
  };
};

const idf = (index: SearchIndex, s: string): number => {
  const d = index.df.get(s) ?? 0;
  return Math.log(1 + (index.n - d + 0.5) / (d + 0.5));
};

const passesFilters = (it: StashItem, f: SearchFilters): boolean => {
  if (f.platform.length && !f.platform.includes(it.platform)) return false;
  if (f.contentType.length && !f.contentType.includes(it.content_type ?? "")) return false;
  if (f.tag.length) {
    const t = it.tags ?? [];
    if (!f.tag.some((x) => t.includes(x))) return false;
  }
  const added = it.created_at ? new Date(it.created_at).getTime() : null;
  if (f.addedFrom && (added === null || added < new Date(f.addedFrom).getTime())) return false;
  if (f.addedTo && (added === null || added > new Date(f.addedTo).getTime() + 86399999)) return false;
  const posted = it.posted_at ? new Date(it.posted_at).getTime() : null;
  if (f.postedFrom && (posted === null || posted < new Date(f.postedFrom).getTime())) return false;
  if (f.postedTo && (posted === null || posted > new Date(f.postedTo).getTime() + 86399999)) return false;
  return true;
};

const ts = (s?: string | null) => (s ? new Date(s).getTime() : 0);

export const filterItems = (items: StashItem[], f: SearchFilters): StashItem[] =>
  items.filter((i) => passesFilters(i, f));

/** Short, human-readable reason lines for a hit. */
export const searchItems = (
  index: SearchIndex,
  query: string,
  filters: SearchFilters,
  sort: SortMode
): SearchHit[] => {
  const q = parseQuery(query);
  const hasQuery = q.stems.length > 0 || q.phrases.length > 0;

  const candidates = index.docs.filter((d) => passesFilters(d.item, filters));

  if (!hasQuery) {
    const hits: SearchHit[] = candidates.map((d) => ({
      item: d.item,
      score: 0,
      reasons: [],
      highlight: [],
    }));
    const key = sort === "posted" ? "posted_at" : "created_at";
    return hits.sort((a, b) => ts(b.item[key]) - ts(a.item[key]));
  }

  const queryConceptSet = new Set(q.concepts);
  const hits: SearchHit[] = [];

  for (const doc of candidates) {
    let score = 0;
    const reasons: MatchReason[] = [];
    const highlight = new Set<string>();

    for (const f of doc.fields) {
      if (!f.raw) continue;
      const literalTerms: string[] = [];
      let fieldScore = 0;

      q.stems.forEach((s, i) => {
        if (f.stems.has(s)) {
          literalTerms.push(q.tokens[i]);
          fieldScore += f.def.weight * idf(index, s);
          highlight.add(q.tokens[i]);
        } else {
          // prefix match, e.g. "subscri" -> subscription
          const pref = [...f.stems].find((x) => s.length >= 4 && (x.startsWith(s) || s.startsWith(x)) && x.length >= 4);
          if (pref) {
            literalTerms.push(q.tokens[i]);
            fieldScore += f.def.weight * idf(index, pref) * 0.7;
            highlight.add(q.tokens[i]);
          }
        }
      });

      for (const ph of q.phrases) {
        if (f.raw.toLowerCase().includes(ph)) {
          fieldScore += f.def.weight * 3;
          literalTerms.push(ph);
          highlight.add(ph);
        }
      }

      if (literalTerms.length) {
        score += fieldScore;
        reasons.push({
          field: f.def.key,
          label: f.def.label,
          terms: [...new Set(literalTerms)],
          semantic: false,
        });
        continue;
      }

      // Semantic route: the field talks about a concept the query is about
      const shared = [...f.conceptSet].filter((c) => queryConceptSet.has(c));
      if (shared.length) {
        const concept = shared[0];
        const conceptTerms = (CONCEPT_TERMS.get(concept) ?? []).map(stem);
        const matchedTerms = [...f.stems]
          .filter((s) => conceptTerms.includes(s))
          .slice(0, 3);
        // surface the original word forms for highlighting
        const originals = tokenize(f.raw).filter((w) => matchedTerms.includes(stem(w)));
        originals.slice(0, 3).forEach((w) => highlight.add(w));
        score += f.def.weight * 0.55 * Math.min(shared.length, 2);
        reasons.push({
          field: f.def.key,
          label: f.def.label,
          terms: [...new Set(originals.length ? originals : matchedTerms)].slice(0, 3),
          semantic: true,
          concept,
        });
      }
    }

    // Whole-item concept overlap gives a weak bonus so related-but-wordless items still surface
    if (!reasons.length) {
      const overlap = [...doc.conceptSet].filter((c) => queryConceptSet.has(c));
      if (overlap.length) {
        score += 0.8 * overlap.length;
        reasons.push({
          field: "concept",
          label: "Topic",
          terms: [],
          semantic: true,
          concept: overlap[0],
        });
      }
    }

    if (score > 0) {
      reasons.sort((a, b) => Number(a.semantic) - Number(b.semantic));
      hits.push({ item: doc.item, score, reasons, highlight: [...highlight] });
    }
  }

  if (sort === "added") hits.sort((a, b) => ts(b.item.created_at) - ts(a.item.created_at));
  else if (sort === "posted") hits.sort((a, b) => ts(b.item.posted_at) - ts(a.item.posted_at));
  else hits.sort((a, b) => b.score - a.score);

  return hits;
};

/* ------------------------------------------------------------------ */
/* Related items & suggested collections                               */
/* ------------------------------------------------------------------ */

const itemVector = (it: StashItem): Map<string, number> => {
  const v = new Map<string, number>();
  const add = (text: string, w: number) =>
    tokenize(text).forEach((t) => {
      const s = stem(t);
      v.set(s, (v.get(s) ?? 0) + w);
      CONCEPT_INDEX.get(s)?.forEach((c) => v.set(`#${c}`, (v.get(`#${c}`) ?? 0) + w * 0.6));
    });
  add((it.tags ?? []).join(" "), 3);
  add((it.topics ?? []).join(" "), 3);
  add(it.title ?? "", 2.5);
  add(entityNames(it).join(" "), 2);
  add((it.hashtags ?? []).join(" "), 2);
  add(it.summary ?? "", 1.2);
  add(it.notes ?? "", 1.2);
  add((it.extracted_text ?? "").slice(0, 600), 0.5);
  add((it.key_points ?? []).join(" "), 0.9);
  add((it.transcript ?? "").slice(0, 1500), 0.4);
  add(explanationText(it.ai_explanation).slice(0, 1500), 0.6);
  return v;
};

const cosine = (a: Map<string, number>, b: Map<string, number>): number => {
  let dot = 0;
  let na = 0;
  let nb = 0;
  a.forEach((x, k) => {
    na += x * x;
    const y = b.get(k);
    if (y) dot += x * y;
  });
  b.forEach((y) => (nb += y * y));
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
};

export interface RelatedHit {
  item: StashItem;
  score: number;
  because: string[];
}

export const findRelated = (target: StashItem, all: StashItem[], limit = 6): RelatedHit[] => {
  const tv = itemVector(target);
  const targetTags = new Set(target.tags ?? []);
  const targetTopics = new Set((target.topics ?? []).map(stem));
  const out: RelatedHit[] = [];
  for (const it of all) {
    if (it.id === target.id) continue;
    const sim = cosine(tv, itemVector(it));
    if (sim < 0.08) continue;
    const because: string[] = [];
    (it.tags ?? []).forEach((t) => targetTags.has(t) && because.push(`#${t}`));
    (it.topics ?? []).forEach((t) => targetTopics.has(stem(t)) && because.push(t));
    out.push({ item: it, score: sim, because: [...new Set(because)].slice(0, 3) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
};

export interface SuggestedCollection {
  name: string;
  /** concept or topic that recurs */
  basis: string;
  itemIds: string[];
}

const prettify = (s: string) => s.replace(/(^|[\s-])\w/g, (m) => m.toUpperCase()).replace(/-/g, " ");

/** Recurring topics / tags become auto-suggested collections. */
export const suggestCollections = (
  items: StashItem[],
  existingNames: string[],
  minItems = 2
): SuggestedCollection[] => {
  const existing = new Set(existingNames.map((n) => n.toLowerCase()));
  const groups = new Map<string, Set<string>>();
  const add = (key: string, id: string) => {
    if (!groups.has(key)) groups.set(key, new Set());
    groups.get(key)!.add(id);
  };

  for (const it of items) {
    (it.tags ?? []).forEach((t) => add(`tag:${t.toLowerCase()}`, it.id));
    (it.topics ?? []).forEach((t) => add(`topic:${stem(t)}`, it.id));
    const concepts = new Set<string>();
    [...(it.tags ?? []), ...(it.topics ?? []), ...tokenize(it.title ?? "")].forEach((t) =>
      CONCEPT_INDEX.get(stem(t))?.forEach((c) => concepts.add(c))
    );
    concepts.forEach((c) => add(`concept:${c}`, it.id));
  }

  const candidates: SuggestedCollection[] = [];
  groups.forEach((ids, key) => {
    if (ids.size < minItems) return;
    const [kind, value] = key.split(":");
    const name = kind === "concept" ? prettify(value) : prettify(value);
    if (existing.has(name.toLowerCase())) return;
    if (value.length < 3) return;
    candidates.push({ name, basis: kind === "concept" ? `${value} concept` : value, itemIds: [...ids] });
  });

  // Prefer larger groups, drop near-duplicates (heavy id overlap)
  candidates.sort((a, b) => b.itemIds.length - a.itemIds.length);
  const picked: SuggestedCollection[] = [];
  for (const c of candidates) {
    const dup = picked.some((p) => {
      const inter = c.itemIds.filter((id) => p.itemIds.includes(id)).length;
      return inter / Math.min(c.itemIds.length, p.itemIds.length) > 0.8 || p.name === c.name;
    });
    if (!dup) picked.push(c);
    if (picked.length >= 6) break;
  }
  return picked;
};

/** Build segments for highlighting `text` with the given terms. */
export const highlightSegments = (
  text: string,
  terms: string[]
): Array<{ text: string; hit: boolean }> => {
  const cleaned = [...new Set(terms.filter((t) => t && t.length > 1))]
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!cleaned.length || !text) return [{ text, hit: false }];
  const stemmed = [...new Set(terms.map(stem))]
    .filter((s) => s.length >= 3)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const rx = new RegExp(
    `(${[...cleaned, ...stemmed.map((s) => `${s}\\w*`)].join("|")})`,
    "gi"
  );
  const out: Array<{ text: string; hit: boolean }> = [];
  let last = 0;
  for (const m of text.matchAll(rx)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ text: text.slice(last, idx), hit: false });
    out.push({ text: m[0], hit: true });
    last = idx + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), hit: false });
  return out;
};
