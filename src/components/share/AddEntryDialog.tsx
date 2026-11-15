import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { Search, X } from "lucide-react";
import { useLibrary } from "../../contexts/library";
import { PlatformBadge } from "../ui/PlatformBadge";
import { ShareError, addEntry } from "../../lib/share";
import { LEARNING_STATUSES, SHOPPING_STATUSES, TRIP_CATEGORIES, kindMeta } from "../../lib/collectionKinds";
import { itemImage } from "../../lib/itemImage";
import type { CollectionKind, EntryFields, StashItem } from "../../lib/types";

interface Props {
  open: boolean;
  collectionId: string;
  kind: CollectionKind;
  onClose: () => void;
  onAdded: () => void;
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

/**
 * Add something to a shared collection. Two ways in: pick from your own library
 * (its metadata is copied across so the group sees it) or type a fresh entry. The
 * fresh-entry form shows the fields that make sense for the collection type.
 */
export const AddEntryDialog: React.FC<Props> = ({ open, collectionId, kind, onClose, onAdded }) => {
  const meta = kindMeta(kind);
  const { items } = useLibrary();
  const { open: notify } = useNotification();
  const [tab, setTab] = useState<"library" | "new">("library");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("Place");
  const [place, setPlace] = useState("");
  const [day, setDay] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [cuisine, setCuisine] = useState("");
  const [servings, setServings] = useState("");
  const [minutes, setMinutes] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [steps, setSteps] = useState("");
  const [status, setStatus] = useState(kind === "shopping" ? "wanted" : "to-read");
  const [topics, setTopics] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab("library");
    setQ("");
    setTitle(""); setUrl(""); setNote(""); setPlace(""); setDay(""); setPrice(""); setCuisine("");
    setServings(""); setMinutes(""); setIngredients(""); setSteps(""); setTopics("");
    setCategory("Place");
    setStatus(kind === "shopping" ? "wanted" : "to-read");
  }, [open, kind]);

  const results = useMemo(() => {
    const live = items.filter((i) => !i.is_archived);
    const needle = q.trim().toLowerCase();
    const filtered = needle
      ? live.filter((i) => [i.title, i.summary, i.author, ...(i.tags ?? []), ...(i.topics ?? [])].join(" ").toLowerCase().includes(needle))
      : live;
    return filtered.slice(0, 40);
  }, [items, q]);

  const done = (message: string) => {
    notify?.({ type: "success", message });
    onAdded();
  };

  const fail = (e: unknown) =>
    notify?.({ type: "error", message: "Could not add it", description: e instanceof ShareError ? e.message : e instanceof Error ? e.message : undefined });

  const addFromLibrary = async (item: StashItem) => {
    setBusy(item.id);
    try {
      const res = await addEntry(collectionId, { itemId: item.id });
      done(res.duplicate ? "Already in this collection" : `Added "${(item.title ?? "item").slice(0, 40)}"`);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const fields = (): EntryFields => {
    const f: EntryFields = { title: title.trim(), note: note.trim() };
    if (url.trim()) f.url = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    if (kind === "trip") {
      f.category = category;
      if (place.trim()) f.place = place.trim();
      if (day) f.day = Number(day);
    }
    if (kind === "shopping") {
      if (price !== "") f.price = Number(price);
      f.currency = currency.trim().toUpperCase() || "USD";
      f.status = status;
    }
    if (kind === "recipes") {
      if (cuisine.trim()) f.cuisine = cuisine.trim();
      if (servings) f.servings = Number(servings);
      if (minutes) f.minutes = Number(minutes);
      f.ingredients = lines(ingredients);
      f.steps = lines(steps);
    }
    if (kind === "learning") {
      f.status = status;
      f.topics = topics.split(",").map((t) => t.trim()).filter(Boolean);
    }
    return f;
  };

  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await addEntry(collectionId, { fields: fields() });
      done(`Added "${title.trim().slice(0, 40)}"`);
      setTitle(""); setUrl(""); setNote(""); setPlace(""); setPrice(""); setIngredients(""); setSteps(""); setTopics("");
    } catch (e) {
      fail(e);
    } finally {
      setSaving(false);
    }
  };

  const numberField = (label: string, value: string, set: (v: string) => void, extra?: object) => (
    <TextField label={label} type="number" size="small" value={value} onChange={(e) => set(e.target.value)} inputProps={{ min: 0 }} fullWidth {...extra} />
  );

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, pr: 1 }}>
        <Typography sx={{ flex: 1, fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 19 }}>Add a {meta.noun}</Typography>
        <IconButton onClick={onClose} aria-label="Close"><X size={18} /></IconButton>
      </DialogTitle>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 2, minHeight: 40 }}>
        <Tab value="library" label="From my library" sx={{ minHeight: 40 }} />
        <Tab value="new" label={`New ${meta.noun}`} sx={{ minHeight: 40 }} />
      </Tabs>

      <DialogContent sx={{ pt: 2, minHeight: 320 }}>
        {tab === "library" ? (
          <>
            <TextField
              size="small"
              fullWidth
              placeholder="Search your library"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> }}
              inputProps={{ "aria-label": "Search your library" }}
              sx={{ mb: 1.5 }}
            />
            {results.length === 0 ? (
              <Typography color="text.secondary" variant="body2" sx={{ py: 3, textAlign: "center" }}>
                {items.length ? "Nothing matches that search." : "Your library is empty. Use the New tab to type one in."}
              </Typography>
            ) : (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 0.6, maxHeight: 340, overflowY: "auto" }}>
                {results.map((it) => {
                  const img = itemImage(it);
                  return (
                    <Box key={it.id} sx={{ display: "flex", alignItems: "center", gap: 1.2, p: 0.8, borderRadius: "12px", "&:hover": { bgcolor: "action.hover" } }}>
                      <Box sx={{ width: 48, height: 48, borderRadius: "10px", overflow: "hidden", flexShrink: 0, bgcolor: "action.hover", display: "grid", placeItems: "center" }}>
                        {img ? <Box component="img" src={img} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <PlatformBadge platform={it.platform} iconOnly />}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: 14 }} noWrap>{it.title || "Untitled"}</Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>{it.author || it.platform}</Typography>
                      </Box>
                      <Button size="small" variant="contained" disabled={busy === it.id} onClick={() => void addFromLibrary(it)}>
                        {busy === it.id ? "Adding" : "Add"}
                      </Button>
                    </Box>
                  );
                })}
              </Box>
            )}
          </>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.6, pt: 0.5 }}>
            <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} size="small" fullWidth required autoFocus />
            <TextField label="Link (optional)" value={url} onChange={(e) => setUrl(e.target.value)} size="small" fullWidth />

            {kind === "trip" && (
              <>
                <Box sx={{ display: "flex", gap: 1.2 }}>
                  <TextField select label="Category" size="small" value={category} onChange={(e) => setCategory(e.target.value)} fullWidth>
                    {TRIP_CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                  </TextField>
                  <TextField select label="Day" size="small" value={day} onChange={(e) => setDay(e.target.value)} fullWidth>
                    <MenuItem value=""><em>Unscheduled</em></MenuItem>
                    {Array.from({ length: 14 }, (_, i) => i + 1).map((d) => <MenuItem key={d} value={String(d)}>Day {d}</MenuItem>)}
                  </TextField>
                </Box>
                <TextField label="Place or address" value={place} onChange={(e) => setPlace(e.target.value)} size="small" fullWidth />
              </>
            )}

            {kind === "shopping" && (
              <Box sx={{ display: "flex", gap: 1.2 }}>
                {numberField("Price", price, setPrice, { inputProps: { min: 0, step: "0.01" } })}
                <TextField label="Currency" size="small" value={currency} onChange={(e) => setCurrency(e.target.value.slice(0, 3))} sx={{ width: 120 }} />
                <TextField select label="Status" size="small" value={status} onChange={(e) => setStatus(e.target.value)} fullWidth>
                  {SHOPPING_STATUSES.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
                </TextField>
              </Box>
            )}

            {kind === "recipes" && (
              <>
                <Box sx={{ display: "flex", gap: 1.2 }}>
                  <TextField label="Cuisine" size="small" value={cuisine} onChange={(e) => setCuisine(e.target.value)} fullWidth />
                  {numberField("Servings", servings, setServings)}
                  {numberField("Minutes", minutes, setMinutes)}
                </Box>
                <TextField label="Ingredients (one per line)" value={ingredients} onChange={(e) => setIngredients(e.target.value)} multiline minRows={3} size="small" fullWidth />
                <TextField label="Steps (one per line)" value={steps} onChange={(e) => setSteps(e.target.value)} multiline minRows={3} size="small" fullWidth />
              </>
            )}

            {kind === "learning" && (
              <Box sx={{ display: "flex", gap: 1.2 }}>
                <TextField select label="Status" size="small" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 150 }}>
                  {LEARNING_STATUSES.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
                </TextField>
                <TextField label="Topics (comma separated)" value={topics} onChange={(e) => setTopics(e.target.value)} size="small" fullWidth />
              </Box>
            )}

            <TextField label="Note" value={note} onChange={(e) => setNote(e.target.value)} multiline minRows={2} size="small" fullWidth />
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button color="inherit" onClick={onClose}>Close</Button>
        {tab === "new" && (
          <Button variant="contained" disabled={!title.trim() || saving} onClick={() => void save()}>
            {saving ? "Adding" : `Add ${meta.noun}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};
