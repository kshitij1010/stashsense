import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Collapse from "@mui/material/Collapse";
import FormControlLabel from "@mui/material/FormControlLabel";
import Typography from "@mui/material/Typography";
import { ChevronDown, ChefHat, Clock, Soup, Users } from "lucide-react";
import { EntryCover, EntryMeta } from "../EntryBits";
import { byScore, type LayoutProps } from "./types";
import type { CollectionEntry } from "../../../lib/types";

const RecipeCard: React.FC<{ e: CollectionEntry; onOpen: () => void; index: number }> = ({ e, onOpen, index }) => {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const ing = e.ingredients ?? [];
  const steps = e.steps ?? [];
  const hasDetail = ing.length > 0 || steps.length > 0;

  return (
    <Card className="ss-fade-in" sx={{ overflow: "hidden", animationDelay: `${Math.min(index, 10) * 40}ms`, breakInside: "avoid", mb: 2 }}>
      <Box onClick={onOpen} sx={{ cursor: "pointer" }}>
        <EntryCover entry={e} height={150} color="#EF4444" icon={<ChefHat size={34} />} />
      </Box>
      <Box sx={{ p: 2 }}>
        <Box sx={{ display: "flex", gap: 0.7, flexWrap: "wrap", mb: 0.8 }}>
          {e.cuisine && <Chip size="small" icon={<Soup size={13} />} label={e.cuisine} sx={{ height: 22, fontWeight: 700 }} />}
          {!!e.minutes && <Chip size="small" icon={<Clock size={13} />} label={`${e.minutes} min`} sx={{ height: 22 }} />}
          {!!e.servings && <Chip size="small" icon={<Users size={13} />} label={`Serves ${e.servings}`} sx={{ height: 22 }} />}
        </Box>
        <Typography onClick={onOpen} sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 17, lineHeight: 1.25, cursor: "pointer" }}>
          {e.title || "Untitled recipe"}
        </Typography>
        {e.summary && !open && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {e.summary}
          </Typography>
        )}

        {hasDetail && (
          <Box
            role="button"
            tabIndex={0}
            onClick={() => setOpen((o) => !o)}
            onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && setOpen((o) => !o)}
            aria-expanded={open}
            sx={{ display: "flex", alignItems: "center", gap: 0.6, mt: 1.2, cursor: "pointer", color: "primary.main", fontWeight: 700, fontSize: 13.5 }}
          >
            {ing.length} ingredients, {steps.length} steps
            <ChevronDown size={15} style={{ transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
          </Box>
        )}

        <Collapse in={open} unmountOnExit>
          {ing.length > 0 && (
            <Box sx={{ mt: 1.2 }}>
              <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1, color: "text.secondary" }}>Ingredients</Typography>
              <Box sx={{ display: "flex", flexDirection: "column" }}>
                {ing.map((line, i) => (
                  <FormControlLabel
                    key={i}
                    sx={{ m: 0, "& .MuiTypography-root": { fontSize: 14, textDecoration: done[i] ? "line-through" : "none", opacity: done[i] ? 0.55 : 1 } }}
                    control={<Checkbox size="small" checked={!!done[i]} onChange={(ev) => setDone((d) => ({ ...d, [i]: ev.target.checked }))} sx={{ py: 0.3 }} />}
                    label={line}
                  />
                ))}
              </Box>
            </Box>
          )}
          {steps.length > 0 && (
            <Box sx={{ mt: 1.2 }}>
              <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1, color: "text.secondary" }}>Steps</Typography>
              <Box component="ol" sx={{ m: 0, pl: 2.6, display: "flex", flexDirection: "column", gap: 0.8 }}>
                {steps.map((s, i) => <Typography key={i} component="li" variant="body2" sx={{ lineHeight: 1.55 }}>{s}</Typography>)}
              </Box>
            </Box>
          )}
        </Collapse>
        <EntryMeta entry={e} />
      </Box>
    </Card>
  );
};

/**
 * Recipes layout: a masonry of recipe cards. Each card shows cuisine, time and servings,
 * and expands in place to a tickable ingredient list and numbered steps. A cuisine filter
 * appears once the collection has more than one cuisine.
 */
export const RecipesLayout: React.FC<LayoutProps> = ({ entries, onOpen }) => {
  const [cuisine, setCuisine] = useState<string | null>(null);

  const cuisines = useMemo(() => {
    const seen = new Map<string, number>();
    for (const e of entries) if (e.cuisine) seen.set(e.cuisine, (seen.get(e.cuisine) ?? 0) + 1);
    return Array.from(seen.entries()).sort((a, b) => b[1] - a[1]);
  }, [entries]);

  const shown = useMemo(
    () => [...entries].filter((e) => !cuisine || e.cuisine === cuisine).sort(byScore),
    [entries, cuisine]
  );

  return (
    <Box>
      {cuisines.length > 1 && (
        <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", mb: 2.5 }}>
          <Chip label="All cuisines" onClick={() => setCuisine(null)} color={cuisine === null ? "primary" : "default"} sx={{ fontWeight: 700 }} />
          {cuisines.map(([c, n]) => (
            <Chip key={c} label={`${c} (${n})`} onClick={() => setCuisine(cuisine === c ? null : c)} color={cuisine === c ? "primary" : "default"} sx={{ fontWeight: 700 }} />
          ))}
        </Box>
      )}
      <Box sx={{ columnCount: { xs: 1, sm: 2, lg: 3 }, columnGap: "16px" }}>
        {shown.map((e, i) => <RecipeCard key={e.id} e={e} index={i} onOpen={() => onOpen(e)} />)}
      </Box>
    </Box>
  );
};
