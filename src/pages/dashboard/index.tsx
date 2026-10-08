import { useMemo } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { useNavigate } from "react-router";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RTooltip } from "recharts";
import { Archive, FolderOpen, Library, Plus, Star } from "lucide-react";
import { useLibrary } from "../../contexts/library";
import { EmptyState } from "../../components/ui/EmptyState";
import { ItemCard } from "../../components/items/ItemCard";
import { TagChip, hashIndex } from "../../components/ui/TagChip";
import { PlatformBadge } from "../../components/ui/PlatformBadge";
import { platformMeta } from "../../lib/platforms";
import { stem } from "../../lib/semantic";

const PLATFORM_COLORS: Record<string, string> = {
  youtube: "#FF0000",
  instagram: "#E1306C",
  linkedin: "#0A66C2",
  x: "#111111",
  tiktok: "#25F4EE",
  reddit: "#FF4500",
  github: "#24292F",
  web: "#64748B",
  note: "#D97706",
  image: "#0D9488",
};

const STAT_STYLES = [
  "linear-gradient(135deg,#7C3AED,#A78BFA)",
  "linear-gradient(135deg,#F59E0B,#FBBF24)",
  "linear-gradient(135deg,#C026D3,#E879F9)",
  "linear-gradient(135deg,#0EA5E9,#38BDF8)",
];

const Panel: React.FC<{ title: string; subtitle?: string; children: React.ReactNode; action?: React.ReactNode }> = ({ title, subtitle, children, action }) => (
  <Card sx={{ p: 2.6, height: "100%" }}>
    <Box sx={{ display: "flex", alignItems: "flex-start", mb: 2 }}>
      <Box sx={{ flex: 1 }}>
        <Typography variant="h6" sx={{ fontSize: 17 }}>{title}</Typography>
        {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
      </Box>
      {action}
    </Box>
    {children}
  </Card>
);

export const DashboardPage = () => {
  const { items, collections, loading, openQuickAdd } = useLibrary();
  const navigate = useNavigate();

  const live = useMemo(() => items.filter((i) => !i.is_archived), [items]);

  const stats = useMemo(
    () => [
      { label: "Saved items", value: live.length, icon: Library, to: "/" },
      { label: "Favorites", value: live.filter((i) => i.is_favorite).length, icon: Star, to: "/favorites" },
      { label: "Collections", value: collections.length, icon: FolderOpen, to: "/collections" },
      { label: "Archived", value: items.length - live.length, icon: Archive, to: "/archive" },
    ],
    [live, items, collections]
  );

  const recent = useMemo(
    () => [...live].sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()).slice(0, 6),
    [live]
  );

  const topTags = useMemo(() => {
    const m = new Map<string, number>();
    live.forEach((i) => (i.tags ?? []).forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [live]);

  const perPlatform = useMemo(() => {
    const m = new Map<string, number>();
    live.forEach((i) => m.set(i.platform, (m.get(i.platform) ?? 0) + 1));
    return [...m.entries()].map(([k, v]) => ({ key: k, name: platformMeta(k).label, value: v })).sort((a, b) => b.value - a.value);
  }, [live]);

  const topicCloud = useMemo(() => {
    const m = new Map<string, { label: string; n: number }>();
    live.forEach((i) =>
      [...(i.topics ?? []), ...(i.hashtags ?? [])].forEach((raw) => {
        const label = raw.replace(/^#/, "").toLowerCase().trim();
        if (label.length < 3) return;
        const k = stem(label);
        const cur = m.get(k);
        m.set(k, { label: cur?.label ?? label, n: (cur?.n ?? 0) + 1 });
      })
    );
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 40);
  }, [live]);

  const maxTopic = Math.max(1, ...topicCloud.map((t) => t.n));
  const maxTag = Math.max(1, ...topTags.map((t) => t[1]));

  if (loading) {
    return (
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(4,1fr)" } }}>
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={110} sx={{ borderRadius: "16px" }} />)}
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: "16px", gridColumn: "1 / -1" }} />
      </Box>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        kind="empty-library"
        title="Your dashboard will fill up as you save"
        body="Stash a few links, screenshots or notes and this page will show what you collect most."
        action={<Button variant="contained" size="large" startIcon={<Plus size={18} />} onClick={() => openQuickAdd()}>Stash your first item</Button>}
      />
    );
  }

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4">Dashboard</Typography>
        <Typography color="text.secondary">A snapshot of what you have been saving.</Typography>
      </Box>

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "repeat(2,1fr)", md: "repeat(4,1fr)" }, mb: 2.5 }}>
        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <Card
              key={s.label}
              className="ss-fade-in"
              onClick={() => navigate(s.to)}
              sx={{ p: 2.2, cursor: "pointer", animationDelay: `${i * 70}ms`, transition: "transform .2s ease, box-shadow .2s ease", "&:hover": { transform: "translateY(-4px)", boxShadow: "0 14px 30px rgba(90,50,200,0.16)" } }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <Box sx={{ width: 44, height: 44, borderRadius: "14px", background: STAT_STYLES[i], color: "#fff", display: "grid", placeItems: "center" }}>
                  <Icon size={21} />
                </Box>
                <Box>
                  <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 28, lineHeight: 1 }}>{s.value}</Typography>
                  <Typography variant="caption" color="text.secondary">{s.label}</Typography>
                </Box>
              </Box>
            </Card>
          );
        })}
      </Box>

      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, mb: 2.5 }}>
        <Panel title="Items per platform" subtitle="Where your saves come from">
          {perPlatform.length === 0 ? (
            <Typography color="text.secondary">Nothing to chart yet.</Typography>
          ) : (
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexDirection: { xs: "column", sm: "row" } }}>
              <Box sx={{ width: { xs: "100%", sm: 210 }, height: 210, flexShrink: 0 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={perPlatform} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={3} stroke="none">
                      {perPlatform.map((p) => <Cell key={p.key} fill={PLATFORM_COLORS[p.key] ?? "#64748B"} />)}
                    </Pie>
                    <RTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
              <Box sx={{ flex: 1, width: "100%", display: "flex", flexDirection: "column", gap: 1.1 }}>
                {perPlatform.map((p) => (
                  <Box key={p.key} sx={{ display: "flex", alignItems: "center", gap: 1.2, cursor: "pointer" }} onClick={() => navigate(`/?platform=${p.key}`)}>
                    <PlatformBadge platform={p.key} />
                    <Box sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: "action.hover", overflow: "hidden" }}>
                      <Box sx={{ width: `${(p.value / live.length) * 100}%`, height: "100%", bgcolor: PLATFORM_COLORS[p.key] ?? "#64748B", borderRadius: 4, transition: "width .6s ease" }} />
                    </Box>
                    <Typography sx={{ fontWeight: 700, fontSize: 14, minWidth: 22, textAlign: "right" }}>{p.value}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          )}
        </Panel>

        <Panel title="Most-used tags" subtitle="Your own tags, ranked">
          {topTags.length === 0 ? (
            <Typography color="text.secondary">Add tags to items and your favourites will rank here. Suggested tags are on every item page.</Typography>
          ) : (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.2 }}>
              {topTags.map(([t, n]) => (
                <Box key={t} sx={{ display: "flex", alignItems: "center", gap: 1.4, cursor: "pointer" }} onClick={() => navigate(`/?tag=${encodeURIComponent(t)}`)}>
                  <Box sx={{ width: 120, flexShrink: 0 }}><TagChip label={t} /></Box>
                  <Box sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: "action.hover", overflow: "hidden" }}>
                    <Box sx={{ width: `${(n / maxTag) * 100}%`, height: "100%", borderRadius: 4, background: "linear-gradient(90deg,#7C3AED,#F59E0B)", transition: "width .6s ease" }} />
                  </Box>
                  <Typography sx={{ fontWeight: 700, fontSize: 14, minWidth: 22, textAlign: "right" }}>{n}</Typography>
                </Box>
              ))}
            </Box>
          )}
        </Panel>
      </Box>

      <Box sx={{ mb: 2.5 }}>
        <Panel title="Topic cloud" subtitle="Bigger means it comes up more often. Click to search.">
          {topicCloud.length === 0 ? (
            <Typography color="text.secondary">Topics appear here once items have been analysed.</Typography>
          ) : (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", alignItems: "baseline", justifyContent: "center", py: 1 }}>
              {topicCloud.map((t) => {
                const scale = t.n / maxTopic;
                const colors = ["#7C3AED", "#C026D3", "#F59E0B", "#0EA5E9", "#10B981", "#EC4899"];
                return (
                  <Box
                    key={t.label}
                    component="button"
                    onClick={() => navigate(`/?q=${encodeURIComponent(t.label)}`)}
                    sx={{
                      border: 0,
                      bgcolor: "transparent",
                      cursor: "pointer",
                      fontFamily: "'Quicksand', sans-serif",
                      fontWeight: 700,
                      fontSize: 14 + scale * 30,
                      color: colors[hashIndex(t.label, colors.length)],
                      opacity: 0.55 + scale * 0.45,
                      p: 0,
                      lineHeight: 1.2,
                      transition: "transform .2s ease, opacity .2s ease",
                      "&:hover": { transform: "scale(1.12)", opacity: 1 },
                    }}
                  >
                    {t.label}
                  </Box>
                );
              })}
            </Box>
          )}
        </Panel>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
        <Typography variant="h5" sx={{ flex: 1 }}>Recently added</Typography>
        <Button onClick={() => navigate("/")}>View all</Button>
      </Box>
      <Box sx={{ columnCount: { xs: 1, sm: 2, md: 3, lg: 6 }, columnGap: "16px" }}>
        {recent.map((r, i) => <ItemCard key={r.id} item={r} index={i} />)}
      </Box>
    </Box>
  );
};
