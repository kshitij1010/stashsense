import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Link from "@mui/material/Link";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Skeleton from "@mui/material/Skeleton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { Link as RouterLink, useNavigate, useParams } from "react-router";
import { ChevronRight, Eye, MessageSquare, Pencil, Plus, Radio, Share2, UserPlus } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { PersonAvatar, ShareDialog } from "../../components/share/ShareDialog";
import { AddEntryDialog } from "../../components/share/AddEntryDialog";
import { EntryPanel } from "../../components/share/EntryPanel";
import { TripLayout } from "../../components/share/layouts/TripLayout";
import { RecipesLayout } from "../../components/share/layouts/RecipesLayout";
import { ShoppingLayout } from "../../components/share/layouts/ShoppingLayout";
import { LearningLayout } from "../../components/share/layouts/LearningLayout";
import { GeneralLayout } from "../../components/share/layouts/GeneralLayout";
import type { LayoutProps } from "../../components/share/layouts/types";
import { useSharedCollection } from "../../hooks/useSharedCollection";
import { KINDS, kindMeta } from "../../lib/collectionKinds";
import { ShareError, canEdit, roleLabel, setCollectionKind } from "../../lib/share";
import { useLibrary } from "../../contexts/library";
import type { CollectionEntry, CollectionKind } from "../../lib/types";

const ROLE_ICON: Record<string, React.ReactElement> = {
  owner: <Share2 size={13} />,
  editor: <Pencil size={13} />,
  commenter: <MessageSquare size={13} />,
  viewer: <Eye size={13} />,
};

/**
 * One shared collection, rendered by its type. Loads through the membership-checked
 * function, stays live by polling a change token, and opens an entry panel for comments,
 * votes, reactions and assignment.
 */
export const SharedCollectionPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { open: notify } = useNotification();
  const { refresh: refreshLibrary } = useLibrary();
  const { data, loading, error, errorCode, justUpdated, refresh } = useSharedCollection(id);
  const [shareOpen, setShareOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const selected = useMemo(() => data?.entries.find((e) => e.id === openId) ?? null, [data, openId]);

  if (loading && !data) {
    return (
      <Box>
        <Skeleton variant="text" width={220} sx={{ mb: 2 }} />
        <Skeleton variant="rounded" height={90} sx={{ borderRadius: "16px", mb: 3 }} />
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3,1fr)" }, gap: 2 }}>
          {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={190} sx={{ borderRadius: "16px" }} />)}
        </Box>
      </Box>
    );
  }

  if (!data) {
    const gone = errorCode === "forbidden" || errorCode === "not-found";
    return (
      <EmptyState
        kind={gone ? "no-results" : "error"}
        title={errorCode === "forbidden" ? "You do not have access" : errorCode === "not-found" ? "Collection not found" : "Could not load this collection"}
        body={
          errorCode === "forbidden"
            ? "Ask the owner to invite you with the email you signed in with. If you already have an invite, accept it under Collections."
            : errorCode === "not-found"
              ? "It may have been deleted or sharing may have been stopped."
              : error ?? "Check your connection and try again."
        }
        action={
          <Box sx={{ display: "flex", gap: 1 }}>
            {!gone && <Button variant="outlined" onClick={() => void refresh()}>Try again</Button>}
            <Button variant="contained" onClick={() => navigate("/collections")}>All collections</Button>
          </Box>
        }
      />
    );
  }

  const { collection, entries, people, role, me } = data;
  const meta = kindMeta(collection.kind);
  const KindIcon = meta.icon;
  const isOwner = role === "owner";
  const editor = canEdit(role);
  const active = people.filter((p) => p.status !== "removed");

  const changeKind = async (kind: CollectionKind) => {
    try {
      await setCollectionKind(collection.id, kind);
      await refresh();
      await refreshLibrary();
    } catch (e) {
      notify?.({ type: "error", message: "Could not change the type", description: e instanceof ShareError ? e.message : undefined });
    }
  };

  const layoutProps: LayoutProps = {
    entries,
    role,
    me,
    people,
    color: collection.color || meta.color,
    canEdit: editor,
    onOpen: (e: CollectionEntry) => setOpenId(e.id),
    onAdd: () => setAddOpen(true),
    onChanged: () => void refresh(),
  };

  const Layout =
    collection.kind === "trip" ? TripLayout :
    collection.kind === "recipes" ? RecipesLayout :
    collection.kind === "shopping" ? ShoppingLayout :
    collection.kind === "learning" ? LearningLayout :
    GeneralLayout;

  return (
    <Box>
      <Breadcrumbs separator={<ChevronRight size={14} />} sx={{ mb: 1.5, fontSize: 13 }}>
        <Link component={RouterLink} to="/collections" underline="hover" color="text.secondary">Collections</Link>
        <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{collection.name}</Typography>
      </Breadcrumbs>

      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 1.5, flexWrap: "wrap" }}>
        <Box sx={{ width: 56, height: 56, borderRadius: "18px", color: "#fff", display: "grid", placeItems: "center", fontSize: 28, background: `linear-gradient(135deg,${collection.color || meta.color},#F59E0B)` }}>
          {collection.emoji || <KindIcon size={26} />}
        </Box>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography variant="h4">{collection.name}</Typography>
            <Chip size="small" icon={<KindIcon size={13} />} label={meta.label} sx={{ fontWeight: 700 }} />
            <Chip size="small" icon={ROLE_ICON[role]} label={roleLabel(role)} variant="outlined" sx={{ fontWeight: 700 }} />
            <Tooltip title="Updates from other people appear here automatically">
              <Chip
                size="small"
                icon={<Radio size={12} />}
                label={justUpdated ? "Updated just now" : "Live"}
                color={justUpdated ? "primary" : "default"}
                sx={{ fontWeight: 700, transition: "all .3s ease" }}
              />
            </Tooltip>
          </Box>
          <Typography color="text.secondary">
            {collection.description || `${entries.length} ${entries.length === 1 ? meta.noun : meta.noun + "s"}`}
            {collection.owner?.name && !isOwner ? ` - shared by ${collection.owner.name}` : ""}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center" }} aria-label="People in this collection">
          {active.slice(0, 5).map((p, i) => (
            <Tooltip key={`${p.user_id}-${i}`} title={`${p.name} (${p.role}${p.status === "pending" ? ", invited" : ""})`}>
              <Box sx={{ ml: i ? -1 : 0, border: "2px solid", borderColor: "background.paper", borderRadius: "50%", opacity: p.status === "pending" ? 0.5 : 1 }}>
                <PersonAvatar name={p.name} size={32} />
              </Box>
            </Tooltip>
          ))}
          {active.length > 5 && <Typography variant="caption" sx={{ ml: 0.8, fontWeight: 700 }}>+{active.length - 5}</Typography>}
        </Box>

        {isOwner && (
          <Button variant="contained" startIcon={<UserPlus size={16} />} onClick={() => setShareOpen(true)}>Share</Button>
        )}
        {editor && (
          <Button variant="outlined" startIcon={<Plus size={16} />} onClick={() => setAddOpen(true)}>Add {meta.noun}</Button>
        )}
      </Box>

      {isOwner && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2.5, flexWrap: "wrap" }}>
          <Typography variant="body2" color="text.secondary">Layout</Typography>
          <Select
            size="small"
            value={collection.kind}
            onChange={(e) => void changeKind(e.target.value as CollectionKind)}
            sx={{ minWidth: 150, fontSize: 14 }}
            inputProps={{ "aria-label": "Collection type" }}
          >
            {KINDS.map((k) => <MenuItem key={k.value} value={k.value}>{k.label}</MenuItem>)}
          </Select>
          <Typography variant="caption" color="text.secondary">{meta.blurb}</Typography>
        </Box>
      )}

      {!editor && (
        <Alert severity="info" icon={<Eye size={18} />} sx={{ mb: 2.5, borderRadius: "14px" }}>
          {role === "viewer"
            ? "You have view-only access. Ask the owner for commenter or editor access to join in."
            : "You can comment, react, vote and claim things here. Ask the owner for editor access to add items."}
        </Alert>
      )}

      {entries.length === 0 ? (
        <EmptyState
          kind="empty-collections"
          title={`No ${meta.noun}s yet`}
          body={editor ? `Add the first ${meta.noun}, or pick something from your library. Everyone invited sees it as soon as you do.` : `Nothing has been added yet. New ${meta.noun}s will appear here live.`}
          action={editor ? <Button variant="contained" startIcon={<Plus size={17} />} onClick={() => setAddOpen(true)}>Add {meta.noun}</Button> : undefined}
        />
      ) : (
        <Layout {...layoutProps} />
      )}

      <EntryPanel
        entry={selected}
        role={role}
        me={me}
        people={people}
        showDay={collection.kind === "trip"}
        onClose={() => setOpenId(null)}
        onChanged={() => void refresh()}
      />

      {isOwner && (
        <ShareDialog
          open={shareOpen}
          collectionId={collection.id}
          collectionName={collection.name}
          onClose={() => setShareOpen(false)}
          onChanged={() => { void refresh(); void refreshLibrary(); }}
        />
      )}
      {editor && (
        <AddEntryDialog
          open={addOpen}
          collectionId={collection.id}
          kind={collection.kind}
          onClose={() => setAddOpen(false)}
          onAdded={() => void refresh()}
        />
      )}
    </Box>
  );
};
