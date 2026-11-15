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

export const TRIP_CATEGORIES = ["Place", "Stay", "Food", "Activity", "Transport", "Other"];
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
