import { useState } from "react";
import { useLogin } from "@refinedev/core";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Eye, EyeOff, Link2, Search, Sparkles, Image as ImageIcon } from "lucide-react";
import { Logo, LogoMark } from "../brand/Logo";

const FEATURES = [
  { icon: Link2, title: "Save anything", body: "YouTube, Instagram, LinkedIn, X, any page, screenshots and notes." },
  { icon: Sparkles, title: "Auto-organised", body: "Summaries, topics, entities and tags are generated for every item." },
  { icon: Search, title: "Search by meaning", body: "Ask for 'pricing strategy' and find the post about subscription tiers." },
];

/**
 * Branded sign-in. Submits through the app auth provider (TaruviBase), the same
 * session the hosted page would create, so it works inside the preview frame.
 */
export const StashSignIn: React.FC = () => {
  const { mutate: login, isPending } = useLogin<{ email?: string; username?: string; password: string }>();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const v = identifier.trim();
    if (!v || !password) {
      setError("Enter your email or username, and your password.");
      return;
    }
    const credentials = v.includes("@") ? { email: v, password } : { username: v, password };
    login(credentials, {
      onError: (err) => setError(err?.message || "Sign in failed. Check your details and try again."),
      onSuccess: (res) => {
        if (res && res.success === false) setError(res.error?.message || "Sign in failed. Check your details and try again.");
      },
    });
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.05fr 1fr" }, bgcolor: "background.default" }}>
      {/* Brand panel */}
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "space-between",
          p: 6,
          color: "#fff",
          position: "relative",
          overflow: "hidden",
          background: "linear-gradient(145deg,#4C1D95 0%,#7C3AED 38%,#C026D3 72%,#F59E0B 125%)",
          backgroundSize: "160% 160%",
          animation: "ssGradient 16s ease infinite",
        }}
      >
        <Box sx={{ position: "absolute", width: 420, height: 420, borderRadius: "50%", top: -120, right: -100, background: "rgba(255,255,255,0.09)" }} />
        <Box sx={{ position: "absolute", width: 300, height: 300, borderRadius: "50%", bottom: -90, left: -80, background: "rgba(245,158,11,0.22)" }} />
        <Box sx={{ position: "relative", display: "flex", alignItems: "center", gap: 1.5 }}>
          <Box sx={{ bgcolor: "#fff", borderRadius: "14px", p: 0.9, display: "flex" }}>
            <LogoMark size={34} />
          </Box>
          <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 26, letterSpacing: "-0.02em" }}>StashSense</Typography>
        </Box>

        <Box sx={{ position: "relative", maxWidth: 520 }}>
          <Typography variant="h2" sx={{ fontSize: { md: 44, lg: 52 }, lineHeight: 1.08, mb: 2 }}>
            Everything you find online, finally findable.
          </Typography>
          <Typography sx={{ fontSize: 17, opacity: 0.92, mb: 4 }}>
            A personal library that reads what you save, so you can search it by what it means.
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <Box key={f.title} className="ss-fade-in" sx={{ display: "flex", gap: 1.6, alignItems: "flex-start", animationDelay: `${200 + i * 120}ms` }}>
                  <Box sx={{ bgcolor: "rgba(255,255,255,0.18)", borderRadius: "12px", p: 1.1, display: "flex", backdropFilter: "blur(6px)" }}>
                    <Icon size={20} />
                  </Box>
                  <Box>
                    <Typography sx={{ fontWeight: 700, fontFamily: "'Quicksand'", fontSize: 16 }}>{f.title}</Typography>
                    <Typography sx={{ opacity: 0.88, fontSize: 14 }}>{f.body}</Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>

        <Box sx={{ position: "relative", display: "flex", gap: 1, opacity: 0.85, alignItems: "center", fontSize: 13 }}>
          <ImageIcon size={15} /> Screenshots are read with OCR, so even the text inside images is searchable.
        </Box>
      </Box>

      {/* Form panel */}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", p: { xs: 2.5, md: 6 } }}>
        <Box className="ss-fade-in" sx={{ width: "100%", maxWidth: 400 }}>
          <Box sx={{ display: { xs: "flex", md: "none" }, justifyContent: "center", mb: 4 }}>
            <Logo size={44} />
          </Box>
          <Typography variant="h4" sx={{ mb: 0.8 }}>
            Welcome back
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3.5 }}>
            Sign in to open your library.
          </Typography>

          <Box component="form" onSubmit={submit} noValidate sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {error && <Alert severity="error" sx={{ borderRadius: "12px" }}>{error}</Alert>}
            <TextField
              label="Email or username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              autoFocus
              fullWidth
              required
              disabled={isPending}
            />
            <TextField
              label="Password"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              fullWidth
              required
              disabled={isPending}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShow((s) => !s)} edge="end" aria-label={show ? "Hide password" : "Show password"}>
                        {show ? <EyeOff size={18} /> : <Eye size={18} />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={isPending}
              startIcon={isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
              sx={{ mt: 1, py: 1.3, fontSize: 16 }}
            >
              {isPending ? "Signing in" : "Sign in"}
            </Button>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 3, textAlign: "center" }}>
            Your library is private to your account.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};
