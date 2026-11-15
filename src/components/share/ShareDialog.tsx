import { useCallback, useEffect, useState } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { Clock, Mail, Send, Trash2, UserPlus, X } from "lucide-react";
import {
  SHARE_ROLES,
  ShareError,
  inviteMember,
  listMembers,
  removeMember,
  setMemberRole,
  stopSharing,
} from "../../lib/share";
import { hashIndex } from "../ui/TagChip";
import type { Member, ShareRole } from "../../lib/types";

const AVATAR_COLORS = ["#7C3AED", "#C026D3", "#F59E0B", "#0EA5E9", "#10B981", "#EF4444", "#EC4899"];

export const PersonAvatar: React.FC<{ name: string; size?: number }> = ({ name, size = 32 }) => {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <Avatar
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        fontWeight: 700,
        bgcolor: AVATAR_COLORS[hashIndex(name || "?", AVATAR_COLORS.length)],
        color: "#fff",
      }}
    >
      {initials || "?"}
    </Avatar>
  );
};

interface Props {
  open: boolean;
  collectionId: string;
  collectionName: string;
  onClose: () => void;
  /** called after members change so the page behind can refresh counts */
  onChanged?: () => void;
}

export const ShareDialog: React.FC<Props> = ({ open, collectionId, collectionName, onClose, onChanged }) => {
  const { open: notify } = useNotification();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [inviting, setInviting] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const r = await listMembers(collectionId);
      setMembers(r.members);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load people.");
    } finally {
      setLoading(false);
    }
  }, [collectionId]);

  useEffect(() => {
    if (open) {
      setEmail("");
      setEmailError(null);
      void load();
    }
  }, [open, load]);

  const invite = async () => {
    const value = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailError(null);
    setInviting(true);
    try {
      const res = await inviteMember(collectionId, value, role);
      notify?.({
        type: "success",
        message: res.has_account ? `${value} added as ${role}` : `Invite saved for ${value}`,
        description: res.has_account ? "They will see this collection under Shared with me." : "They have no StashSense account yet. The invite waits for them.",
      });
      setEmail("");
      await load();
      onChanged?.();
    } catch (e) {
      const msg = e instanceof ShareError ? e.message : "Could not send the invite.";
      setEmailError(msg);
    } finally {
      setInviting(false);
    }
  };

  const changeRole = async (m: Member, next: ShareRole) => {
    setBusyId(m.id);
    const before = members;
    setMembers((prev) => prev.map((p) => (p.id === m.id ? { ...p, role: next } : p)));
    try {
      await setMemberRole(collectionId, m.id, next);
      onChanged?.();
    } catch (e) {
      setMembers(before);
      notify?.({ type: "error", message: "Could not change access", description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (m: Member) => {
    setBusyId(m.id);
    try {
      await removeMember(collectionId, m.id);
      setMembers((prev) => prev.filter((p) => p.id !== m.id));
      onChanged?.();
    } catch (e) {
      notify?.({ type: "error", message: "Could not remove them", description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusyId(null);
    }
  };

  const stopAll = async () => {
    try {
      await stopSharing(collectionId);
      setConfirmStop(false);
      notify?.({ type: "success", message: "Sharing stopped", description: "Everyone was removed and shared entries were cleared." });
      onChanged?.();
      onClose();
    } catch (e) {
      notify?.({ type: "error", message: "Could not stop sharing", description: e instanceof Error ? e.message : undefined });
    }
  };

  const roleBlurb = SHARE_ROLES.find((r) => r.value === role)?.blurb;

  return (
    <>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.2, pr: 1 }}>
          <Box sx={{ width: 36, height: 36, borderRadius: "11px", display: "grid", placeItems: "center", color: "#fff", background: "linear-gradient(135deg,#7C3AED,#F59E0B)" }}>
            <UserPlus size={18} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 19 }} noWrap>
              Share "{collectionName}"
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Invite people by email and choose what they can do.
            </Typography>
          </Box>
          <IconButton onClick={onClose} aria-label="Close"><X size={18} /></IconButton>
        </DialogTitle>

        <DialogContent sx={{ pt: "8px !important" }}>
          <Box sx={{ display: "flex", gap: 1, flexDirection: { xs: "column", sm: "row" }, alignItems: { sm: "flex-start" } }}>
            <TextField
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setEmailError(null); }}
              onKeyDown={(e) => e.key === "Enter" && void invite()}
              error={!!emailError}
              helperText={emailError ?? " "}
              fullWidth
              size="small"
              InputProps={{ startAdornment: <Mail size={16} style={{ marginRight: 8, opacity: 0.6 }} /> }}
              inputProps={{ "aria-label": "Invite email" }}
            />
            <Select
              size="small"
              value={role}
              onChange={(e) => setRole(e.target.value as ShareRole)}
              sx={{ minWidth: 140 }}
              inputProps={{ "aria-label": "Access level" }}
            >
              {SHARE_ROLES.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
            </Select>
            <Button
              variant="contained"
              onClick={() => void invite()}
              disabled={inviting || !email.trim()}
              startIcon={inviting ? <CircularProgress size={14} color="inherit" /> : <Send size={15} />}
              sx={{ minHeight: 40, flexShrink: 0 }}
            >
              Invite
            </Button>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: -0.6, mb: 2 }}>
            {roleBlurb}
          </Typography>

          <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1, color: "text.secondary" }}>
            People with access
          </Typography>

          {loading ? (
            <Box sx={{ py: 4, display: "grid", placeItems: "center" }}><CircularProgress size={26} /></Box>
          ) : loadError ? (
            <Box sx={{ py: 2 }}>
              <Typography color="error" variant="body2" sx={{ mb: 1 }}>{loadError}</Typography>
              <Button size="small" onClick={() => void load()}>Try again</Button>
            </Box>
          ) : (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, mt: 0.5 }}>
              {members.map((m) => (
                <Box
                  key={m.id}
                  className="ss-fade-in"
                  sx={{ display: "flex", alignItems: "center", gap: 1.4, p: 1, borderRadius: "12px", "&:hover": { bgcolor: "action.hover" } }}
                >
                  <PersonAvatar name={m.name} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 14.5 }} noWrap>
                      {m.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                      {m.status === "pending" && <Clock size={11} />}
                      {m.email || (m.is_owner ? "Owner" : "")}
                      {m.status === "pending" ? " - waiting for them to sign up" : ""}
                    </Typography>
                  </Box>
                  {m.role === "owner" ? (
                    <Chip size="small" label="Owner" sx={{ fontWeight: 700 }} />
                  ) : (
                    <>
                      <Select
                        size="small"
                        value={m.role}
                        disabled={busyId === m.id}
                        onChange={(e) => void changeRole(m, e.target.value as ShareRole)}
                        sx={{ minWidth: 124, fontSize: 13.5 }}
                        inputProps={{ "aria-label": `Access for ${m.name}` }}
                      >
                        {SHARE_ROLES.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
                      </Select>
                      <IconButton size="small" aria-label={`Remove ${m.name}`} disabled={busyId === m.id} onClick={() => void remove(m)}>
                        <X size={16} />
                      </IconButton>
                    </>
                  )}
                </Box>
              ))}
              {members.length <= 1 && (
                <Typography variant="body2" color="text.secondary" sx={{ py: 1.5, px: 1 }}>
                  Only you so far. Invite a friend above to start planning together.
                </Typography>
              )}
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2, justifyContent: "space-between" }}>
          <Button color="error" startIcon={<Trash2 size={15} />} onClick={() => setConfirmStop(true)}>
            Stop sharing
          </Button>
          <Button variant="contained" onClick={onClose}>Done</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={confirmStop} onClose={() => setConfirmStop(false)}>
        <DialogTitle>Stop sharing "{collectionName}"?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Everyone will lose access and the shared entries, comments and votes will be removed. Your own library items are not affected. This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="inherit" onClick={() => setConfirmStop(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            sx={{ backgroundImage: "none", bgcolor: "error.main", "&:hover": { bgcolor: "error.dark", backgroundImage: "none" } }}
            onClick={() => void stopAll()}
          >
            Stop sharing
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
