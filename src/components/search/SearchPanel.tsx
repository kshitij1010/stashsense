import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Collapse from "@mui/material/Collapse";
import InputBase from "@mui/material/InputBase";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { Calendar, ChevronDown, Layers, Search as SearchIcon, SlidersHorizontal, Tag, X, Sparkles } from "lucide-react";
import { PlatformBadge } from "../ui/PlatformBadge";
import { CONTENT_TYPES } from "../../lib/platforms";
import { EMPTY_FILTERS, type SearchFilters, type SortMode, type StashItem } from "../../lib/types";

export interface SearchState {
  query: string;
  filters: SearchFilters;
  sort: SortMode;
}

interface Props {
  state: SearchState;
  onChange: (s: SearchState) => void;
  items: StashItem[];
  resultCount: number;
  searching: boolean;
  concepts: string[];
}

const SUGGESTIONS = ["pricing strategy for SaaS", "how to learn faster", "AI agents", "recipes to try", "design inspiration"];

export const countActiveFilters = (f: SearchFilters) =>
  f.platform.length + f.contentType.length + f.tag.length +
  (f.addedFrom || f.addedTo ? 1 : 0) + (f.postedFrom || f.postedTo ? 1 : 0);

const FilterButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  count?: number;
  onClick: (e: React.MouseEvent<HTMLElement>) => void;
}> = ({ icon, label, count, onClick }) => (
  <Button
    onClick={onClick}
    size="small"
    variant={count ? "contained" : "outlined"}
    color={count ? "primary" : "inherit"}
    startIcon={icon}
    endIcon={<ChevronDown size={14} />}
    sx={{ borderColor: "divider", bgcolor: count ? undefined : "background.paper", fontWeight: 700 }}
  >
    {label}
    {count ? ` (${count})` : ""}
  </Button>
);

export const SearchPanel: React.FC<Props> = ({ state, onChange, items, resultCount, searching, concepts }) => {
  const { query, filters, sort } = state;
  const [platformEl, setPlatformEl] = useState<HTMLElement | null>(null);
  const [typeEl, setTypeEl] = useState<HTMLElement | null>(null);
  const [tagEl, setTagEl] = useState<HTMLElement | null>(null);
  const [addedEl, setAddedEl] = useState<HTMLElement | null>(null);
  const [postedEl, setPostedEl] = useState<HTMLElement | null>(null);
  const [focused, setFocused] = useState(false);

  const platformsInLibrary = useMemo(() => {
    const m = new Map<string, number>();
    items.forEach((i) => m.set(i.platform, (m.get(i.platform) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);

  const typesInLibrary = useMemo(() => {
    const m = new Map<string, number>();
    items.forEach((i) => i.content_type && m.set(i.content_type, (m.get(i.content_type) ?? 0) + 1));
    const known = [...m.entries()].sort((a, b) => b[1] - a[1]);
    return known.length ? known : CONTENT_TYPES.slice(0, 6).map((c) => [c, 0] as [string, number]);
  }, [items]);

  const tagsInLibrary = useMemo(() => {
    const m = new Map<string, number>();
    items.forEach((i) => (i.tags ?? []).forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60);
  }, [items]);

  const set = (patch: Partial<SearchState>) => onChange({ ...state, ...patch });
  const setFilters = (patch: Partial<SearchFilters>) => set({ filters: { ...filters, ...patch } });
  const toggle = (key: "platform" | "contentType" | "tag", v: string) => {
    const cur = filters[key];
    setFilters({ [key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] } as Partial<SearchFilters>);
  };

  const active = countActiveFilters(filters);
  const chips: Array<{ key: string; label: React.ReactNode; remove: () => void }> = [];
  filters.platform.forEach((p) => chips.push({ key: `p-${p}`, label: <PlatformBadge platform={p} />, remove: () => toggle("platform", p) }));
  filters.contentType.forEach((c) => chips.push({ key: `c-${c}`, label: c, remove: () => toggle("contentType", c) }));
  filters.tag.forEach((t) => chips.push({ key: `t-${t}`, label: `#${t}`, remove: () => toggle("tag", t) }));
  if (filters.addedFrom || filters.addedTo)
    chips.push({ key: "added", label: `Added ${filters.addedFrom ?? "..."} to ${filters.addedTo ?? "now"}`, remove: () => setFilters({ addedFrom: null, addedTo: null }) });
  if (filters.postedFrom || filters.postedTo)
    chips.push({ key: "posted", label: `Posted ${filters.postedFrom ?? "..."} to ${filters.postedTo ?? "now"}`, remove: () => setFilters({ postedFrom: null, postedTo: null }) });

  const dateField = (label: string, value: string | null, on: (v: string | null) => void) => (
    <TextField
      label={label}
      type="date"
      size="small"
      value={value ?? ""}
      onChange={(e) => on(e.target.value || null)}
      slotProps={{ inputLabel: { shrink: true } }}
      fullWidth
    />
  );

  return (
    <Box sx={{ mb: 3 }}>
      <Box sx={{ textAlign: "center", mb: 2.2, display: { xs: "none", sm: "block" } }}>
        <Typography variant="h3" sx={{ fontSize: { sm: 32, md: 38 } }}>
          What are you looking for?
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.4 }}>
          Search by meaning: it understands topics, not just exact words.
        </Typography>
      </Box>

      <Paper
        elevation={0}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.2,
          maxWidth: 820,
          mx: "auto",
          px: { xs: 1.8, md: 2.5 },
          height: { xs: 54, md: 64 },
          borderRadius: 999,
          border: 2,
          borderColor: focused ? "primary.main" : "divider",
          boxShadow: focused ? "0 10px 36px rgba(124,58,237,0.22)" : "0 4px 18px rgba(60,40,10,0.08)",
          transition: "box-shadow .25s ease, border-color .25s ease, transform .25s ease",
          transform: focused ? "translateY(-1px)" : "none",
        }}
      >
        <SearchIcon size={22} color={focused ? "#7C3AED" : undefined} />
        <InputBase
          value={query}
          onChange={(e) => {
            const q = e.target.value;
            // switch to relevance as soon as the user starts typing; fall back to date when cleared
            set({ query: q, sort: q && !state.query ? "relevance" : !q && sort === "relevance" ? "added" : sort });
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Try 'pricing strategy for SaaS'"
          sx={{ flex: 1, fontSize: { xs: 16, md: 18 }, fontWeight: 500 }}
          inputProps={{ "aria-label": "Search your library" }}
        />
        {searching && (
          <Box sx={{ width: 18, height: 18, borderRadius: "50%", border: "2px solid", borderColor: "primary.main", borderTopColor: "transparent", animation: "ssSpin .7s linear infinite" }} />
        )}
        {query && (
          <Button size="small" color="inherit" onClick={() => set({ query: "" })} sx={{ minWidth: 0, p: 0.6, borderRadius: "50%" }} aria-label="Clear search">
            <X size={18} />
          </Button>
        )}
      </Paper>

      <Collapse in={!query && !active && focused}>
        <Box sx={{ maxWidth: 820, mx: "auto", mt: 1.5, display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "center" }}>
          {SUGGESTIONS.map((s) => (
            <Chip
              key={s}
              icon={<Sparkles size={13} />}
              label={s}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => set({ query: s })}
              sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", fontWeight: 600 }}
            />
          ))}
        </Box>
      </Collapse>

      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "center", alignItems: "center", mt: 2 }}>
        <FilterButton icon={<Layers size={15} />} label="Platform" count={filters.platform.length} onClick={(e) => setPlatformEl(e.currentTarget)} />
        <FilterButton icon={<SlidersHorizontal size={15} />} label="Type" count={filters.contentType.length} onClick={(e) => setTypeEl(e.currentTarget)} />
        <FilterButton icon={<Tag size={15} />} label="Tag" count={filters.tag.length} onClick={(e) => setTagEl(e.currentTarget)} />
        <FilterButton icon={<Calendar size={15} />} label="Date added" count={filters.addedFrom || filters.addedTo ? 1 : 0} onClick={(e) => setAddedEl(e.currentTarget)} />
        <FilterButton icon={<Calendar size={15} />} label="Date posted" count={filters.postedFrom || filters.postedTo ? 1 : 0} onClick={(e) => setPostedEl(e.currentTarget)} />
        <ToggleButtonGroup
          exclusive
          size="small"
          value={sort}
          onChange={(_, v) => v && set({ sort: v })}
          aria-label="Sort"
          sx={{ ml: { sm: 1 } }}
        >
          <ToggleButton value="relevance" disabled={!query}>Relevance</ToggleButton>
          <ToggleButton value="added">Date added</ToggleButton>
          <ToggleButton value="posted">Date posted</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {(chips.length > 0 || query) && (
        <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", justifyContent: "center", alignItems: "center", mt: 1.6 }}>
          {query && (
            <Typography variant="body2" color="text.secondary" sx={{ mr: 0.5 }}>
              {resultCount} {resultCount === 1 ? "result" : "results"}
              {concepts.length > 0 && (
                <>
                  {" "}
                  <Box component="span" sx={{ color: "primary.main", fontWeight: 700 }}>
                    understood as {concepts.slice(0, 3).join(", ")}
                  </Box>
                </>
              )}
            </Typography>
          )}
          {chips.map((c) => (
            <Chip
              key={c.key}
              className="ss-pop"
              label={c.label}
              onDelete={c.remove}
              deleteIcon={<X size={14} />}
              sx={{ bgcolor: "background.paper", border: 1, borderColor: "primary.light", fontWeight: 700 }}
            />
          ))}
          {chips.length > 1 && (
            <Button size="small" onClick={() => onChange({ ...state, filters: EMPTY_FILTERS })}>
              Clear filters
            </Button>
          )}
        </Box>
      )}

      <Menu anchorEl={platformEl} open={!!platformEl} onClose={() => setPlatformEl(null)}>
        {platformsInLibrary.length === 0 && <MenuItem disabled>Nothing saved yet</MenuItem>}
        {platformsInLibrary.map(([p, n]) => (
          <MenuItem key={p} selected={filters.platform.includes(p)} onClick={() => toggle("platform", p)} sx={{ gap: 1.2, minWidth: 190 }}>
            <PlatformBadge platform={p} />
            <Box sx={{ flex: 1 }} />
            <Typography variant="caption" color="text.secondary">{n}</Typography>
          </MenuItem>
        ))}
      </Menu>

      <Menu anchorEl={typeEl} open={!!typeEl} onClose={() => setTypeEl(null)}>
        {typesInLibrary.map(([c, n]) => (
          <MenuItem key={c} selected={filters.contentType.includes(c)} onClick={() => toggle("contentType", c)} sx={{ minWidth: 190, textTransform: "capitalize" }}>
            {c}
            <Box sx={{ flex: 1 }} />
            {n > 0 && <Typography variant="caption" color="text.secondary">{n}</Typography>}
          </MenuItem>
        ))}
      </Menu>

      <Popover anchorEl={tagEl} open={!!tagEl} onClose={() => setTagEl(null)} slotProps={{ paper: { sx: { p: 2, maxWidth: 360, borderRadius: "16px" } } }}>
        {tagsInLibrary.length === 0 ? (
          <Typography color="text.secondary" variant="body2">Tags you add to items will show up here.</Typography>
        ) : (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.8 }}>
            {tagsInLibrary.map(([t, n]) => (
              <Chip
                key={t}
                label={`#${t} ${n}`}
                onClick={() => toggle("tag", t)}
                color={filters.tag.includes(t) ? "primary" : "default"}
                variant={filters.tag.includes(t) ? "filled" : "outlined"}
              />
            ))}
          </Box>
        )}
      </Popover>

      <Popover anchorEl={addedEl} open={!!addedEl} onClose={() => setAddedEl(null)} slotProps={{ paper: { sx: { p: 2, width: 280, borderRadius: "16px", display: "flex", flexDirection: "column", gap: 1.5 } } }}>
        <Typography sx={{ fontWeight: 700 }}>Date added</Typography>
        {dateField("From", filters.addedFrom, (v) => setFilters({ addedFrom: v }))}
        {dateField("To", filters.addedTo, (v) => setFilters({ addedTo: v }))}
      </Popover>

      <Popover anchorEl={postedEl} open={!!postedEl} onClose={() => setPostedEl(null)} slotProps={{ paper: { sx: { p: 2, width: 280, borderRadius: "16px", display: "flex", flexDirection: "column", gap: 1.5 } } }}>
        <Typography sx={{ fontWeight: 700 }}>Date posted</Typography>
        {dateField("From", filters.postedFrom, (v) => setFilters({ postedFrom: v }))}
        {dateField("To", filters.postedTo, (v) => setFilters({ postedTo: v }))}
        <Typography variant="caption" color="text.secondary">Only items with a known original post date match.</Typography>
      </Popover>
    </Box>
  );
};
