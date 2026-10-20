# StashSense

StashSense is a smart personal content library for saving links (YouTube Shorts, Instagram, LinkedIn, X, any web page), screenshots/images and plain notes. Every capture is enriched automatically with metadata (platform, author, date, title, summary, topics, entities, hashtags, content type, sentiment, language, suggested tags) via a TaruviBase function that reads public Open Graph/oEmbed preview data, plus in-browser OCR and image description for uploads. A single semantic search box finds items by meaning across all fields and explains each match; collections, auto-suggested collections, favorites, archive, related items and a live dashboard keep everything organised. Data is stored in TaruviBase datatables and uploaded images in TaruviBase storage.

## Frameworks

- React 19
- Refine v5
- MUI v7
- TaruviBase
- tesseract.js

## Views

### Sign in

Polished branded sign-in screen with the StashSense logo.

### Library

Masonry card grid with big thumbnails, platform badges, tag chips, big semantic search bar, animated filter chips and sort.

### Item detail

Embedded preview or image, full editable metadata, extracted text, notes, collections and related items.

### Collections

Folders with item counts plus auto-suggested collections from recurring topics.

### Favorites & Archive

Filtered views of starred and archived items.

### Dashboard

Recently added, most-used tags, items per platform and topic cloud from live data.

### Quick add

Global capture dialog/bar for links, images and notes, supporting multiple at once.

## Build plan

- [x] Create datatables and storage bucket
- [x] Write stash-enrich function (OG/oEmbed fetch + NLP)
- [x] Build theme, logo, layout shell with quick-add
- [x] Capture pipeline (links, images+OCR, notes, batch)
- [x] Library grid + semantic search + filters
- [x] Item detail page with edit and related items
- [x] Collections, favorites, archive, dashboard
- [ ] Deploy, verify, typecheck (in progress)
- [x] Round 3: stash-meta function (credentials, Instagram oEmbed, import reels, digest)
- [x] Round 3: meta API client + duplicate detection + capture wiring
- [ ] Round 3: Settings page (credentials, never displayed), Import reels, bookmarklet (in progress)
- [ ] Round 3: Save-from-anywhere route, bulk import, digest, CSV/Markdown export
- [ ] Round 3: deploy, typecheck, end-to-end test as QA user, requirement checklist
- [x] Settings page: per-user credentials (write-only) + secret-wins status + Test + Import my reels
- [x] Bulk import dialog (paste/CSV/Markdown/file) with duplicate preview
- [x] Export CSV and Markdown (library, filtered)
- [x] Save-from-anywhere page /save + bookmarklet
- [x] Weekly digest page
- [ ] Wire routes/nav, deploy, typecheck, QA-user end-to-end test, checklist (in progress)
- [x] Probe transcript sources; add schema fields (transcript, key_points, sentiment detail, post meta)
- [ ] Rewrite stash-enrich: YouTube description/keywords/chapters, transcript analysis, richer LinkedIn/X metadata, accurate sentiment (in progress)
- [ ] Frontend: pass transcript, store new fields, Transcript section + re-analyze on item page
- [ ] Index transcript/key points/mentions in semantic search
- [ ] Deploy, test sentiment and enrichment with real inputs, typecheck
- [x] Add ElevenLabs Scribe transcript path to stash-enrich (secret ELEVENLABS_API_KEY)
- [x] Wire frontend: api.ts/capture.ts send transcript + save new fields
- [x] Item page: Transcript section, paste box, re-transcribe, status explanation
- [x] Index transcript/key points in semantic search
- [ ] Deploy, typecheck, verify in browser (in progress)

---

_Maintained by the build agent via the `set_blueprint` tool; updated when the plan changes._
