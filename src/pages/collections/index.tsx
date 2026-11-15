import { useCallback, useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Link from "@mui/material/Link";
import { useNotification } from "@refinedev/core";
import { Link as RouterLink, useNavigate, useParams } from "react-router";
import { Check, ChevronRight, FolderPlus, Mail, Pencil, Plus, Share2, Sparkles, Trash2, Users, Wand2, X } from "lucide-react";
import { useLibrary } from "../../contexts/library";
import { EmptyState } from "../../components/ui/EmptyState";
import { ItemCard } from "../../components/items/ItemCard";
import { itemImage } from "../../lib/itemImage";
import { MasonryGrid } from "../../components/items/MasonryGrid";
import { hashIndex } from "../../components/ui/TagChip";
import { suggestCollections } from "../../lib/semantic";
import { KINDS, kindMeta } from "../../lib/collectionKinds";
import { listShared, respondToInvite, roleLabel } from "../../lib/share";
import { PersonAvatar } from "../../components/share/ShareDialog";
import type { CollectionKind, SharedCollection, StashCollection } from "../../lib/types";

const COLORS = ["#7C3AED", "#C026D3", "#F59E0B", "#0EA5E9", "#10B981", "#EF4444", "#EC4899"];
const EMOJIS = ["", "💡", "📚", "🎬", "🍳", "💼", "🚀", "🎨", "🧠", "✈️"];

const CollectionDialog: React.FC<{
  open: boolean;
  initial?: StashCollection | null;
  onClose: () => void;
  onSave: (v: { name: string; description: string; color: string; emoji: string; kind: CollectionKind }) => Promise<void>;
}> = ({ open, initial, onClose, onSave }) => {
  const [kind, setKind] = useState<CollectionKind>((initial?.kind as CollectionKind) ?? "general");
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [color, setColor] = useState(initial?.color ?? COLORS[0]);
  const [emoji, setEmoji] = useState(initial?.emoji ?? "");
  const [saving, setSaving] = useState(false);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" TransitionProps={{ onEnter: () => {
      setName(initial?.name ?? ""); setDescription(initial?.description ?? ""); setColor(initial?.color ?? COLORS[0]); setEmoji(initial?.emoji ?? ""); setKind((initial?.kind as CollectionKind) ?? "general");
    } }}>
      <DialogTitle>{initial ? "Edit collection" : "New collection"}</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: "8px !important" }}>
        <Box>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>TYPE</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 1, mt: 0.8 }}>
            {KINDS.map((k) => {
              const Icon = k.icon;
              const on = kind === k.value;
              return (
                <Box
                  key={k.value}
                  role="radio"
                  aria-checked={on}
                  tabIndex={0}
                  onClick={() => setKind(k.value)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setKind(k.value)}
                  sx={{ p: 1.2, borderRadius: "14px", cursor: "pointer", border: 2, borderColor: on ? k.color : "divider", bgcolor: on ? `${k.color}14` : "transparent", transition: "all .18s ease", "&:hover": { borderColor: k.color } }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                    <Icon size={16} color={k.color} />
                    <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{k.label}</Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.3, lineHeight: 1.3 }}>{k.blurb}</Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus required fullWidth />
        <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} multiline minRows={2} fullWidth />
        <Box>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>COLOR</Typography>
          <Box sx={{ display: "flex", gap: 1, mt: 0.8 }}>
            {COLORS.map((c) => (
              <Box
                key={c}
                role="button"
                aria-label={`Color ${c}`}
                tabIndex={0}
                onClick={() => setColor(c)}
                onKeyDown={(e) => e.key === "Enter" && setColor(c)}
                sx={{ width: 28, height: 28, borderRadius: "50%", bgcolor: c, cursor: "pointer", outline: color === c ? `3px solid ${c}55` : "none", outlineOffset: 2, border: color === c ? "2px solid #fff" : "none" }}
              />
            ))}
          </Box>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>ICON</Typography>
          <Box sx={{ display: "flex", gap: 0.8, mt: 0.8, flexWrap: "wrap" }}>
            {EMOJIS.map((e) => (
              <Button key={e || "none"} size="small" variant={emoji === e ? "contained" : "outlined"} color={emoji === e ? "primary" : "inherit"} onClick={() => setEmoji(e)} sx={{ minWidth: 38, p: 0.5 }}>
                {e || "None"}
              </Button>
            ))}
          </Box>
        </Box>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button color="inherit" onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!name.trim() || saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onSave({ name: name.trim(), description: description.trim(), color, emoji, kind });
              onClose();
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? "Saving" : initial ? "Save" : "Create"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const CollectionsPage = () => {
  const { collections, items, links, loading, createCollection, addItemsToCollection, openQuickAdd } = useLibrary();
  const navigate = useNavigate();
  const { open } = useNotification();
  const [dialog, setDialog] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [shared, setShared] = useState<SharedCollection[]>([]);
  const [invites, setInvites] = useState<SharedCollection[]>([]);
  const [sharedError, setSharedError] = useState<string | null>(null);
  const [answering, setAnswering] = useState<string | null>(null);

  const loadShared = useCallback(async () => {
    try {
      const r = await listShared();
      setShared(r.collections);
      setInvites(r.invites);
      setSharedError(null);
    } catch (e) {
      setSharedError(e instanceof Error ? e.message : "Could not load shared collections.");
    }
  }, []);

  useEffect(() => {
    void loadShared();
    // pick up new invites while the page stays open
    const t = window.setInterval(() => { if (!document.hidden) void loadShared(); }, 15000);
    return () => window.clearInterval(t);
  }, [loadShared]);

  const sharedIds = useMemo(() => new Set(shared.map((s) => s.id)), [shared]);
  const withMe = useMemo(() => shared.filter((s) => s.role !== "owner"), [shared]);

  const answer = async (inv: SharedCollection, accept: boolean) => {
    if (!inv.invite_id) return;
    setAnswering(inv.invite_id);
    try {
      await respondToInvite(inv.invite_id, accept);
      open?.({ type: "success", message: accept ? `Joined "${inv.name}"` : "Invite declined" });
      await loadShared();
      if (accept) navigate(`/shared/${inv.id}`);
    } catch (e) {
      open?.({ type: "error", message: "Could not answer the invite", description: e instanceof Error ? e.message : undefined });
    } finally {
      setAnswering(null);
    }
  };

  const live = useMemo(() => items.filter((i) => !i.is_archived), [items]);
  const suggestions = useMemo(
    () => suggestCollections(live, collections.map((c) => c.name)),
    [live, collections]
  );

  const countFor = (id: string) => {
    const ids = new Set(links.filter((l) => l.collection_id === id).map((l) => l.item_id));
    return items.filter((i) => ids.has(i.id) && !i.is_archived).length;
  };

  const coversFor = (id: string) => {
    const ids = new Set(links.filter((l) => l.collection_id === id).map((l) => l.item_id));
    return items.filter((i) => ids.has(i.id) && itemImage(i)).slice(0, 3).map((i) => itemImage(i)!);
  };

  const acceptSuggestion = async (name: string, itemIds: string[]) => {
    setBusy(name);
    try {
      const c = await createCollection(name, { color: COLORS[hashIndex(name, COLORS.length)] });
      await addItemsToCollection(itemIds, c.id);
      open?.({ type: "success", message: `Created "${name}"`, description: `${itemIds.length} items added.` });
    } catch (e) {
      open?.({ type: "error", message: "Could not create collection", description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3, flexWrap: "wrap" }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4">Collections</Typography>
          <Typography color="text.secondary">Folders for the things that belong together.</Typography>
        </Box>
        <Button variant="contained" startIcon={<FolderPlus size={17} />} onClick={() => setDialog(true)}>
          New collection
        </Button>
      </Box>

      {invites.length > 0 && (
        <Card className="ss-fade-in" sx={{ p: 2.2, mb: 3, border: 2, borderColor: "primary.main" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.4 }}>
            <Mail size={18} color="#7C3AED" />
            <Typography variant="h6" sx={{ fontSize: 17 }}>You have {invites.length} {invites.length === 1 ? "invite" : "invites"}</Typography>
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.2 }}>
            {invites.map((inv) => {
              const meta = kindMeta(inv.kind);
              const Icon = meta.icon;
              return (
                <Box key={inv.id} sx={{ display: "flex", alignItems: "center", gap: 1.4, flexWrap: "wrap" }}>
                  <Box sx={{ width: 40, height: 40, borderRadius: "12px", display: "grid", placeItems: "center", color: "#fff", bgcolor: meta.color }}><Icon size={18} /></Box>
                  <Box sx={{ flex: 1, minWidth: 180 }}>
                    <Typography sx={{ fontWeight: 700 }}>{inv.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {inv.owner?.name ? `${inv.owner.name} invited you` : "You were invited"} - {meta.label} - {roleLabel(inv.role).toLowerCase()}
                    </Typography>
                  </Box>
                  <Button size="small" variant="contained" startIcon={<Check size={14} />} disabled={answering === inv.invite_id} onClick={() => void answer(inv, true)}>Accept</Button>
                  <Button size="small" color="inherit" disabled={answering === inv.invite_id} onClick={() => void answer(inv, false)}>Decline</Button>
                </Box>
              );
            })}
          </Box>
        </Card>
      )}

      {suggestions.length > 0 && (
        <Card
          className="ss-fade-in"
          sx={{
            p: 2.4,
            mb: 3.5,
            background: (t) => t.palette.mode === "dark" ? "rgba(124,58,237,0.12)" : "linear-gradient(135deg,rgba(124,58,237,0.07),rgba(245,158,11,0.1))",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
            <Wand2 size={18} color="#7C3AED" />
            <Typography variant="h6" sx={{ fontSize: 17 }}>Suggested for you</Typography>
          </Box>
          <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
            These topics keep coming up in what you save. Turn them into collections in one click.
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,1fr)", lg: "repeat(3,1fr)" }, gap: 1.5 }}>
            {suggestions.map((s) => (
              <Box
                key={s.name}
                sx={{ p: 1.6, borderRadius: "14px", bgcolor: "background.paper", border: 1, borderColor: "divider", display: "flex", alignItems: "center", gap: 1.4, transition: "transform .2s ease, box-shadow .2s ease", "&:hover": { transform: "translateY(-2px)", boxShadow: "0 8px 22px rgba(124,58,237,0.15)" } }}
              >
                <Box sx={{ width: 40, height: 40, borderRadius: "12px", display: "grid", placeItems: "center", color: "#fff", background: `linear-gradient(135deg,${COLORS[hashIndex(s.name, COLORS.length)]},#F59E0B)` }}>
                  <Sparkles size={18} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700, fontFamily: "'Quicksand'" }} noWrap>{s.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{s.itemIds.length} items - from {s.basis}</Typography>
                </Box>
                <Button size="small" variant="contained" disabled={busy === s.name} onClick={() => void acceptSuggestion(s.name, s.itemIds)} startIcon={<Plus size={14} />}>
                  Create
                </Button>
              </Box>
            ))}
          </Box>
        </Card>
      )}

      {loading ? (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,1fr)", md: "repeat(3,1fr)", lg: "repeat(4,1fr)" }, gap: 2 }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={180} sx={{ borderRadius: "16px" }} />)}
        </Box>
      ) : collections.length === 0 ? (
        <EmptyState
          kind="empty-collections"
          title="No collections yet"
          body={items.length ? "Create one, or accept a suggestion above to group items by topic." : "Save a few items first, then group them into folders here."}
          action={
            items.length ? (
              <Button variant="contained" startIcon={<FolderPlus size={17} />} onClick={() => setDialog(true)}>Create a collection</Button>
            ) : (
              <Button variant="contained" startIcon={<Plus size={17} />} onClick={() => openQuickAdd()}>Stash an item</Button>
            )
          }
        />
      ) : (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,1fr)", md: "repeat(3,1fr)", lg: "repeat(4,1fr)" }, gap: 2 }}>
          {collections.map((c, i) => {
            const covers = coversFor(c.id);
            const n = countFor(c.id);
            return (
              <Card
                key={c.id}
                className="ss-fade-in"
                onClick={() => navigate(`/collections/${c.id}`)}
                sx={{ cursor: "pointer", overflow: "hidden", animationDelay: `${i * 50}ms`, transition: "transform .22s ease, box-shadow .22s ease", "&:hover": { transform: "translateY(-5px)", boxShadow: "0 16px 36px rgba(90,50,200,0.18)" } }}
              >
                <Box sx={{ height: 110, display: "flex", background: covers.length ? "transparent" : `linear-gradient(135deg,${c.color || COLORS[0]},#F59E0B)`, position: "relative" }}>
                  {covers.map((src, k) => (
                    <Box key={k} component="img" src={src} alt="" sx={{ flex: 1, minWidth: 0, objectFit: "cover", height: "100%" }} />
                  ))}
                  <Box sx={{ position: "absolute", left: 14, bottom: -18, width: 44, height: 44, borderRadius: "14px", bgcolor: c.color || COLORS[0], color: "#fff", display: "grid", placeItems: "center", fontSize: 22, boxShadow: "0 6px 16px rgba(0,0,0,0.2)", border: "3px solid", borderColor: "background.paper" }}>
                    {c.emoji || (() => { const KI = kindMeta(c.kind).icon; return <KI size={20} />; })()}
                  </Box>
                  <Box sx={{ position: "absolute", right: 10, top: 10, display: "flex", gap: 0.6 }}>
                    {c.kind && c.kind !== "general" && (
                      <Chip size="small" label={kindMeta(c.kind).label} sx={{ height: 22, fontWeight: 700, bgcolor: "rgba(255,255,255,0.92)", color: "#1F1B2E" }} />
                    )}
                    {(c.is_shared || sharedIds.has(c.id)) && (
                      <Chip size="small" icon={<Users size={12} />} label="Shared" sx={{ height: 22, fontWeight: 700, bgcolor: "rgba(255,255,255,0.92)", color: "#5B21B6", "& .MuiChip-icon": { color: "#5B21B6" } }} />
                    )}
                  </Box>
                </Box>
                <Box sx={{ p: 2, pt: 3 }}>
                  <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 17 }} noWrap>{c.name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ minHeight: 20 }} noWrap>
                    {c.description || `${n} ${n === 1 ? "item" : "items"}`}
                  </Typography>
                  {c.description && <Typography variant="caption" color="text.secondary">{n} {n === 1 ? "item" : "items"}</Typography>}
                </Box>
              </Card>
            );
          })}
        </Box>
      )}

      {(withMe.length > 0 || sharedError) && (
        <Box sx={{ mt: 4.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
            <Users size={19} color="#7C3AED" />
            <Typography variant="h5">Shared with me</Typography>
          </Box>
          <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
            Collections other people invited you to. Everyone sees changes as they happen.
          </Typography>
          {sharedError ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <Typography color="error" variant="body2">{sharedError}</Typography>
              <Button size="small" onClick={() => void loadShared()}>Try again</Button>
            </Box>
          ) : (
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,1fr)", md: "repeat(3,1fr)", lg: "repeat(4,1fr)" }, gap: 2 }}>
              {withMe.map((c, i) => {
                const meta = kindMeta(c.kind);
                const Icon = meta.icon;
                return (
                  <Card
                    key={c.id}
                    className="ss-fade-in"
                    onClick={() => navigate(`/shared/${c.id}`)}
                    sx={{ cursor: "pointer", overflow: "hidden", animationDelay: `${i * 50}ms`, transition: "transform .22s ease, box-shadow .22s ease", "&:hover": { transform: "translateY(-5px)", boxShadow: "0 16px 36px rgba(90,50,200,0.18)" } }}
                  >
                    <Box sx={{ height: 90, display: "grid", placeItems: "center", color: "#fff", background: `linear-gradient(135deg,${c.color || meta.color},#F59E0B)`, position: "relative" }}>
                      {c.emoji ? <Box sx={{ fontSize: 34 }}>{c.emoji}</Box> : <Icon size={34} />}
                      <Chip size="small" label={meta.label} sx={{ position: "absolute", right: 10, top: 10, height: 22, fontWeight: 700, bgcolor: "rgba(255,255,255,0.92)", color: "#1F1B2E" }} />
                    </Box>
                    <Box sx={{ p: 2 }}>
                      <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 17 }} noWrap>{c.name}</Typography>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, mt: 0.6 }}>
                        <PersonAvatar name={c.owner?.name ?? "Owner"} size={20} />
                        <Typography variant="caption" color="text.secondary" noWrap>{c.owner?.name ?? "Owner"} - {roleLabel(c.role).toLowerCase()}</Typography>
                      </Box>
                    </Box>
                  </Card>
                );
              })}
            </Box>
          )}
        </Box>
      )}

      <CollectionDialog
        key={dialog ? "open" : "closed"}
        open={dialog}
        onClose={() => setDialog(false)}
        onSave={async (v) => {
          await createCollection(v.name, v);
          open?.({ type: "success", message: "Collection created" });
        }}
      />
    </Box>
  );
};

export const CollectionDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { open } = useNotification();
  const { collections, items, links, loading, renameCollection, removeCollection, removeItemFromCollection } = useLibrary();
  const coll = collections.find((c) => c.id === id);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const members = useMemo(() => {
    const ids = new Set(links.filter((l) => l.collection_id === id).map((l) => l.item_id));
    return items.filter((i) => ids.has(i.id));
  }, [items, links, id]);

  // A collection with a non-general type, or one already shared, is rendered by the
  // shared view (typed layout, people, comments). Plain private folders stay here.
  const goesShared = !!coll && (coll.is_shared || (coll.kind && coll.kind !== "general"));
  useEffect(() => {
    if (goesShared && id) navigate(`/shared/${id}`, { replace: true });
  }, [goesShared, id, navigate]);

  if (goesShared) return <Skeleton variant="rounded" height={200} sx={{ borderRadius: "16px" }} />;
  if (loading && !coll) return <Skeleton variant="rounded" height={200} sx={{ borderRadius: "16px" }} />;
  if (!coll) {
    return <EmptyState kind="no-results" title="Collection not found" body="It may have been deleted." action={<Button variant="contained" onClick={() => navigate("/collections")}>All collections</Button>} />;
  }

  return (
    <Box>
      <Breadcrumbs separator={<ChevronRight size={14} />} sx={{ mb: 1.5, fontSize: 13 }}>
        <Link component={RouterLink} to="/collections" underline="hover" color="text.secondary">Collections</Link>
        <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{coll.name}</Typography>
      </Breadcrumbs>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3, flexWrap: "wrap" }}>
        <Box sx={{ width: 56, height: 56, borderRadius: "18px", bgcolor: coll.color || COLORS[0], color: "#fff", display: "grid", placeItems: "center", fontSize: 28 }}>
          {coll.emoji || <FolderPlus size={26} />}
        </Box>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Typography variant="h4">{coll.name}</Typography>
          <Typography color="text.secondary">{coll.description || `${members.length} ${members.length === 1 ? "item" : "items"}`}</Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Share2 size={15} />}
          onClick={async () => {
            try {
              await renameCollection(coll.id, { is_shared: true });
              navigate(`/shared/${coll.id}`);
            } catch (e) {
              open?.({ type: "error", message: "Could not start sharing", description: e instanceof Error ? e.message : undefined });
            }
          }}
        >
          Share
        </Button>
        <Button variant="outlined" color="inherit" startIcon={<Pencil size={15} />} onClick={() => setEditing(true)}>Edit</Button>
        <IconButton color="error" onClick={() => setConfirm(true)} aria-label="Delete collection"><Trash2 size={19} /></IconButton>
      </Box>

      {members.length === 0 ? (
        <EmptyState kind="empty-collections" title="This collection is empty" body="Open any item and choose Collections to add it here." action={<Button variant="contained" onClick={() => navigate("/")}>Browse library</Button>} />
      ) : (
        <MasonryGrid>
          {members.map((m, i) => (
            <Box key={m.id} sx={{ position: "relative" }}>
              <ItemCard item={m} index={i} />
              <IconButton
                size="small"
                aria-label="Remove from collection"
                onClick={() => void removeItemFromCollection(m.id, coll.id)}
                sx={{ position: "absolute", bottom: 14, right: 10, bgcolor: "background.paper", boxShadow: 2, "&:hover": { bgcolor: "background.paper" } }}
              >
                <X size={14} />
              </IconButton>
            </Box>
          ))}
        </MasonryGrid>
      )}

      <CollectionDialog
        key={editing ? "edit-open" : "edit-closed"}
        open={editing}
        initial={coll}
        onClose={() => setEditing(false)}
        onSave={async (v) => {
          await renameCollection(coll.id, v);
          open?.({ type: "success", message: "Collection updated" });
        }}
      />

      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle>Delete "{coll.name}"?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The folder will be removed. Its {members.length} {members.length === 1 ? "item stays" : "items stay"} in your library. This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="inherit" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            sx={{ backgroundImage: "none", bgcolor: "error.main", "&:hover": { bgcolor: "error.dark", backgroundImage: "none" } }}
            onClick={async () => {
              await removeCollection(coll.id);
              setConfirm(false);
              open?.({ type: "success", message: "Collection deleted" });
              navigate("/collections");
            }}
          >
            Delete collection
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
