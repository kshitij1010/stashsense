import type { StashItem } from "./types";

/** Best available image for an item: its uploaded file first, then the page thumbnail. */
export const itemImage = (it: StashItem): string | null => it.image_url || it.thumbnail_url || null;
