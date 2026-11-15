import { BookOpen, ChefHat, FolderOpen, Plane, ShoppingBag, type LucideIcon } from "lucide-react";
import type { CollectionKind } from "./types";

export interface KindMeta {
  value: CollectionKind;
  label: string;
  blurb: string;
  icon: LucideIcon;
  color: string;
  /** what one entry is called in this kind of collection */
  noun: string;
  /** placeholder for the quick "add to this collection" box */
  addHint: string;
}

export const KINDS: KindMeta[] = [
  {
    value: "general",
    label: "General",
    blurb: "A masonry board for anything that belongs together.",
    icon: FolderOpen,
    color: "#7C3AED",
    noun: "item",
    addHint: "Add a note or link",
  },
  {
    value: "trip",
    label: "Trip",
    blurb: "Plan with friends: places, stays, food and activities by day.",
    icon: Plane,
    color: "#0EA5E9",
    noun: "place",
    addHint: "Add a place, stay or idea",
  },
  {
    value: "recipes",
    label: "Recipes",
    blurb: "Ingredients, steps and cuisine for dishes you want to cook.",
    icon: ChefHat,
    color: "#EF4444",
    noun: "recipe",
    addHint: "Add a recipe",
  },
  {
    value: "shopping",
    label: "Shopping",
    blurb: "A wishlist with prices and who is buying what.",
    icon: ShoppingBag,
    color: "#F59E0B",
    noun: "product",
    addHint: "Add a product",
  },
  {
    value: "learning",
    label: "Learning",
    blurb: "A reading list with topics and progress.",
    icon: BookOpen,
    color: "#10B981",
    noun: "resource",
    addHint: "Add something to learn",
  },
];

export const kindMeta = (kind?: string | null): KindMeta => KINDS.find((k) => k.value === kind) ?? KINDS[0];

/** Trip sections in the order they appear: how you get there, where you sleep, what you do. */
export const TRIP_CATEGORIES = ["Flight", "Stay", "Transport", "Activity", "Food", "Place", "Other"];

/** Short label for a category when there is more than one ("Flights", "Stays"). */
export const TRIP_CATEGORY_PLURAL: Record<string, string> = {
  Flight: "Flights",
  Stay: "Stays",
  Transport: "Getting around",
  Activity: "Activities",
  Food: "Food and drink",
  Place: "Places",
  Other: "Other",
};

export const TRIP_CATEGORY_COLOR: Record<string, string> = {
  Flight: "#0EA5E9",
  Stay: "#7C3AED",
  Transport: "#64748B",
  Activity: "#10B981",
  Food: "#F59E0B",
  Place: "#EC4899",
  Other: "#94A3B8",
};

/** "2026-11-14" to "Nov 14", or "Nov 14, 2027" when it is not the current year. */
export const prettyDate = (iso?: string | null): string => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
};

/** "Nov 14 to Nov 15 (1 night)" for stays, "Nov 14 to Nov 18" for everything else. */
export const dateRange = (start?: string | null, end?: string | null, nights = false): string => {
  const a = prettyDate(start);
  const b = prettyDate(end);
  if (!a) return "";
  if (!b || a === b) return a;
  let text = `${a} to ${b}`;
  if (nights && start && end) {
    const diff = Math.round((new Date(`${end.slice(0, 10)}T12:00:00`).getTime() - new Date(`${start.slice(0, 10)}T12:00:00`).getTime()) / 86400000);
    if (diff > 0) text += ` (${diff} ${diff === 1 ? "night" : "nights"})`;
  }
  return text;
};
export const LEARNING_STATUSES: Array<{ value: string; label: string }> = [
  { value: "to-read", label: "To read" },
  { value: "reading", label: "In progress" },
  { value: "done", label: "Done" },
];
export const SHOPPING_STATUSES: Array<{ value: string; label: string }> = [
  { value: "wanted", label: "Wanted" },
  { value: "bought", label: "Bought" },
];

export const money = (price?: number | null, currency?: string | null): string => {
  if (price === null || price === undefined || Number.isNaN(Number(price))) return "";
  const cur = (currency || "USD").toUpperCase();
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(Number(price));
  } catch {
    return `${cur} ${Number(price).toFixed(2)}`;
  }
};
