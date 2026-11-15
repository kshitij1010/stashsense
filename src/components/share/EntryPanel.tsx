import { useCallback, useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useNotification } from "@refinedev/core";
import { AlertCircle, ExternalLink, HandHeart, MessageCircle, RefreshCw, Send, ThumbsDown, ThumbsUp, Trash2, UserRound, X } from "lucide-react";
import { TRIP_CATEGORIES, TRIP_CATEGORY_COLOR, dateRange, money } from "../../lib/collectionKinds";
import { PersonAvatar } from "./ShareDialog";
import { PlatformBadge } from "../ui/PlatformBadge";
import { TagChip } from "../ui/TagChip";
import {
  REACTIONS,
  ShareError,
  addComment,
  assignEntry,
  canComment,
  canEdit,
  claimEntry,
  deleteComment,
  listComments,
  reactToEntry,
  reextractEntry,
  updateEntry,
  voteOnEntry,
} from "../../lib/share";
import type { CollectionEntry, EntryComment, MyRole, Person } from "../../lib/types";

const timeAgo = (iso?: string | null): string => {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

interface Props {
  entry: CollectionEntry | null;
  role: MyRole;
  me: { id: string; name: string };
  people: Person[];
  /** shows a day picker when the collection is a trip */
  showDay?: boolean;
  onClose: () => void;
  /** ask the page to refetch after a change made here */
  onChanged: () => void;
}

/**
 * Side panel for one shared entry: who added it, votes, emoji reactions, who it is
 * assigned to, and the comment thread. What each control does depends on the caller's
 * role, and the server enforces the same rules.
 */
export const EntryPanel: React.FC<Props> = ({ entry, role, me, people, showDay, onClose, onChanged }) => {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("md"));
  const { open: notify } = useNotification();
  const [comments, setComments] = useState<EntryComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const entryId = entry?.id;
  const commentCount = entry?.comment_count ?? 0;

  const loadComments = useCallback(async () => {
    if (!entryId) return;
    setLoadingComments(true);
    try {
      setComments(await listComments(entryId));
    } catch {
      /* the thread stays as it was; the count in the header still reflects the server */
    } finally {
      setLoadingComments(false);
    }
  }, [entryId]);

  // Reload the thread when the entry changes, and again when someone else adds a comment.
  useEffect(() => {
    setComments([]);
    setBody("");
    if (entryId) void loadComments();
  }, [entryId, loadComments]);
  useEffect(() => {
    if (entryId) void loadComments();
  }, [commentCount, entryId, loadComments]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [comments.length]);

  const fail = (title: string, e: unknown) =>
    notify?.({ type: "error", message: title, description: e instanceof ShareError ? e.message : e instanceof Error ? e.message : undefined });

  const run = async (title: string, fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      onChanged();
    } catch (e) {
      fail(title, e);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!entry || !body.trim()) return;
    setSending(true);
    try {
      await addComment(entry.id, body.trim());
      setBody("");
      await loadComments();
      onChanged();
    } catch (e) {
      fail("Could not post your comment", e);
    } finally {
      setSending(false);
    }
  };

  const removeComment = async (c: EntryComment) => {
    try {
      await deleteComment(c.id);
      setComments((prev) => prev.filter((x) => x.id !== c.id));
      onChanged();
    } catch (e) {
      fail("Could not delete the comment", e);
    }
  };

  const interactive = canComment(role);
  const editor = canEdit(role);
  const active = people.filter((p) => p.status === "active" && p.user_id);

  return (
    <Drawer
      anchor={mobile ? "bottom" : "right"}
      open={!!entry}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: mobile ? "100%" : 440,
          maxHeight: mobile ? "88vh" : "100%",
          borderTopLeftRadius: mobile ? 24 : 0,
          borderTopRightRadius: mobile ? 24 : 0,
          backgroundImage: "none",
        },
      }}
    >
      {entry && (
        <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, p: 2, pb: 1.5 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 19, lineHeight: 1.25 }}>
                {entry.title || "Untitled"}
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.8, flexWrap: "wrap" }}>
                {entry.platform && entry.platform !== "web" && <PlatformBadge platform={entry.platform} />}
                {entry.url && (
                  <Button
                    size="small"
                    component="a"
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    startIcon={<ExternalLink size={13} />}
                    sx={{ minHeight: 26, py: 0, fontSize: 12.5 }}
                  >
                    Open
                  </Button>
                )}
              </Box>
            </Box>
            <IconButton onClick={onClose} aria-label="Close panel"><X size={18} /></IconButton>
          </Box>

          <Box sx={{ flex: 1, overflowY: "auto", px: 2, pb: 1 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.1, mb: 2, p: 1.2, borderRadius: "14px", bgcolor: "action.hover" }}>
              <PersonAvatar name={entry.added_by_name} size={30} />
              <Typography variant="body2">
                Added by <b>{entry.added_by_name}</b>
                <Typography component="span" variant="caption" color="text.secondary"> {timeAgo(entry.created_at)}</Typography>
              </Typography>
            </Box>

            {entry.summary && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.6 }}>{entry.summary}</Typography>
            )}

            {showDay && (
              <Box sx={{ mb: 2.2, p: 1.5, borderRadius: "14px", border: 1, borderColor: "divider" }}>
                <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1, color: "text.secondary" }}>Trip details</Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 0.9, mt: 0.6 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography variant="body2" sx={{ width: 84, color: "text.secondary" }}>Type</Typography>
                    <Select
                      size="small"
                      fullWidth
                      value={entry.category && TRIP_CATEGORIES.includes(entry.category) ? entry.category : "Other"}
                      disabled={!editor || busy}
                      onChange={(ev) => void run("Could not change the type", () => updateEntry(entry.id, { category: ev.target.value as string }))}
                      inputProps={{ "aria-label": "Entry type" }}
                      sx={{ "& .MuiSelect-select": { color: TRIP_CATEGORY_COLOR[entry.category ?? "Other"], fontWeight: 700 } }}
                    >
                      {TRIP_CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                    </Select>
                  </Box>
                  {dateRange(entry.start_date, entry.end_date, entry.category === "Stay") && (
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Typography variant="body2" sx={{ width: 84, color: "text.secondary" }}>Dates</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{dateRange(entry.start_date, entry.end_date, entry.category === "Stay")}</Typography>
                    </Box>
                  )}
                  {entry.place && (
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Typography variant="body2" sx={{ width: 84, color: "text.secondary" }}>Where</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{entry.place}</Typography>
                    </Box>
                  )}
                  {entry.price !== null && entry.price !== undefined && (
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Typography variant="body2" sx={{ width: 84, color: "text.secondary" }}>Price</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {money(entry.price, entry.currency)}{entry.details?.price_note ? ` (${entry.details.price_note})` : ""}
                      </Typography>
                    </Box>
                  )}
                  {Object.entries(entry.details ?? {})
                    .filter(([k, v]) => !["price_note", "amenities"].includes(k) && v !== null && v !== undefined && v !== "")
                    .map(([k, v]) => (
                      <Box key={k} sx={{ display: "flex", gap: 1 }}>
                        <Typography variant="body2" sx={{ width: 84, color: "text.secondary", textTransform: "capitalize" }}>{k.replace(/_/g, " ")}</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 0, wordBreak: "break-word" }}>{String(v)}</Typography>
                      </Box>
                    ))}
                  {entry.details?.amenities && entry.details.amenities.length > 0 && (
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Typography variant="body2" sx={{ width: 84, color: "text.secondary" }}>Amenities</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{entry.details.amenities.join(", ")}</Typography>
                    </Box>
                  )}
                </Box>

                {entry.extract_note && entry.extract_status !== "done" && (
                  <Box sx={{ display: "flex", gap: 0.8, mt: 1.2, color: entry.extract_status === "failed" ? "error.main" : "warning.main" }}>
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <Typography variant="caption" sx={{ lineHeight: 1.45 }}>{entry.extract_note}</Typography>
                  </Box>
                )}
                {editor && entry.url && (
                  <Button
                    size="small"
                    sx={{ mt: 1 }}
                    startIcon={busy ? <CircularProgress size={13} /> : <RefreshCw size={13} />}
                    disabled={busy}
                    onClick={() => void run("Could not read the link again", () => reextractEntry(entry.id))}
                  >
                    Read this link again
                  </Button>
                )}
              </Box>
            )}
            {entry.tags && entry.tags.length > 0 && (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.6, mb: 2 }}>
                {entry.tags.slice(0, 8).map((t) => <TagChip key={t} label={t} />)}
              </Box>
            )}

            {/* voting */}
            <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1, color: "text.secondary" }}>Vote</Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
              <Button
                variant={entry.my_vote === "up" ? "contained" : "outlined"}
                color={entry.my_vote === "up" ? "primary" : "inherit"}
                size="small"
                disabled={!interactive || busy}
                startIcon={<ThumbsUp size={15} />}
                onClick={() => void run("Could not save your vote", () => voteOnEntry(entry.id, "up"))}
                aria-pressed={entry.my_vote === "up"}
              >
                {entry.votes_up}
              </Button>
              <Button
                variant={entry.my_vote === "down" ? "contained" : "outlined"}
                color={entry.my_vote === "down" ? "primary" : "inherit"}
                size="small"
                disabled={!interactive || busy}
                startIcon={<ThumbsDown size={15} />}
                onClick={() => void run("Could not save your vote", () => voteOnEntry(entry.id, "down"))}
                aria-pressed={entry.my_vote === "down"}
              >
                {entry.votes_down}
              </Button>
              <Typography variant="body2" sx={{ ml: 0.5, fontWeight: 700 }} color={entry.score > 0 ? "primary" : "text.secondary"}>
                Score {entry.score > 0 ? `+${entry.score}` : entry.score}
              </Typography>
            </Box>

            {/* reactions */}
            <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1, color: "text.secondary" }}>Reactions</Typography>
            <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", mb: 2 }}>
              {REACTIONS.map((r) => {
                const n = entry.reactions[r.value] ?? 0;
                const mine = entry.my_reactions.includes(r.value);
                return (
                  <Button
                    key={r.value}
                    size="small"
                    variant={mine ? "contained" : "outlined"}
                    color={mine ? "primary" : "inherit"}
                    disabled={!interactive || busy}
                    onClick={() => void run("Could not save your reaction", () => reactToEntry(entry.id, r.value))}
                    aria-label={`${r.label}${n ? `, ${n}` : ""}`}
                    aria-pressed={mine}
                    sx={{ minWidth: 0, px: 1.1, fontSize: 15, "& .count": { fontSize: 12, ml: 0.6, fontWeight: 700 } }}
                  >
                    {r.emoji}
                    {n > 0 && <span className="count">{n}</span>}
                  </Button>
                );
              })}
            </Box>

            {/* assignment */}
            <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1, color: "text.secondary" }}>Assigned to</Typography>
            <Box sx={{ display: "flex", gap: 1, alignItems: "center", mb: showDay ? 1.2 : 2 }}>
              <UserRound size={16} style={{ opacity: 0.6 }} />
              <Select
                size="small"
                fullWidth
                displayEmpty
                value={entry.assignee ?? ""}
                disabled={!editor || busy}
                onChange={(e) => void run("Could not assign it", () => assignEntry(entry.id, (e.target.value as string) || null))}
                inputProps={{ "aria-label": "Assign to" }}
              >
                <MenuItem value=""><em>Nobody yet</em></MenuItem>
                {active.map((p) => <MenuItem key={p.user_id} value={p.user_id}>{p.name}{p.user_id === me.id ? " (you)" : ""}</MenuItem>)}
              </Select>
            </Box>
            {showDay && (
              <Box sx={{ display: "flex", gap: 1, alignItems: "center", mb: 2 }}>
                <Typography variant="body2" sx={{ width: 90 }}>Trip day</Typography>
                <Select
                  size="small"
                  fullWidth
                  displayEmpty
                  value={entry.day ?? ""}
                  disabled={!editor || busy}
                  onChange={(e) => {
                    const v = e.target.value as string | number;
                    void run("Could not move it", () => assignEntry(entry.id, entry.assignee ?? null, v === "" ? null : Number(v)));
                  }}
                  inputProps={{ "aria-label": "Trip day" }}
                >
                  <MenuItem value=""><em>Unscheduled</em></MenuItem>
                  {Array.from({ length: 14 }, (_, i) => i + 1).map((d) => <MenuItem key={d} value={d}>Day {d}</MenuItem>)}
                </Select>
              </Box>
            )}

            {/* claim */}
            {interactive && (
              <Box sx={{ mb: 2 }}>
                {entry.claimed_by ? (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                    <HandHeart size={16} color="#7C3AED" />
                    <Typography variant="body2">
                      Claimed by <b>{entry.claimed_by === me.id ? "you" : entry.claimed_by_name}</b>
                    </Typography>
                    {(entry.claimed_by === me.id || role === "owner") && (
                      <Button size="small" color="inherit" disabled={busy} onClick={() => void run("Could not release it", () => claimEntry(entry.id, true))}>
                        Release
                      </Button>
                    )}
                  </Box>
                ) : (
                  <Button size="small" variant="outlined" startIcon={<HandHeart size={15} />} disabled={busy} onClick={() => void run("Could not claim it", () => claimEntry(entry.id))}>
                    I'll take this one
                  </Button>
                )}
              </Box>
            )}

            {!interactive && (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
                You have view-only access. Ask the owner for commenter or editor access to join in.
              </Typography>
            )}

            {/* comments */}
            <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1, color: "text.secondary", display: "flex", alignItems: "center", gap: 0.6 }}>
              <MessageCircle size={13} /> Comments {commentCount > 0 ? `(${commentCount})` : ""}
            </Typography>
            {loadingComments && comments.length === 0 ? (
              <Box sx={{ py: 2, display: "grid", placeItems: "center" }}><CircularProgress size={22} /></Box>
            ) : comments.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 1.5 }}>
                No comments yet.{interactive ? " Start the conversation below." : ""}
              </Typography>
            ) : (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.4, mt: 1 }}>
                {comments.map((c) => (
                  <Box key={c.id} className="ss-fade-in" sx={{ display: "flex", gap: 1.1 }}>
                    <PersonAvatar name={c.user_name} size={28} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.8 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>{c.user_name}</Typography>
                        <Typography variant="caption" color="text.secondary">{timeAgo(c.created_at)}</Typography>
                        {(c.user_id === me.id || role === "owner") && (
                          <IconButton size="small" aria-label="Delete comment" onClick={() => void removeComment(c)} sx={{ ml: "auto", opacity: 0.6 }}>
                            <Trash2 size={13} />
                          </IconButton>
                        )}
                      </Box>
                      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.55 }}>{c.body}</Typography>
                    </Box>
                  </Box>
                ))}
                <div ref={endRef} />
              </Box>
            )}
          </Box>

          {interactive && (
            <Box sx={{ p: 1.5, borderTop: 1, borderColor: "divider", display: "flex", gap: 1, alignItems: "flex-end" }}>
              <TextField
                size="small"
                fullWidth
                multiline
                maxRows={4}
                placeholder="Write a comment"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                inputProps={{ "aria-label": "Comment" }}
              />
              <IconButton color="primary" onClick={() => void send()} disabled={sending || !body.trim()} aria-label="Send comment">
                {sending ? <CircularProgress size={18} /> : <Send size={19} />}
              </IconButton>
            </Box>
          )}
        </Box>
      )}
    </Drawer>
  );
};
