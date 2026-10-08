import { ItemBrowser } from "../../components/items/ItemBrowser";
import type { StashItem } from "../../lib/types";

const scope = (i: StashItem) => !i.is_archived;

export const LibraryPage = () => (
  <ItemBrowser
    scope={scope}
    emptyKind="empty-library"
    emptyTitle="Your library is waiting"
    emptyBody="Paste a link, drop a screenshot or jot a note. StashSense reads it, tags it and makes it searchable by meaning."
    showAddCta
  />
);

const favScope = (i: StashItem) => !!i.is_favorite && !i.is_archived;

export const FavoritesPage = () => (
  <ItemBrowser
    scope={favScope}
    emptyKind="empty-favorites"
    emptyTitle="No favorites yet"
    emptyBody="Tap the star on any card to keep your best finds one click away."
  />
);

const archiveScope = (i: StashItem) => !!i.is_archived;

export const ArchivePage = () => (
  <ItemBrowser
    scope={archiveScope}
    emptyKind="empty-archive"
    emptyTitle="Archive is empty"
    emptyBody="Archived items are hidden from your library but never deleted. Restore them any time."
  />
);
