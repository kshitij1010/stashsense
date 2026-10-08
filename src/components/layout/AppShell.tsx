import { useContext, useEffect, useRef, useState } from "react";
import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Fab from "@mui/material/Fab";
import IconButton from "@mui/material/IconButton";
import InputBase from "@mui/material/InputBase";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useLogout, useGetIdentity } from "@refinedev/core";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Archive,
  FolderOpen,
  LayoutDashboard,
  Library,
  CalendarClock,
  LogOut,
  Moon,
  Plus,
  Settings,
  Star,
  Sun,
} from "lucide-react";
import { Logo } from "../brand/Logo";
import { ColorModeContext } from "../../contexts/color-mode";
import { useLibrary } from "../../contexts/library";
import { QuickAddDialog } from "../capture/QuickAddDialog";
import { CaptureTray } from "../capture/CaptureTray";

const NAV = [
  { to: "/", label: "Library", icon: Library, end: true },
  { to: "/collections", label: "Collections", icon: FolderOpen },
  { to: "/favorites", label: "Favorites", icon: Star },
  { to: "/archive", label: "Archive", icon: Archive },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
];

/** Compact capture field present in the header of every screen. */
const QuickAddBar: React.FC = () => {
  const { openQuickAdd } = useLibrary();
  const [value, setValue] = useState("");
  const ref = useRef<HTMLInputElement>(null);

  /** Hands whatever was typed or pasted to the capture dialog, which owns the pipeline. */
  const submit = () => {
    const v = value.trim();
    openQuickAdd(v);
    setValue("");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Paper
      elevation={0}
      sx={{
        display: { xs: "none", md: "flex" },
        alignItems: "center",
        flex: 1,
        maxWidth: 460,
        pl: 2,
        pr: 0.5,
        height: 42,
        borderRadius: 999,
        border: 1,
        borderColor: "divider",
        transition: "box-shadow .2s ease, border-color .2s ease",
        "&:focus-within": { borderColor: "primary.main", boxShadow: "0 0 0 4px rgba(124,58,237,0.14)" },
      }}
    >
      <Plus size={16} />
      <InputBase
        inputRef={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        onPaste={(e) => {
          if ([...(e.clipboardData?.files ?? [])].some((f) => f.type.startsWith("image/"))) {
            e.preventDefault();
            openQuickAdd();
          }
        }}
        placeholder="Quick add: paste a link, note or screenshot"
        sx={{ flex: 1, ml: 1.2, fontSize: 14 }}
        inputProps={{ "aria-label": "Quick add" }}
      />
      <Button size="small" variant="contained" onClick={submit} sx={{ minHeight: 32, py: 0.3 }}>
        Add
      </Button>
    </Paper>
  );
};

export const AppShell: React.FC = () => {
  const { mode, setMode } = useContext(ColorModeContext);
  const { openQuickAdd } = useLibrary();
  const { mutate: logout } = useLogout();
  const { data: identity } = useGetIdentity<{ email?: string; username?: string; first_name?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const name = identity?.first_name || identity?.username || identity?.email || "You";
  const bottomValue = NAV.findIndex((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)));

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          bgcolor: (t) => (t.palette.mode === "dark" ? "rgba(20,17,28,0.82)" : "rgba(251,248,243,0.84)"),
          backdropFilter: "blur(14px)",
          borderBottom: 1,
          borderColor: "divider",
          color: "text.primary",
        }}
      >
        <Toolbar sx={{ gap: 2, minHeight: { xs: 60, md: 68 }, px: { xs: 1.5, md: 3 } }}>
          <Box component={NavLink} to="/" sx={{ textDecoration: "none", color: "inherit", display: "flex", alignItems: "center" }}>
            <Logo size={34} />
          </Box>

          <Box component="nav" sx={{ display: { xs: "none", md: "flex" }, gap: 0.5, ml: 1 }}>
            {NAV.map((n) => {
              const Icon = n.icon;
              return (
                <Box
                  key={n.to}
                  component={NavLink}
                  to={n.to}
                  end={n.end}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.8,
                    px: 1.4,
                    py: 0.9,
                    borderRadius: 999,
                    fontWeight: 700,
                    fontSize: 13.5,
                    fontFamily: "'Quicksand', sans-serif",
                    textDecoration: "none",
                    color: "text.secondary",
                    transition: "background .2s ease, color .2s ease",
                    "&:hover": { bgcolor: "action.hover", color: "text.primary" },
                    "&.active": {
                      color: "primary.main",
                      bgcolor: (t) => (t.palette.mode === "dark" ? "rgba(124,58,237,0.2)" : "#EDE9FE"),
                    },
                  }}
                >
                  <Icon size={16} />
                  {n.label}
                </Box>
              );
            })}
          </Box>

          <Box sx={{ flex: 1, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 1 }}>
            <QuickAddBar />
            <Tooltip title={mode === "dark" ? "Light mode" : "Dark mode"}>
              <IconButton onClick={() => setMode()} aria-label="Toggle color mode">
                {mode === "dark" ? <Sun size={19} /> : <Moon size={19} />}
              </IconButton>
            </Tooltip>
            <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Account" sx={{ p: 0.4 }}>
              <Avatar
                sx={{
                  width: 34,
                  height: 34,
                  fontWeight: 700,
                  fontSize: 14,
                  background: "linear-gradient(135deg,#7C3AED,#F59E0B)",
                  color: "#fff",
                }}
              >
                {name.slice(0, 1).toUpperCase()}
              </Avatar>
            </IconButton>
            <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
              <Box sx={{ px: 2, py: 1, minWidth: 180 }}>
                <Typography sx={{ fontWeight: 700 }}>{name}</Typography>
                {identity?.email && (
                  <Typography variant="caption" color="text.secondary">
                    {identity.email}
                  </Typography>
                )}
              </Box>
              <MenuItem
                onClick={() => {
                  setAnchor(null);
                  navigate("/digest");
                }}
              >
                <ListItemIcon>
                  <CalendarClock size={16} />
                </ListItemIcon>
                Weekly digest
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setAnchor(null);
                  navigate("/settings");
                }}
              >
                <ListItemIcon>
                  <Settings size={16} />
                </ListItemIcon>
                Settings
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setAnchor(null);
                  logout();
                }}
              >
                <ListItemIcon>
                  <LogOut size={16} />
                </ListItemIcon>
                Sign out
              </MenuItem>
            </Menu>
          </Box>
        </Toolbar>
      </AppBar>

      <Box component="main" sx={{ px: { xs: 1.5, md: 3 }, py: { xs: 2, md: 3 }, pb: { xs: 12, md: 6 }, maxWidth: 1800, mx: "auto" }}>
        <Outlet />
      </Box>

      <Fab
        aria-label="Quick add"
        onClick={() => openQuickAdd()}
        sx={{
          display: { xs: "flex", md: "none" },
          position: "fixed",
          right: 18,
          bottom: 78,
          color: "#fff",
          background: "linear-gradient(135deg,#7C3AED,#C026D3 60%,#F59E0B)",
          zIndex: 1200,
        }}
      >
        <Plus />
      </Fab>

      <Paper
        elevation={8}
        sx={{ display: { xs: "block", md: "none" }, position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 1100, borderRadius: 0 }}
      >
        <BottomNavigation
          value={bottomValue === -1 ? false : bottomValue}
          onChange={(_, v) => navigate(NAV[v].to)}
          showLabels
          sx={{ bgcolor: "background.paper" }}
        >
          {NAV.map((n) => {
            const Icon = n.icon;
            return <BottomNavigationAction key={n.to} label={n.label} icon={<Icon size={20} />} sx={{ minWidth: 0, fontSize: 10 }} />;
          })}
        </BottomNavigation>
      </Paper>

      <QuickAddDialog />
      <CaptureTray />
    </Box>
  );
};
