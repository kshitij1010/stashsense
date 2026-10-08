import { useCallback, useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useNavigate } from "react-router";
import { CalendarClock, Copy, Printer, RefreshCw, Sparkles, Star } from "lucide-react";
import { useNotification } from "@refinedev/core";
import { metaDigest, type DigestResult } from "../../lib/meta";
import { PlatformBadge } from "../../components/ui/PlatformBadge";
import { EmptyState } from "../../components/ui/EmptyState";
import { platformMeta } from "../../lib/platforms";
import { useLibrary } from "../../contexts/library";

const asText = (d: DigestResult): string => {
  const lines: string[] = [];
  lines.push(`StashSense digest - last ${d.days} days`);
  lines.push("");
  lines.push(d.headline);
  lines.push("");
  if (d.top_topics.length) lines.push(`Themes: ${d.top_topics.join(", ")}`);
  if (d.top_tags.length) lines.push(`Top tags: ${d.top_tags.join(", ")}`);
  const plat = Object.entries(d.platforms).map(([k, n]) => `${platformMeta(k).label} ${n}`);
  if (plat.length) lines.push(`Sources: ${plat.join(", ")}`);
  if (d.highlights.length) {
    lines.push("");
    lines.push("Saved this period:");
    for (const h of d.highlights) lines.push(`- ${h.title} (${platformMeta(h.platform).label})`);
  }
  if (d.resurface.length) {
    lines.push("");
    lines.push("Worth another look:");
    for (const r of d.resurface) lines.push(`- ${r.title}`);
  }
  return lines.join("\n");
};

export const DigestPage = () => {
  const navigate = useNavigate();
  const { open } = useNotification();
  const { items } = useLibrary();
  const [days, setDays] = useState(7);
  const [digest, setDigest] = useState<DigestResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (d: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await metaDigest(d);
      if (!res || res.ok === false || typeof res.count !== "number") {
        throw new Error(res?.error || "The digest could not be built.");
      }
      setDigest(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The digest could not be built.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  const copy = async () => {
    if (!digest) return;
    try {
      await navigator.clipboard.writeText(asText(digest));
      open?.({ type: "success", message: "Digest copied" });
    } catch {
      open?.({ type: "error", message: "Could not copy", description: "Your browser blocked clipboard access." });
    }
  };

  const hasLibrary = items.some((i) => !i.is_archived);

  return (
    <Box className="ss-fade-in" sx={{ maxWidth: 900, mx: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
      <Box sx={{ display: "flex", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h4">Your digest</Typography>
          <Typography color="text.secondary">A recap of what you saved and a few things worth revisiting.</Typography>
        </Box>
        <ToggleButtonGroup exclusive size="small" value={days} onChange={(_, v) => v && setDays(v)} aria-label="Period">
          <ToggleButton value={7}>7 days</ToggleButton>
          <ToggleButton value={14}>14 days</ToggleButton>
          <ToggleButton value={30}>30 days</ToggleButton>
        </ToggleButtonGroup>
        <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => void load(days)} disabled={loading}>
          Refresh
        </Button>
      </Box>

      {error && (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void load(days)}>Retry</Button>}>
          {error}
        </Alert>
      )}

      {loading && !digest && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Skeleton variant="rounded" height={120} />
          <Skeleton variant="rounded" height={200} />
        </Box>
      )}

      {digest && !error && (
        <>
          <Card
            sx={{
              p: { xs: 2.4, md: 3.2 },
              color: "#fff",
              background: "linear-gradient(135deg,#7C3AED 0%,#C026D3 55%,#F59E0B 130%)",
              opacity: loading ? 0.7 : 1,
              transition: "opacity .2s ease",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
              <CalendarClock size={18} />
              <Typography sx={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.4, textTransform: "uppercase" }}>
                Last {digest.days} days
              </Typography>
            </Box>
            <Typography variant="h5" sx={{ lineHeight: 1.3 }}>{digest.headline}</Typography>
            <Box sx={{ display: "flex", gap: 1, mt: 2, flexWrap: "wrap" }}>
              <Chip sx={{ bgcolor: "rgba(255,255,255,0.22)", color: "#fff" }} label={`${digest.count} saved`} />
              <Chip sx={{ bgcolor: "rgba(255,255,255,0.22)", color: "#fff" }} icon={<Star size={14} color="#fff" />} label={`${digest.favorites} favorites`} />
            </Box>
          </Card>

          {digest.count === 0 ? (
            <EmptyState
              kind="empty-library"
              compact
              title="Nothing saved in this period"
              body={hasLibrary ? "Try a longer period, or save something new." : "Add a few items and your digest will appear here."}
            />
          ) : (
            <Box sx={{ display: "grid", gap: 2.4, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
              <Card sx={{ p: 2.6 }}>
                <Typography variant="h6" sx={{ fontSize: 17, mb: 1.4 }}>Recurring themes</Typography>
                <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap" }}>
                  {digest.top_topics.length ? digest.top_topics.map((t) => <Chip key={t} label={t} />) : <Typography color="text.secondary">No themes yet.</Typography>}
                </Box>
                <Typography variant="h6" sx={{ fontSize: 17, mt: 2.6, mb: 1.4 }}>Most-used tags</Typography>
                <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap" }}>
                  {digest.top_tags.length ? digest.top_tags.map((t) => <Chip key={t} variant="outlined" label={t} />) : <Typography color="text.secondary">No tags yet.</Typography>}
                </Box>
              </Card>

              <Card sx={{ p: 2.6 }}>
                <Typography variant="h6" sx={{ fontSize: 17, mb: 1.4 }}>Where it came from</Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {Object.entries(digest.platforms)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, n]) => (
                      <Box key={k} sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
                        <PlatformBadge platform={k} />
                        <Box sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: "action.hover", overflow: "hidden" }}>
                          <Box sx={{ height: "100%", width: `${Math.round((n / digest.count) * 100)}%`, background: "linear-gradient(90deg,#7C3AED,#F59E0B)" }} />
                        </Box>
                        <Typography sx={{ fontWeight: 700, width: 24, textAlign: "right" }}>{n}</Typography>
                      </Box>
                    ))}
                </Box>
              </Card>

              <Card sx={{ p: 2.6, gridColumn: { md: "1 / -1" } }}>
                <Typography variant="h6" sx={{ fontSize: 17, mb: 1.4 }}>Saved this period</Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {digest.highlights.map((h) => (
                    <Box
                      key={h.id}
                      role="link"
                      tabIndex={0}
                      onClick={() => navigate(`/item/${h.id}`)}
                      onKeyDown={(e) => e.key === "Enter" && navigate(`/item/${h.id}`)}
                      sx={{ display: "flex", gap: 1.4, p: 1.2, borderRadius: "12px", cursor: "pointer", border: 1, borderColor: "divider", transition: "transform .2s ease, box-shadow .2s ease", "&:hover": { transform: "translateY(-2px)", boxShadow: 3 } }}
                    >
                      <PlatformBadge platform={h.platform} iconOnly size="md" />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700 }} noWrap>{h.title}</Typography>
                        {h.summary && <Typography variant="body2" color="text.secondary" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{h.summary}</Typography>}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Card>

              {digest.resurface.length > 0 && (
                <Card sx={{ p: 2.6, gridColumn: { md: "1 / -1" } }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.4 }}>
                    <Sparkles size={18} color="#F59E0B" />
                    <Typography variant="h6" sx={{ fontSize: 17 }}>Worth another look</Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.4 }}>
                    Older saves you never added a note to.
                  </Typography>
                  <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                    {digest.resurface.map((r) => (
                      <Chip key={r.id} clickable onClick={() => navigate(`/item/${r.id}`)} label={r.title} sx={{ maxWidth: 320 }} />
                    ))}
                  </Box>
                </Card>
              )}
            </Box>
          )}

          <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
            <Button startIcon={<Copy size={16} />} onClick={() => void copy()}>Copy as text</Button>
            <Button startIcon={<Printer size={16} />} onClick={() => window.print()}>Print</Button>
          </Box>
        </>
      )}
    </Box>
  );
};
