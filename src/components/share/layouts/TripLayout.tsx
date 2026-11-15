import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { Bed, CalendarDays, Camera, Car, Layers, MapPin, Sparkles, Utensils } from "lucide-react";
import { EntryCover, EntryMeta } from "../EntryBits";
import { PersonAvatar } from "../ShareDialog";
import { TRIP_CATEGORIES } from "../../../lib/collectionKinds";
import { byScore, type LayoutProps } from "./types";
import type { CollectionEntry } from "../../../lib/types";

const CATEGORY_ICON: Record<string, React.ReactElement> = {
  Place: <Camera size={14} />,
  Stay: <Bed size={14} />,
  Food: <Utensils size={14} />,
  Activity: <Sparkles size={14} />,
  Transport: <Car size={14} />,
  Other: <MapPin size={14} />,
};

const CATEGORY_COLOR: Record<string, string> = {
  Place: "#0EA5E9",
  Stay: "#7C3AED",
  Food: "#F59E0B",
  Activity: "#10B981",
  Transport: "#64748B",
  Other: "#EC4899",
};

const TripCard: React.FC<{ e: CollectionEntry; onOpen: () => void; index: number }> = ({ e, onOpen, index }) => {
  const cat = e.category && CATEGORY_COLOR[e.category] ? e.category : "Other";
  const color = CATEGORY_COLOR[cat];
  return (
    <Card
      className="ss-fade-in"
      onClick={onOpen}
      sx={{
        display: "flex",
        cursor: "pointer",
        overflow: "hidden",
        animationDelay: `${Math.min(index, 10) * 40}ms`,
        transition: "transform .2s ease, box-shadow .2s ease",
        "&:hover": { transform: "translateY(-3px)", boxShadow: "0 12px 28px rgba(90,50,200,0.16)" },
      }}
    >
      <Box sx={{ width: 6, bgcolor: color, flexShrink: 0 }} />
      <Box sx={{ width: { xs: 84, sm: 112 }, flexShrink: 0 }}>
        <EntryCover entry={e} height={112} color={color} icon={CATEGORY_ICON[cat]} />
      </Box>
      <Box sx={{ p: 1.6, flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, mb: 0.4, flexWrap: "wrap" }}>
          <Chip size="small" icon={CATEGORY_ICON[cat]} label={cat} sx={{ height: 22, fontWeight: 700, bgcolor: `${color}1f`, color, "& .MuiChip-icon": { color } }} />
          {e.assignee_name && (
            <Chip size="small" avatar={<Box component="span" sx={{ display: "contents" }}><PersonAvatar name={e.assignee_name} size={18} /></Box>} label={e.assignee_name} sx={{ height: 22 }} />
          )}
        </Box>
        <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 16, lineHeight: 1.25 }} noWrap>{e.title || "Untitled"}</Typography>
        {e.place && (
          <Typography variant="body2" color="text.secondary" noWrap sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.2 }}>
            <MapPin size={13} /> {e.place}
          </Typography>
        )}
        {!e.place && e.summary && <Typography variant="body2" color="text.secondary" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{e.summary}</Typography>}
        <Box sx={{ flex: 1 }} />
        <EntryMeta entry={e} dense />
      </Box>
    </Card>
  );
};

/**
 * Trip layout: a day-by-day plan. Entries group under Day 1, Day 2 and so on, with an
 * "Unscheduled ideas" bucket on top, or switch to grouping by category. Within a group
 * the group's favourites (most votes) come first.
 */
export const TripLayout: React.FC<LayoutProps> = ({ entries, onOpen }) => {
  const [mode, setMode] = useState<"day" | "category">("day");

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; sort: number; items: CollectionEntry[] }>();
    for (const e of entries) {
      let key: string;
      let label: string;
      let sort: number;
      if (mode === "day") {
        if (e.day) {
          key = `d${e.day}`;
          label = `Day ${e.day}`;
          sort = e.day;
        } else {
          key = "d0";
          label = "Unscheduled ideas";
          sort = -1;
        }
      } else {
        const cat = e.category || "Other";
        key = cat;
        label = cat;
        const idx = TRIP_CATEGORIES.indexOf(cat);
        sort = idx === -1 ? 99 : idx;
      }
      const g = map.get(key) ?? { key, label, sort, items: [] };
      g.items.push(e);
      map.set(key, g);
    }
    return Array.from(map.values())
      .sort((a, b) => a.sort - b.sort)
      .map((g) => ({ ...g, items: [...g.items].sort(byScore) }));
  }, [entries, mode]);

  const stats = useMemo(() => {
    const days = new Set(entries.filter((e) => e.day).map((e) => e.day));
    return { places: entries.length, days: days.size };
  }, [entries]);

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2.5, flexWrap: "wrap" }}>
        <Chip icon={<MapPin size={14} />} label={`${stats.places} ${stats.places === 1 ? "stop" : "stops"}`} sx={{ fontWeight: 700 }} />
        <Chip icon={<CalendarDays size={14} />} label={`${stats.days} ${stats.days === 1 ? "day" : "days"} planned`} sx={{ fontWeight: 700 }} />
        <Box sx={{ flex: 1 }} />
        <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v) => v && setMode(v)} aria-label="Group trip by">
          <ToggleButton value="day" sx={{ px: 1.6, gap: 0.6 }}><CalendarDays size={14} /> By day</ToggleButton>
          <ToggleButton value="category" sx={{ px: 1.6, gap: 0.6 }}><Layers size={14} /> By type</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <Box sx={{ position: "relative", pl: { xs: 0, sm: 3 } }}>
        <Box sx={{ display: { xs: "none", sm: "block" }, position: "absolute", left: 7, top: 12, bottom: 12, width: 2, borderRadius: 2, background: "linear-gradient(#7C3AED55,#F59E0B55)" }} />
        {groups.map((g) => (
          <Box key={g.key} sx={{ mb: 3.5, position: "relative" }}>
            <Box sx={{ display: { xs: "none", sm: "block" }, position: "absolute", left: -24, top: 6, width: 16, height: 16, borderRadius: "50%", bgcolor: "background.paper", border: "4px solid #7C3AED" }} />
            <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, mb: 1.2 }}>
              <Typography variant="h6" sx={{ fontSize: 18 }}>{g.label}</Typography>
              <Typography variant="caption" color="text.secondary">{g.items.length} {g.items.length === 1 ? "stop" : "stops"}</Typography>
            </Box>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "repeat(2, 1fr)" }, gap: 1.5 }}>
              {g.items.map((e, i) => <TripCard key={e.id} e={e} index={i} onOpen={() => onOpen(e)} />)}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
};
