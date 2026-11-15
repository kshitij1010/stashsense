import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { CalendarDays, Layers, Plus, Wallet } from "lucide-react";
import Button from "@mui/material/Button";
import { CATEGORY_ICON, TripEntryCard, tripTotals } from "../TripCards";
import { TRIP_CATEGORIES, TRIP_CATEGORY_COLOR, TRIP_CATEGORY_PLURAL, money } from "../../../lib/collectionKinds";
import { byScore, type LayoutProps } from "./types";
import type { CollectionEntry } from "../../../lib/types";

interface Group {
  key: string;
  label: string;
  sort: number;
  color: string;
  icon?: React.ReactElement;
  items: CollectionEntry[];
}

const categoryOf = (e: CollectionEntry) => (e.category && TRIP_CATEGORIES.includes(e.category) ? e.category : "Other");

/** Soonest date first inside a section; undated entries last, then by votes. */
const byDateThenScore = (a: CollectionEntry, b: CollectionEntry) => {
  const da = a.start_date || "9999";
  const db = b.start_date || "9999";
  if (da !== db) return da < db ? -1 : 1;
  return byScore(a, b);
};

/**
 * Trip layout. The default view sorts everything by what it is: Flights, Stays, Getting
 * around, Activities, Food, each with a card that shows the facts that matter for that
 * type. A second view lays the same entries out day by day. A header totals what the group
 * has lined up so far.
 */
export const TripLayout: React.FC<LayoutProps> = ({ entries, onOpen, onAdd, canEdit }) => {
  const [mode, setMode] = useState<"type" | "day">("type");
  const [only, setOnly] = useState<string | null>(null);

  const totals = useMemo(() => tripTotals(entries), [entries]);

  const groups = useMemo<Group[]>(() => {
    const map = new Map<string, Group>();
    for (const e of entries) {
      let g: Group;
      if (mode === "type") {
        const cat = categoryOf(e);
        if (only && cat !== only) continue;
        const existing = map.get(cat);
        g = existing ?? {
          key: cat,
          label: TRIP_CATEGORY_PLURAL[cat] ?? cat,
          sort: TRIP_CATEGORIES.indexOf(cat),
          color: TRIP_CATEGORY_COLOR[cat] ?? "#94A3B8",
          icon: CATEGORY_ICON[cat],
          items: [],
        };
      } else {
        if (only && categoryOf(e) !== only) continue;
        const day = e.day ?? 0;
        const existing = map.get(`d${day}`);
        g = existing ?? {
          key: `d${day}`,
          label: day ? `Day ${day}` : "Not scheduled yet",
          sort: day ? day : 999,
          color: "#7C3AED",
          items: [],
        };
      }
      g.items.push(e);
      map.set(g.key, g);
    }
    return Array.from(map.values())
      .sort((a, b) => a.sort - b.sort)
      .map((g) => ({ ...g, items: [...g.items].sort(mode === "type" ? byDateThenScore : byScore) }));
  }, [entries, mode, only]);

  const presentCategories = TRIP_CATEGORIES.filter((c) => totals.byCat.has(c));

  return (
    <Box>
      <Box
        className="ss-fade-in"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.2,
          flexWrap: "wrap",
          p: 1.6,
          mb: 2.5,
          borderRadius: "16px",
          border: 1,
          borderColor: "divider",
          bgcolor: (t) => (t.palette.mode === "dark" ? "rgba(14,165,233,0.08)" : "rgba(14,165,233,0.06)"),
        }}
      >
        {totals.label && (
          <Chip icon={<CalendarDays size={14} />} label={totals.label} sx={{ fontWeight: 700 }} />
        )}
        {presentCategories.map((c) => (
          <Chip
            key={c}
            icon={CATEGORY_ICON[c]}
            label={`${totals.byCat.get(c)} ${totals.byCat.get(c) === 1 ? c.toLowerCase() : (TRIP_CATEGORY_PLURAL[c] ?? c).toLowerCase()}`}
            onClick={() => setOnly(only === c ? null : c)}
            color={only === c ? "primary" : "default"}
            sx={{ fontWeight: 700 }}
            aria-pressed={only === c}
          />
        ))}
        {totals.nights > 0 && <Chip label={`${totals.nights} ${totals.nights === 1 ? "night" : "nights"}`} sx={{ fontWeight: 700 }} />}
        <Box sx={{ flex: 1 }} />
        {totals.total > 0 && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.8 }} title="Total of the prices found so far">
            <Wallet size={16} color="#7C3AED" />
            <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 800, fontSize: 18 }}>{money(totals.total, totals.currency || "USD")}</Typography>
            <Typography variant="caption" color="text.secondary">so far</Typography>
          </Box>
        )}
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2.5, flexWrap: "wrap" }}>
        <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v) => v && setMode(v)} aria-label="Group trip by">
          <ToggleButton value="type" sx={{ px: 1.6, gap: 0.6 }}><Layers size={14} /> By type</ToggleButton>
          <ToggleButton value="day" sx={{ px: 1.6, gap: 0.6 }}><CalendarDays size={14} /> By day</ToggleButton>
        </ToggleButtonGroup>
        {only && (
          <Chip label={`Showing ${(TRIP_CATEGORY_PLURAL[only] ?? only).toLowerCase()} only`} onDelete={() => setOnly(null)} sx={{ fontWeight: 700 }} />
        )}
        <Box sx={{ flex: 1 }} />
        {canEdit && (
          <Button size="small" variant="outlined" startIcon={<Plus size={15} />} onClick={onAdd}>
            Add link or place
          </Button>
        )}
      </Box>

      {groups.map((g) => (
        <Box key={g.key} sx={{ mb: 3.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.2 }}>
            {g.icon && (
              <Box sx={{ width: 28, height: 28, borderRadius: "9px", display: "grid", placeItems: "center", color: g.color, bgcolor: `${g.color}1f` }}>{g.icon}</Box>
            )}
            <Typography variant="h6" sx={{ fontSize: 18 }}>{g.label}</Typography>
            <Chip size="small" label={g.items.length} sx={{ height: 20, fontWeight: 800 }} />
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "repeat(2, 1fr)" }, gap: 1.5 }}>
            {g.items.map((e, i) => <TripEntryCard key={e.id} e={e} index={i} onOpen={() => onOpen(e)} />)}
          </Box>
        </Box>
      ))}

      {groups.length === 0 && (
        <Typography color="text.secondary" sx={{ textAlign: "center", py: 4 }}>
          Nothing matches that filter.
        </Typography>
      )}
    </Box>
  );
};
