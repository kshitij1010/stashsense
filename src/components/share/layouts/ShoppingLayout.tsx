import { useMemo } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { CheckCircle2, HandHeart, ShoppingBag, Tag, Wallet } from "lucide-react";
import { EntryCover, EntryMeta } from "../EntryBits";
import { PersonAvatar } from "../ShareDialog";
import { ShareError, canComment, claimEntry, updateEntry } from "../../../lib/share";
import { money } from "../../../lib/collectionKinds";
import { byScore, type LayoutProps } from "./types";
import type { CollectionEntry } from "../../../lib/types";

/**
 * Shopping layout: a product grid with a prominent price, a clear "claimed by" badge and
 * a one-tap claim. A summary bar totals what is wanted, claimed and bought, split per
 * person, so the group can see who is covering what.
 */
export const ShoppingLayout: React.FC<LayoutProps> = ({ entries, me, role, onOpen, onChanged }) => {
  const { open: notify } = useNotification();
  const interactive = canComment(role);

  const summary = useMemo(() => {
    const cur = entries.find((e) => e.currency)?.currency || "USD";
    let total = 0;
    let bought = 0;
    let claimed = 0;
    const perPerson = new Map<string, number>();
    for (const e of entries) {
      const p = Number(e.price ?? 0) || 0;
      total += p;
      if (e.status === "bought") bought += p;
      if (e.claimed_by) {
        claimed += p;
        const who = e.claimed_by_name || "Someone";
        perPerson.set(who, (perPerson.get(who) ?? 0) + p);
      }
    }
    return { cur, total, bought, claimed, perPerson: Array.from(perPerson.entries()).sort((a, b) => b[1] - a[1]) };
  }, [entries]);

  const act = async (title: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      onChanged();
    } catch (e) {
      notify?.({ type: "error", message: title, description: e instanceof ShareError ? e.message : e instanceof Error ? e.message : undefined });
    }
  };

  const sorted = useMemo(() => [...entries].sort((a, b) => Number(a.status === "bought") - Number(b.status === "bought") || byScore(a, b)), [entries]);

  const card = (e: CollectionEntry, i: number) => {
    const mine = e.claimed_by === me.id;
    const bought = e.status === "bought";
    return (
      <Card
        key={e.id}
        className="ss-fade-in"
        sx={{ overflow: "hidden", display: "flex", flexDirection: "column", opacity: bought ? 0.72 : 1, animationDelay: `${Math.min(i, 10) * 40}ms`, transition: "transform .2s ease, box-shadow .2s ease", "&:hover": { transform: "translateY(-3px)", boxShadow: "0 12px 28px rgba(90,50,200,0.16)" } }}
      >
        <Box onClick={() => onOpen(e)} sx={{ cursor: "pointer", position: "relative" }}>
          <EntryCover entry={e} height={150} color="#F59E0B" icon={<ShoppingBag size={32} />} />
          {bought && (
            <Chip size="small" icon={<CheckCircle2 size={13} />} label="Bought" color="success" sx={{ position: "absolute", top: 10, left: 10, fontWeight: 700 }} />
          )}
        </Box>
        <Box sx={{ p: 1.8, display: "flex", flexDirection: "column", flex: 1 }}>
          <Typography onClick={() => onOpen(e)} sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 16, lineHeight: 1.25, cursor: "pointer" }}>
            {e.title || "Untitled"}
          </Typography>
          <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 800, fontSize: 22, mt: 0.6, color: e.price == null ? "text.secondary" : "text.primary" }}>
            {e.price == null ? "No price yet" : money(e.price, e.currency)}
          </Typography>

          <Box sx={{ mt: 1, minHeight: 30, display: "flex", alignItems: "center", gap: 1 }}>
            {e.claimed_by ? (
              <Chip
                size="small"
                color={mine ? "primary" : "default"}
                avatar={<Box component="span" sx={{ display: "contents" }}><PersonAvatar name={e.claimed_by_name || "?"} size={20} /></Box>}
                label={mine ? "You are getting this" : `${e.claimed_by_name} is getting this`}
                sx={{ fontWeight: 700, maxWidth: "100%" }}
              />
            ) : (
              <Typography variant="caption" color="text.secondary">Nobody has claimed this yet</Typography>
            )}
          </Box>

          <Box sx={{ flex: 1 }} />
          <Box sx={{ display: "flex", gap: 0.8, mt: 1.2, flexWrap: "wrap" }}>
            {interactive && !e.claimed_by && !bought && (
              <Button size="small" variant="contained" startIcon={<HandHeart size={14} />} onClick={() => void act("Could not claim it", () => claimEntry(e.id))}>
                I'll get it
              </Button>
            )}
            {interactive && mine && !bought && (
              <>
                <Button size="small" variant="outlined" startIcon={<CheckCircle2 size={14} />} onClick={() => void act("Could not mark it bought", () => updateEntry(e.id, { status: "bought" }))}>
                  Mark bought
                </Button>
                <Button size="small" color="inherit" onClick={() => void act("Could not release it", () => claimEntry(e.id, true))}>Release</Button>
              </>
            )}
            {interactive && bought && (mine || role === "owner") && (
              <Button size="small" color="inherit" onClick={() => void act("Could not undo that", () => updateEntry(e.id, { status: "wanted" }))}>Undo</Button>
            )}
          </Box>
          <EntryMeta entry={e} />
        </Box>
      </Card>
    );
  };

  return (
    <Box>
      <Card sx={{ p: 2, mb: 3, background: (t) => (t.palette.mode === "dark" ? "rgba(245,158,11,0.1)" : "linear-gradient(135deg,rgba(245,158,11,0.1),rgba(124,58,237,0.07))") }}>
        <Box sx={{ display: "flex", gap: 3, flexWrap: "wrap", alignItems: "center" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
            <Wallet size={22} color="#F59E0B" />
            <Box>
              <Typography variant="caption" color="text.secondary">Wishlist total</Typography>
              <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 800, fontSize: 22, lineHeight: 1.1 }}>{money(summary.total, summary.cur) || "-"}</Typography>
            </Box>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">Claimed</Typography>
            <Typography sx={{ fontWeight: 800 }}>{money(summary.claimed, summary.cur) || "-"}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">Bought</Typography>
            <Typography sx={{ fontWeight: 800 }}>{money(summary.bought, summary.cur) || "-"}</Typography>
          </Box>
          {summary.perPerson.length > 0 && (
            <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", alignItems: "center", ml: { md: "auto" } }}>
              <Tag size={14} style={{ opacity: 0.6 }} />
              {summary.perPerson.map(([who, amount]) => (
                <Chip key={who} size="small" label={`${who}: ${money(amount, summary.cur)}`} sx={{ fontWeight: 700 }} />
              ))}
            </Box>
          )}
        </Box>
      </Card>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,1fr)", md: "repeat(3,1fr)", xl: "repeat(4,1fr)" }, gap: 2 }}>
        {sorted.map(card)}
      </Box>
    </Box>
  );
};
