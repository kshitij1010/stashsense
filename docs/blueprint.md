# StashSense

StashSense is a smart personal content library for saving links (YouTube Shorts, Instagram, LinkedIn, X, any web page), screenshots and notes, with automatic metadata, semantic search, collections, favorites, archive and a dashboard. This round adds shared, collaborative collections: invite people by email with a chosen role (viewer, commenter, editor), see who added each item, comment, react and vote, assign items to days or people, and get live updates. Collections have types (Trip, Recipes, Shopping, Learning, General) and each type renders its own layout. All sharing runs through a TaruviBase function that checks membership and role server-side.

## Frameworks

- React 19
- Refine v5
- MUI v7
- TaruviBase
- lucide-react

## Views

### Library

Masonry grid with semantic search, filters and sort.

### Item detail

Embedded preview, editable metadata, notes, related items.

### Collections

My collections plus Shared with me, typed with icons, member avatars and invites.

### Collection detail (by type)

Trip: days and categories with map-style list. Recipes: ingredients and steps. Shopping: prices and who claimed what. Learning: reading list with status. General: masonry grid.

### Share dialog

Invite by email, choose Viewer, Commenter or Editor, manage members and roles.

### Entry panel

Comments, reactions, votes, assignee and added-by for each collection entry.

### Dashboard

Recently added, top tags, platforms and topic cloud.

## Build plan

- [x] Create sharing tables and add collection type
- [x] Write stash-share function with role checks
- [x] Collections API client and live polling
- [x] Collection types, create dialog and Shared with me
- [x] Share dialog with invite by email and roles
- [x] Typed layouts: trip, recipes, shopping, learning, general
- [x] Entry panel: comments, reactions, votes, assignee, added by
- [x] Deploy, test as two users, typecheck
- [x] Add travel link extraction (stash-travel) and wire it into trip entries
- [x] Trip layout grouped by type with structured cards per type
- [x] Entry panel details, re-read button, and AddEntry link-first flow
- [ ] Move the two existing Miami links into the trip as sorted entries
- [ ] Deploy, verify as user, typecheck
- [x] Deploy trip fix and move Miami links into sorted entries
- [x] PRIORITY: structured extraction for every item (URL, screenshot, YouTube Short, Instagram Reel)
- [x] Instagram Reels extraction chain and structured card
- [x] Structured card UI on item detail and masonry card
- [ ] Re-extract existing items and verify (in progress)
- [x] Wire structured record into capture pipeline and API client

---

_Maintained by the build agent via the `set_blueprint` tool; updated when the plan changes._
