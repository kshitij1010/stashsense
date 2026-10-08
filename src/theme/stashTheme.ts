import type { ThemeOptions } from "@mui/material/styles";

export const stashTokens = {
  violet: "#7C3AED",
  violetSoft: "#EDE9FE",
  amber: "#F59E0B",
  amberSoft: "#FEF3C7",
  magenta: "#C026D3",
  light: {
    canvas: "#FBF8F3",
    paper: "#FFFFFF",
    subtle: "#F4EFE7",
    border: "#EBE4D8",
    text: "#1F1B2E",
    textSecondary: "#6B6578",
    shadow: "0 1px 2px rgba(60,40,10,0.05), 0 6px 20px rgba(60,40,10,0.07)",
    shadowHover: "0 2px 4px rgba(60,40,10,0.06), 0 16px 36px rgba(90,50,200,0.16)",
  },
  dark: {
    canvas: "#14111C",
    paper: "#1E1A2B",
    subtle: "#272238",
    border: "#332D45",
    text: "#F3F0FA",
    textSecondary: "#A39DB8",
    shadow: "0 1px 2px rgba(0,0,0,0.3), 0 6px 20px rgba(0,0,0,0.35)",
    shadowHover: "0 2px 4px rgba(0,0,0,0.4), 0 16px 36px rgba(124,58,237,0.28)",
  },
  radius: 16,
};

const fonts = {
  body: "'Open Sans', system-ui, sans-serif",
  heading: "'Quicksand', 'Open Sans', sans-serif",
};

const build = (mode: "light" | "dark"): ThemeOptions => {
  const t = stashTokens[mode];
  return {
    palette: {
      mode,
      primary: { main: stashTokens.violet, light: "#A78BFA", dark: "#5B21B6", contrastText: "#fff" },
      secondary: { main: stashTokens.amber, contrastText: "#1F1B2E" },
      background: { default: t.canvas, paper: t.paper },
      text: { primary: t.text, secondary: t.textSecondary },
      divider: t.border,
      success: { main: "#16A34A" },
      error: { main: "#DC2626" },
      warning: { main: "#D97706" },
      info: { main: "#2563EB" },
    },
    shape: { borderRadius: stashTokens.radius },
    typography: {
      fontFamily: fonts.body,
      fontSize: 14,
      h1: { fontFamily: fonts.heading, fontWeight: 700, letterSpacing: "-0.02em" },
      h2: { fontFamily: fonts.heading, fontWeight: 700, letterSpacing: "-0.02em" },
      h3: { fontFamily: fonts.heading, fontWeight: 700, letterSpacing: "-0.01em" },
      h4: { fontFamily: fonts.heading, fontWeight: 700, letterSpacing: "-0.01em" },
      h5: { fontFamily: fonts.heading, fontWeight: 700 },
      h6: { fontFamily: fonts.heading, fontWeight: 700 },
      button: { fontFamily: fonts.heading, fontWeight: 700, textTransform: "none", letterSpacing: 0 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: { backgroundColor: t.canvas, color: t.text },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: "none" },
          rounded: { borderRadius: stashTokens.radius },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: stashTokens.radius,
            boxShadow: t.shadow,
            border: `1px solid ${t.border}`,
            backgroundImage: "none",
          },
        },
      },
      MuiCardContent: { styleOverrides: { root: { padding: 16, "&:last-child": { paddingBottom: 16 } } } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 999, padding: "8px 18px", minHeight: 40 },
          sizeSmall: { padding: "4px 12px", minHeight: 32 },
          containedPrimary: {
            backgroundImage: `linear-gradient(135deg, ${stashTokens.violet}, ${stashTokens.magenta} 60%, ${stashTokens.amber})`,
            backgroundSize: "140% 140%",
            transition: "background-position .4s ease, transform .15s ease, box-shadow .2s ease",
            "&:hover": {
              backgroundPosition: "100% 50%",
              boxShadow: "0 8px 22px rgba(124,58,237,0.35)",
              transform: "translateY(-1px)",
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 999, fontWeight: 600, fontFamily: fonts.body },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 14,
            backgroundColor: t.paper,
            "& fieldset": { borderColor: t.border },
            "&:hover fieldset": { borderColor: stashTokens.violet },
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: 20, boxShadow: "0 24px 64px rgba(30,10,80,0.25)" },
        },
      },
      MuiTooltip: {
        styleOverrides: { tooltip: { borderRadius: 8, fontSize: 12, fontWeight: 600 } },
      },
      MuiMenu: { styleOverrides: { paper: { borderRadius: 14, boxShadow: t.shadowHover } } },
      MuiToggleButton: {
        styleOverrides: {
          root: { borderRadius: 999, textTransform: "none", fontWeight: 700, padding: "4px 14px" },
        },
      },
    },
  };
};

export const stashLightTheme = build("light");
export const stashDarkTheme = build("dark");
