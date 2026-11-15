import { useEffect, useMemo, useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { Link as RouterLink, useNavigate, useParams } from "react-router";
import {
  Archive,
  ArchiveRestore,
  AudioLines,
  Building2,
  Calendar,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderPlus,
  Globe,
  Hash,
  Languages,
  ListChecks,
  MapPin,
  MessageCircle,
  Package,
  Save,
  Smile,
  Sparkles,
  Star,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useLibrary } from "../../contexts/library";
import { PlatformBadge } from "../../components/ui/PlatformBadge";
import { TagChip } from "../../components/ui/TagChip";
import { EmptyState } from "../../components/ui/EmptyState";
import { ItemCard } from "../../components/items/ItemCard";
import { TranscriptPanel } from "../../components/items/TranscriptPanel";
import { VideoExplainer } from "../../components/items/VideoExplainer";
import { VideoChat } from "../../components/items/VideoChat";
import { ItemRetag } from "../../components/items/ItemRetag";
import { StructuredCard } from "../../components/items/StructuredCard";
import { MasonryGrid } from "../../components/items/MasonryGrid";
import { CONTENT_TYPES, LANGUAGE_NAMES, SENTIMENTS, platformMeta } from "../../lib/platforms";
import { findRelated } from "../../lib/semantic";
import type { StashItem } from "../../lib/types";

const splitEntity = (e: string): { kind: string; name: string } => {
  const i = e.indexOf(":");
  if (i > 0 && ["person", "company", "product", "place"].includes(e.slice(0, i))) {
    return { kind: e.slice(0, i), name: e.slice(i + 1) };
  }
  return { kind: "product", name: e };
};

const ENTITY_ICON: Record<string, React.ReactElement> = {
  person: <User size={13} />,
  company: <Building2 size={13} />,
  product: <Package size={13} />,
  place: <MapPin size={13} />,
};

/** Editable fields of an item, copied so edits stay local until saved. */
const draftFrom = (item: StashItem): Partial<StashItem> => ({
  title: item.title ?? "",
  summary: item.summary ?? "",
  author: item.author ?? "",
  content_type: item.content_type ?? "",
  sentiment: item.sentiment ?? "neutral",
  language: item.language ?? "en",
  posted_at: item.posted_at ?? null,
  notes: item.notes ?? "",
  extracted_text: item.extracted_text ?? "",
  topics: item.topics ?? [],
  entities: item.entities ?? [],
  hashtags: item.hashtags ?? [],
  tags: item.tags ?? [],
});

const youtubeId = (embed?: string | null): string | null => (embed?.startsWith("yt:") ? embed.slice(3) : null);

const toLocalDate = (s?: string | null) => (s ? s.slice(0, 10) : "");

const Section: React.FC<{ title: string; icon?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }> = ({
  title,
  icon,
  children,
  action,
}) => (
  <Card sx={{ p: 2.4 }}>
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.6 }}>
      {icon}
      <Typography variant="h6" sx={{ fontSize: 16, flex: 1 }}>
        {title}
      </Typography>
      {action}
    </Box>
    {children}
  </Card>
);

const Preview: React.FC<{ item: StashItem }> = ({ item }) => {
  const yt = youtubeId(item.embed_html);
  const meta = platformMeta(item.platform);
  const [broken, setBroken] = useState(false);
  const img = item.image_url || item.thumbnail_url;

  if (yt) {
    const isShort = /\/shorts\//.test(item.url ?? "");
    return (
      <Box
        sx={{
          position: "relative",
          width: "100%",
          maxWidth: isShort ? 360 : "100%",
          mx: "auto",
          aspectRatio: isShort ? "9 / 16" : "16 / 9",
          borderRadius: "16px",
          overflow: "hidden",
          bgcolor: "#000",
        }}
      >
        <iframe
          title={item.title ?? "YouTube video"}
          src={`https://www.youtube-nocookie.com/embed/${yt}`}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </Box>
    );
  }

  if (item.platform === "x" && item.embed_html && !item.embed_html.startsWith("yt:")) {
    return (
      <Box
        sx={{
          p: 2,
          borderRadius: "16px",
          border: 1,
          borderColor: "divider",
          bgcolor: "background.default",
          "& blockquote": { m: 0, fontFamily: "inherit", fontSize: 16, lineHeight: 1.5 },
          "& a": { color: "primary.main" },
        }}
        dangerouslySetInnerHTML={{ __html: item.embed_html.replace(/<script[\s\S]*?<\/script>/gi, "") }}
      />
    );
  }

  if (img && !broken) {
    return (
      <Box
        component="img"
        src={img}
        alt={item.title ?? ""}
        onError={() => setBroken(true)}
        sx={{ width: "100%", maxHeight: 640, objectFit: item.kind === "image" ? "contain" : "cover", borderRadius: "16px", bgcolor: "action.hover", display: "block" }}
      />
    );
  }

  const Icon = meta.icon;
  return (
    <Box sx={{ background: meta.bg, color: "#fff", borderRadius: "16px", minHeight: 220, display: "grid", placeItems: "center", p: 3, textAlign: "center" }}>
      <Box>
        <Icon size={54} strokeWidth={1.4} />
        <Typography sx={{ mt: 1.5, fontWeight: 700, fontSize: 17, fontFamily: "'Quicksand'" }}>
          {item.kind === "note" ? "Your note" : "No public preview available"}
        </Typography>
        {item.kind !== "note" && (
          <Typography sx={{ opacity: 0.85, fontSize: 13.5, mt: 0.5 }}>
            This post may need a login. The summary below plus your notes keep it searchable.
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export const ItemPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { open } = useNotification();
  const { items, loading, patchItem, removeItem, collections, collectionIdsForItem, addItemsToCollection, removeItemFromCollection, createCollection } = useLibrary();
  const item = items.find((i) => i.id === id);

  const [draft, setDraft] = useState<Partial<StashItem>>(() => (item ? draftFrom(item) : {}));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [collAnchor, setCollAnchor] = useState<HTMLElement | null>(null);
  const [newColl, setNewColl] = useState("");

  useEffect(() => {
    if (item) {
      setDraft(draftFrom(item));
      setDirty(false);
    }
    // only reset when navigating to a different item or when it first loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const related = useMemo(() => (item ? findRelated(item, items, 6) : []), [item, items]);
  const allTags = useMemo(() => [...new Set(items.flatMap((i) => i.tags ?? []))], [items]);
  const memberOf = item ? collectionIdsForItem(item.id) : [];

  const set = <K extends keyof StashItem>(k: K, v: StashItem[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setDirty(true);
  };

  if (loading && !item) {
    return (
      <Stack spacing={2}>
        <Skeleton variant="rounded" height={40} width={260} />
        <Skeleton variant="rounded" height={380} sx={{ borderRadius: "16px" }} />
      </Stack>
    );
  }

  if (!item) {
    return (
      <EmptyState
        kind="no-results"
        title="We couldn't find that item"
        body="It may have been deleted. Head back to your library."
        action={<Button variant="contained" onClick={() => navigate("/")}>Back to library</Button>}
      />
    );
  }

  const save = async () => {
    setSaving(true);
    try {
      await patchItem(item.id, {
        ...draft,
        title: (draft.title ?? "").trim() || "Untitled",
        author: draft.author || null,
        posted_at: draft.posted_at || null,
      });
      setDirty(false);
      open?.({ type: "success", message: "Saved", description: "Your changes are stored in your library." });
    } catch (e) {
      open?.({ type: "error", message: "Could not save", description: e instanceof Error ? e.message : "Please try again." });
    } finally {
      setSaving(false);
    }
  };

  /**
   * Append a block to the notes and store it right away. Only the notes field is
   * written, so other unsaved edits in the draft are left alone, and the visible
   * notes box is updated so a later Save cannot overwrite the appended text.
   */
  const appendToNotes = async (block: string) => {
    const current = (draft.notes ?? item.notes ?? "").trimEnd();
    const next = current ? `${current}\n\n${block}` : block;
    await patchItem(item.id, { notes: next });
    setDraft((d) => ({ ...d, notes: next }));
  };

  const acceptSuggestion = (t: string) => {
    if ((draft.tags ?? []).includes(t)) return;
    set("tags", [...(draft.tags ?? []), t]);
  };

  const suggestions = (item.suggested_tags ?? []).filter((t) => !(draft.tags ?? []).includes(t));
  const meta = platformMeta(item.platform);

  return (
    <Box className="ss-fade-in">
      <Breadcrumbs separator={<ChevronRight size={14} />} sx={{ mb: 1.5, fontSize: 13 }}>
        <Link component={RouterLink} to="/" underline="hover" color="text.secondary">
          Library
        </Link>
        <Typography sx={{ fontSize: 13, fontWeight: 700 }} noWrap>
          {item.title || "Untitled"}
        </Typography>
      </Breadcrumbs>

      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.2, mb: 2.5 }}>
        <PlatformBadge platform={item.platform} size="md" />
        <Typography variant="h4" sx={{ flex: "1 1 320px", fontSize: { xs: 22, md: 30 }, lineHeight: 1.2 }}>
          {item.title || "Untitled"}
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button
            variant="outlined"
            color={item.is_favorite ? "secondary" : "inherit"}
            startIcon={<Star size={16} fill={item.is_favorite ? "#F59E0B" : "none"} />}
            onClick={() => void patchItem(item.id, { is_favorite: !item.is_favorite })}
          >
            {item.is_favorite ? "Favorited" : "Favorite"}
          </Button>
          <Button variant="outlined" color="inherit" startIcon={<FolderPlus size={16} />} onClick={(e) => setCollAnchor(e.currentTarget)}>
            Collections{memberOf.length ? ` (${memberOf.length})` : ""}
          </Button>
          <Button
            variant="outlined"
            color="inherit"
            startIcon={item.is_archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
            onClick={async () => {
              await patchItem(item.id, { is_archived: !item.is_archived });
              open?.({ type: "success", message: item.is_archived ? "Restored to library" : "Archived" });
            }}
          >
            {item.is_archived ? "Restore" : "Archive"}
          </Button>
          <IconButton color="error" onClick={() => setConfirmDelete(true)} aria-label="Delete item">
            <Trash2 size={19} />
          </IconButton>
        </Box>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1.1fr) minmax(0,1fr)" }, gap: 2.5, alignItems: "start" }}>
        {/* Left: preview + text */}
        <Stack spacing={2.5}>
          <Preview item={item} />

          {item.url && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
              <Button
                variant="contained"
                component="a"
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                startIcon={<ExternalLink size={16} />}
              >
                Open on {meta.label}
              </Button>
              <Button
                variant="text"
                color="inherit"
                startIcon={<Copy size={15} />}
                onClick={() => {
                  void navigator.clipboard?.writeText(item.url!).catch(() => undefined);
                  open?.({ type: "success", message: "Link copied" });
                }}
              >
                Copy link
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 320 }}>
                {item.url}
              </Typography>
            </Box>
          )}

          {item.enrich_status === "limited" && (
            <Card sx={{ p: 1.8, bgcolor: (t) => (t.palette.mode === "dark" ? "rgba(245,158,11,0.12)" : "#FFFBEB"), borderColor: "#F5D78A" }}>
              <Typography sx={{ fontSize: 13.5 }}>
                <b>Limited preview.</b> This source asked for a login, so only what is public was captured. Add your own notes below so it stays easy to find.
              </Typography>
            </Card>
          )}

          <StructuredCard item={item} />

          <Section title="Summary" icon={<Globe size={17} />}>
            <TextField
              multiline
              minRows={3}
              fullWidth
              value={draft.summary ?? ""}
              onChange={(e) => set("summary", e.target.value)}
              placeholder="A 2-3 sentence summary"
            />
          </Section>

          {(item.key_points ?? []).length > 0 && (
            <Section title="Key points" icon={<ListChecks size={17} />}>
              <Box component="ul" sx={{ m: 0, pl: 2.4, display: "grid", gap: 0.8 }}>
                {(item.key_points ?? []).map((p, i) => (
                  <Typography component="li" key={i} sx={{ fontSize: 14, lineHeight: 1.55 }}>
                    {p}
                  </Typography>
                ))}
              </Box>
            </Section>
          )}

          {item.platform === "youtube" && item.url && (
            <Section title="Explain this video" icon={<Sparkles size={17} />} action={<Typography variant="caption" color="text.secondary">on demand</Typography>}>
              <VideoExplainer item={item} />
            </Section>
          )}

          {item.platform === "youtube" && item.url && (
            <Section title="Chat with this video" icon={<MessageCircle size={17} />} action={<Typography variant="caption" color="text.secondary">ask follow-ups</Typography>}>
              <VideoChat item={item} onSaveToNotes={appendToNotes} />
            </Section>
          )}

          {item.platform !== "youtube" && (
            <Section title="Smart tags" icon={<Sparkles size={17} />} action={<Typography variant="caption" color="text.secondary">Gemini</Typography>}>
              <ItemRetag item={item} />
            </Section>
          )}

          {(item.platform === "youtube" || item.transcript) && (
            <Section title="Transcript" icon={<AudioLines size={17} />} action={<Typography variant="caption" color="text.secondary">searchable</Typography>}>
              <TranscriptPanel item={item} />
            </Section>
          )}

          {(item.kind === "image" || item.extracted_text || draft.extracted_text) && (
            <Section title="Extracted text" icon={<Hash size={17} />}>
              {item.image_description && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, fontStyle: "italic" }}>
                  {item.image_description}
                </Typography>
              )}
              <TextField
                multiline
                minRows={4}
                maxRows={16}
                fullWidth
                value={draft.extracted_text ?? ""}
                onChange={(e) => set("extracted_text", e.target.value)}
                placeholder="No text was detected in this image. You can type it here."
                slotProps={{ input: { sx: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13 } } }}
              />
            </Section>
          )}

          {item.user_text && item.kind !== "note" && (
            <Section title="Text you added">
              <Typography sx={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{item.user_text}</Typography>
            </Section>
          )}

          {item.kind === "note" && (
            <Section title="Your note">
              <Typography sx={{ whiteSpace: "pre-wrap", fontSize: 15, lineHeight: 1.6 }}>{item.user_text}</Typography>
            </Section>
          )}

          <Section title="Notes" action={<Typography variant="caption" color="text.secondary">searchable</Typography>}>
            <TextField
              multiline
              minRows={4}
              fullWidth
              value={draft.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Why did you save this? Add context, ideas or follow-ups."
            />
          </Section>
        </Stack>

        {/* Right: metadata */}
        <Stack spacing={2.5}>
          <Section title="Details">
            <Stack spacing={2}>
              <TextField label="Title" value={draft.title ?? ""} onChange={(e) => set("title", e.target.value)} fullWidth />
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                <TextField
                  label="Author or handle"
                  value={draft.author ?? ""}
                  onChange={(e) => set("author", e.target.value)}
                  slotProps={{ input: { startAdornment: <User size={16} style={{ marginRight: 8, opacity: 0.6 }} /> } }}
                />
                <TextField
                  label="Original post date"
                  type="date"
                  value={toLocalDate(draft.posted_at)}
                  onChange={(e) => set("posted_at", e.target.value ? new Date(e.target.value).toISOString() : null)}
                  slotProps={{ inputLabel: { shrink: true }, input: { startAdornment: <Calendar size={16} style={{ marginRight: 8, opacity: 0.6 }} /> } }}
                  helperText={!item.posted_at && !draft.posted_at ? "Not available from the source" : undefined}
                />
                <Autocomplete
                  freeSolo
                  options={CONTENT_TYPES}
                  value={draft.content_type ?? ""}
                  onInputChange={(_, v) => set("content_type", v)}
                  renderInput={(p) => <TextField {...p} label="Content type" />}
                />
                <TextField
                  select
                  label="Sentiment"
                  value={draft.sentiment ?? "neutral"}
                  onChange={(e) => set("sentiment", e.target.value)}
                  helperText={item.sentiment_detail || undefined}
                  slotProps={{ input: { startAdornment: <Smile size={16} style={{ marginRight: 8, opacity: 0.6 }} /> } }}
                >
                  {SENTIMENTS.map((s) => (
                    <MenuItem key={s} value={s} sx={{ textTransform: "capitalize" }}>
                      {s}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField select label="Language" value={draft.language ?? "en"} onChange={(e) => set("language", e.target.value)} slotProps={{ input: { startAdornment: <Languages size={16} style={{ marginRight: 8, opacity: 0.6 }} /> } }}>
                  {Object.entries(LANGUAGE_NAMES).map(([k, v]) => (
                    <MenuItem key={k} value={k}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField label="Source" value={meta.label} disabled />
              </Box>
            </Stack>
          </Section>

          <Section title="Your tags">
            <Autocomplete
              multiple
              freeSolo
              options={allTags}
              value={draft.tags ?? []}
              onChange={(_, v) => set("tags", [...new Set(v.map((x) => String(x).trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, "-")).filter(Boolean))])}
              renderTags={(value, getTagProps) =>
                value.map((t, i) => {
                  const { key, onDelete } = getTagProps({ index: i });
                  return <TagChip key={key} label={t} onDelete={() => onDelete({} as React.SyntheticEvent)} />;
                })
              }
              renderInput={(p) => <TextField {...p} placeholder="Add a tag and press Enter" />}
            />
            {suggestions.length > 0 && (
              <Box sx={{ mt: 1.6 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  SUGGESTED - click to add
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.7, mt: 0.7 }}>
                  {suggestions.map((t) => (
                    <Chip
                      key={t}
                      size="small"
                      variant="outlined"
                      label={`+ ${t}`}
                      onClick={() => acceptSuggestion(t)}
                      sx={{ borderStyle: "dashed", fontWeight: 600 }}
                    />
                  ))}
                </Box>
              </Box>
            )}
          </Section>

          <Section title="Topics">
            <Autocomplete
              multiple
              freeSolo
              options={[]}
              value={draft.topics ?? []}
              onChange={(_, v) => set("topics", v.map((x) => String(x).trim()).filter(Boolean))}
              renderInput={(p) => <TextField {...p} placeholder="Key topics" />}
            />
          </Section>

          <Section title="People, companies, products and places" icon={<Users size={17} />}>
            <Autocomplete
              multiple
              freeSolo
              options={[]}
              value={draft.entities ?? []}
              onChange={(_, v) => set("entities", v.map((x) => String(x).trim()).filter(Boolean))}
              renderTags={(value, getTagProps) =>
                value.map((e, i) => {
                  const { key, onDelete } = getTagProps({ index: i });
                  const { kind, name } = splitEntity(e);
                  return (
                    <Chip key={key} size="small" icon={ENTITY_ICON[kind] ?? ENTITY_ICON.product} label={name} onDelete={onDelete} sx={{ fontWeight: 600 }} />
                  );
                })
              }
              renderInput={(p) => <TextField {...p} placeholder="Type person:Ada Lovelace, company:Stripe..." />}
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.8 }}>
              Tip: prefix with person:, company:, product: or place: to set the kind.
            </Typography>
          </Section>

          <Section title="Hashtags">
            <Autocomplete
              multiple
              freeSolo
              options={[]}
              value={draft.hashtags ?? []}
              onChange={(_, v) => set("hashtags", v.map((x) => String(x).trim().replace(/^#/, "")).filter(Boolean))}
              renderTags={(value, getTagProps) =>
                value.map((t, i) => {
                  const { key, onDelete } = getTagProps({ index: i });
                  return <Chip key={key} size="small" label={`#${t}`} onDelete={onDelete} variant="outlined" />;
                })
              }
              renderInput={(p) => <TextField {...p} placeholder="Hashtags from the post" />}
            />
          </Section>

          <Typography variant="caption" color="text.secondary">
            Added {item.created_at ? new Date(item.created_at).toLocaleString() : "recently"}
          </Typography>
        </Stack>
      </Box>

      {/* Sticky save bar */}
      <Box
        sx={{
          position: "sticky",
          bottom: { xs: 70, md: 16 },
          mt: 3,
          display: "flex",
          justifyContent: "center",
          pointerEvents: dirty ? "auto" : "none",
          opacity: dirty ? 1 : 0,
          transform: dirty ? "translateY(0)" : "translateY(12px)",
          transition: "opacity .25s ease, transform .25s ease",
          zIndex: 5,
        }}
      >
        <Card sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1, borderRadius: 999, boxShadow: "0 12px 40px rgba(124,58,237,0.3)" }}>
          <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>You have unsaved changes</Typography>
          <Button
            size="small"
            color="inherit"
            onClick={() => {
              setDraft(draftFrom(item));
              setDirty(false);
            }}
          >
            Discard
          </Button>
          <Button size="small" variant="contained" disabled={saving} startIcon={<Save size={15} />} onClick={() => void save()}>
            {saving ? "Saving" : "Save changes"}
          </Button>
        </Card>
      </Box>

      <Divider sx={{ my: 4 }} />

      <Box>
        <Typography variant="h5" sx={{ mb: 0.5 }}>
          Related items
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Found by shared topics, tags and meaning.
        </Typography>
        {related.length === 0 ? (
          <EmptyState compact kind="no-results" title="Nothing related yet" body="As you save more, items that share topics with this one will appear here." />
        ) : (
          <MasonryGrid>
            {related.map((r, i) => (
              <Box key={r.item.id}>
                <ItemCard item={r.item} index={i} />
                {r.because.length > 0 && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: -1.2, mb: 2, px: 0.5 }}>
                    Shares {r.because.join(", ")}
                  </Typography>
                )}
              </Box>
            ))}
          </MasonryGrid>
        )}
      </Box>

      {/* Collections menu */}
      <Menu anchorEl={collAnchor} open={!!collAnchor} onClose={() => setCollAnchor(null)} slotProps={{ paper: { sx: { minWidth: 260 } } }}>
        {collections.length === 0 && <MenuItem disabled>No collections yet</MenuItem>}
        {collections.map((c) => {
          const checked = memberOf.includes(c.id);
          return (
            <MenuItem
              key={c.id}
              onClick={() =>
                void (checked ? removeItemFromCollection(item.id, c.id) : addItemsToCollection([item.id], c.id))
              }
            >
              <Checkbox checked={checked} size="small" sx={{ p: 0.5, mr: 1 }} />
              {c.emoji ? `${c.emoji} ` : ""}
              {c.name}
            </MenuItem>
          );
        })}
        <Divider />
        <Box sx={{ p: 1.5, display: "flex", gap: 1 }} onKeyDown={(e) => e.stopPropagation()}>
          <TextField size="small" placeholder="New collection" value={newColl} onChange={(e) => setNewColl(e.target.value)} fullWidth />
          <Button
            variant="contained"
            size="small"
            disabled={!newColl.trim()}
            onClick={async () => {
              const c = await createCollection(newColl.trim());
              await addItemsToCollection([item.id], c.id);
              setNewColl("");
            }}
          >
            Add
          </Button>
        </Box>
      </Menu>

      {/* Delete confirmation */}
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle>Delete this item?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            "{item.title || "Untitled"}" will be permanently removed from your library{item.image_path ? ", along with its uploaded image" : ""}. This action cannot be undone. Archive it instead if you only want it out of the way.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="inherit" onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={async () => {
              await removeItem(item.id);
              setConfirmDelete(false);
              open?.({ type: "success", message: "Item deleted" });
              navigate("/");
            }}
            sx={{ backgroundImage: "none", bgcolor: "error.main", "&:hover": { bgcolor: "error.dark", backgroundImage: "none" } }}
          >
            Delete item
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};