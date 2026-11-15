import type { CollectionEntry, MyRole, Person } from "../../../lib/types";

/** Props every typed collection layout receives. */
export interface LayoutProps {
  entries: CollectionEntry[];
  role: MyRole;
  me: { id: string; name: string };
  people: Person[];
  color: string;
  onOpen: (entry: CollectionEntry) => void;
  onAdd: () => void;
  onChanged: () => void;
  canEdit: boolean;
}

export const byScore = (a: CollectionEntry, b: CollectionEntry) =>
  b.score - a.score || (a.created_at ?? "").localeCompare(b.created_at ?? "");
