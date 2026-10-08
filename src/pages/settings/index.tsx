import { useCallback, useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Skeleton from "@mui/material/Skeleton";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  PlugZap,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useNotification } from "@refinedev/core";
import { useLibrary } from "../../contexts/library";
import {
  metaClear,
  metaImportReels,
  metaSave,
  metaStatus,
  metaTest,
  type ImportResult,
  type MetaStatus,
  type MetaTest,
} from "../../lib/meta";
import { InstagramIcon } from "../../components/brand/BrandIcons";
import { CaptureToolsCard } from "../../components/capture/CaptureToolsCard";

const SourceChip: React.FC<{ source: "" | "user" | "secret"; present: boolean }> = ({ source, present }) => {
  if (!present) return <Chip size="small" label="Not set" variant="outlined" />;
  if (source === "secret")
    return <Chip size="small" color="warning" icon={<ShieldCheck size={14} />} label="Set by your admin (overrides yours)" />;
  return <Chip size="small" color="success" icon={<CheckCircle2 size={14} />} label="Saved by you" />;
};

/** A password-style field that never receives a stored value: write-only by design. */
const SecretField: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  helper?: string;
  configured: boolean;
  disabled?: boolean;
}> = ({ label, value, onChange, placeholder, helper, configured, disabled }) => {
  const [show, setShow] = useState(false);
  return (
    <TextField
      fullWidth
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      type={show ? "text" : "password"}
      autoComplete="off"
      disabled={disabled}
      placeholder={configured ? "Saved. Type a new value to replace it" : placeholder}
      helperText={helper}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <KeyRound size={16} />
            </InputAdornment>
          ),
          endAdornment: (
            <InputAdornment position="end">
              <IconButton size="small" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide value" : "Show value"}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
};

export const SettingsPage = () => {
  const { open } = useNotification();
  const { refresh } = useLibrary();
  const [status, setStatus] = useState<MetaStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<MetaTest | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [onlyReels, setOnlyReels] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  const [appId, setAppId] = useState("");
  const [clientToken, setClientToken] = useState("");
  const [igToken, setIgToken] = useState("");
  const [igUserId, setIgUserId] = useState("");
  const [loginType, setLoginType] = useState("instagram");

  const load = useCallback(async () => {
    try {
      const s = await metaStatus();
      if (s && typeof s.has_app === "boolean") {
        setStatus(s);
        setLoginType(s.login_type === "facebook" ? "facebook" : "instagram");
        setIgUserId(s.ig_user_id || "");
        setLoadError(null);
      } else {
        setLoadError("Could not read your connection status.");
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not read your connection status.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = !!(appId.trim() || clientToken.trim() || igToken.trim() || (status && igUserId.trim() !== (status.ig_user_id || "")) || (status && loginType !== (status.login_type || "instagram")));

  const save = async () => {
    setSaving(true);
    try {
      const res = await metaSave({
        app_id: appId,
        client_token: clientToken,
        ig_access_token: igToken,
        ig_user_id: igUserId,
        ig_login_type: loginType,
      });
      if (res?.error) throw new Error(res.error === "nothing-to-save" ? "Enter a value to save first." : res.error);
      // The typed values are discarded immediately; they are never shown again.
      setAppId("");
      setClientToken("");
      setIgToken("");
      setTest(null);
      await load();
      open?.({ type: "success", message: "Saved", description: "Your connection details are stored privately and are never shown again." });
    } catch (e) {
      open?.({ type: "error", message: "Could not save", description: e instanceof Error ? e.message : "Try again." });
    } finally {
      setSaving(false);
    }
  };

  const runTest = async () => {
    setTesting(true);
    try {
      setTest(await metaTest());
    } catch (e) {
      open?.({ type: "error", message: "Test failed", description: e instanceof Error ? e.message : "Try again." });
    } finally {
      setTesting(false);
    }
  };

  const clearAll = async () => {
    setConfirmClear(false);
    try {
      await metaClear();
      setTest(null);
      setAppId("");
      setClientToken("");
      setIgToken("");
      setIgUserId("");
      await load();
      open?.({ type: "success", message: "Removed", description: "Your saved connection details were deleted." });
    } catch (e) {
      open?.({ type: "error", message: "Could not remove", description: e instanceof Error ? e.message : "Try again." });
    }
  };

  const runImport = async () => {
    setImporting(true);
    setImportResult(null);
    try {
      const res = await metaImportReels({ limit: 50, only_reels: onlyReels });
      setImportResult(res);
      if (res.ok) {
        await refresh();
        open?.({ type: "success", message: `Imported ${res.imported ?? 0} item${res.imported === 1 ? "" : "s"}`, description: `${res.skipped ?? 0} skipped (already saved or not a reel).` });
      }
    } catch (e) {
      setImportResult({ ok: false, error: "network", message: e instanceof Error ? e.message : "Import failed." });
    } finally {
      setImporting(false);
    }
  };

  const secretWins = !!status?.secret_active;

  return (
    <Box className="ss-fade-in" sx={{ maxWidth: 820, mx: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
      <Box>
        <Typography variant="h4">Settings</Typography>
        <Typography color="text.secondary">
          Connect Instagram so StashSense can read richer previews and import your own reels.
        </Typography>
      </Box>

      {loadError && (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void load()}>Retry</Button>}>
          {loadError}
        </Alert>
      )}

      {secretWins && (
        <Alert severity="info" icon={<ShieldCheck size={20} />}>
          Your workspace admin has set shared Meta credentials. Those take priority over anything you save here, for the
          fields they cover.
        </Alert>
      )}

      <Card sx={{ p: { xs: 2.2, md: 3 } }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.2, mb: 0.5, flexWrap: "wrap" }}>
          <InstagramIcon size={22} />
          <Typography variant="h6" sx={{ flex: 1 }}>Instagram connection</Typography>
          {!status && !loadError && <Skeleton width={120} height={28} />}
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, color: "text.secondary", mb: 2.5 }}>
          <Lock size={14} />
          <Typography variant="body2">
            Stored privately, readable only by you. Saved values are never displayed again, only replaced or removed.
          </Typography>
        </Box>

        {status ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.4 }}>
            <Box>
              <Box sx={{ display: "flex", gap: 1, alignItems: "center", mb: 1, flexWrap: "wrap" }}>
                <Typography sx={{ fontWeight: 700 }}>Preview access (oEmbed)</Typography>
                <SourceChip source={status.source_app} present={status.has_app} />
                {status.app_id_hint && <Chip size="small" variant="outlined" label={`App ID ${status.app_id_hint}`} />}
              </Box>
              <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <TextField
                  fullWidth
                  label="Meta app ID"
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  autoComplete="off"
                  placeholder={status.has_app ? "Saved. Type to replace" : "e.g. 1234567890"}
                  disabled={status.source_app === "secret"}
                />
                <SecretField
                  label="Client token"
                  value={clientToken}
                  onChange={setClientToken}
                  configured={status.has_app}
                  disabled={status.source_app === "secret"}
                  placeholder="From App settings, Advanced"
                />
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.8 }}>
                Used to fetch the embed and caption for Instagram post and reel links. Without it, StashSense falls back to
                whatever the post makes public.
              </Typography>
            </Box>

            <Box>
              <Box sx={{ display: "flex", gap: 1, alignItems: "center", mb: 1, flexWrap: "wrap" }}>
                <Typography sx={{ fontWeight: 700 }}>Import my reels</Typography>
                <SourceChip source={status.source_instagram} present={status.has_instagram} />
              </Box>
              <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
                  <SecretField
                    label="Instagram access token"
                    value={igToken}
                    onChange={setIgToken}
                    configured={status.has_instagram}
                    disabled={status.source_instagram === "secret"}
                    placeholder="Long-lived user access token"
                  />
                </Box>
                <TextField
                  fullWidth
                  label="Instagram user ID (optional)"
                  value={igUserId}
                  onChange={(e) => setIgUserId(e.target.value)}
                  autoComplete="off"
                  disabled={status.source_instagram === "secret"}
                />
                <FormControl fullWidth>
                  <InputLabel id="login-type">Token type</InputLabel>
                  <Select
                    labelId="login-type"
                    label="Token type"
                    value={loginType}
                    onChange={(e) => setLoginType(e.target.value)}
                    disabled={status.source_instagram === "secret"}
                  >
                    <MenuItem value="instagram">Instagram Login</MenuItem>
                    <MenuItem value="facebook">Facebook Login</MenuItem>
                  </Select>
                </FormControl>
              </Box>
            </Box>

            <Box sx={{ display: "flex", gap: 1.2, flexWrap: "wrap", alignItems: "center" }}>
              <Button variant="contained" onClick={() => void save()} disabled={!dirty || saving} startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}>
                {saving ? "Saving" : "Save connection"}
              </Button>
              <Button variant="outlined" onClick={() => void runTest()} disabled={testing || (!status.has_app && !status.has_instagram)} startIcon={testing ? <CircularProgress size={16} /> : <PlugZap size={16} />}>
                Test connection
              </Button>
              <Box sx={{ flex: 1 }} />
              {(status.source_app === "user" || status.source_instagram === "user") && (
                <Button color="error" onClick={() => setConfirmClear(true)} startIcon={<Trash2 size={16} />}>
                  Remove saved details
                </Button>
              )}
            </Box>

            {test && (
              <Alert severity={test.app === "ok" || test.instagram === "ok" ? "success" : "warning"}>
                Preview access: <b>{test.app === "not-configured" ? "not configured" : test.app}</b>. Reels access:{" "}
                <b>{test.instagram === "not-configured" ? "not configured" : test.instagram}</b>
                {test.username ? ` (@${test.username})` : ""}.
              </Alert>
            )}
          </Box>
        ) : (
          !loadError && <Skeleton variant="rounded" height={260} />
        )}
      </Card>

      <Card sx={{ p: { xs: 2.2, md: 3 } }}>
        <Typography variant="h6" sx={{ mb: 0.5 }}>Import my reels</Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Pulls your latest posts from Instagram into your library with captions, hashtags and @mentions. Anything
          already saved is skipped.
        </Typography>
        <FormControlLabel control={<Switch checked={onlyReels} onChange={(e) => setOnlyReels(e.target.checked)} />} label="Reels only (turn off to include photo posts)" />
        <Box sx={{ mt: 1.5, display: "flex", gap: 1.2, alignItems: "center", flexWrap: "wrap" }}>
          <Button
            variant="contained"
            onClick={() => void runImport()}
            disabled={importing || !status?.has_instagram}
            startIcon={importing ? <CircularProgress size={16} color="inherit" /> : <Download size={16} />}
          >
            {importing ? "Importing" : "Import my reels"}
          </Button>
          {status && !status.has_instagram && (
            <Typography variant="body2" color="text.secondary">Add an Instagram access token above to enable this.</Typography>
          )}
        </Box>
        {importResult && (
          <Alert sx={{ mt: 2 }} severity={importResult.ok ? "success" : "error"}>
            {importResult.ok
              ? `Imported ${importResult.imported ?? 0} of ${importResult.scanned ?? 0} scanned (${importResult.skipped ?? 0} skipped).`
              : importResult.message || importResult.error || "Import failed."}
            {importResult.detail ? ` ${importResult.detail}` : ""}
          </Alert>
        )}
      </Card>

      <CaptureToolsCard />

      <Dialog open={confirmClear} onClose={() => setConfirmClear(false)}>
        <DialogTitle>Remove your saved connection details?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This deletes the Meta app ID, client token and Instagram token you saved. This action cannot be undone, but
            you can save new ones at any time. Admin-set credentials are not affected.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmClear(false)} color="inherit">Cancel</Button>
          <Button onClick={() => void clearAll()} color="error" variant="contained">Remove details</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
