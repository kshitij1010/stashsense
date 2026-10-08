import { ThemeProvider, createTheme } from "@mui/material/styles";
import React, {
  PropsWithChildren,
  createContext,
  useEffect,
  useState,
} from "react";
import { stashLightTheme, stashDarkTheme } from "../../theme/stashTheme";

type ColorModeContextType = {
  mode: string;
  setMode: (mode?: "light" | "dark") => void;
};

export const ColorModeContext = createContext<ColorModeContextType>(
  {} as ColorModeContextType
);

/** Light is the default; dark is opt-in via the header toggle. */
export const ColorModeContextProvider: React.FC<PropsWithChildren> = ({
  children,
}) => {
  const stored = localStorage.getItem("stashsense-color-mode");
  const [mode, setMode] = useState<string>(stored === "dark" ? "dark" : "light");

  useEffect(() => {
    window.localStorage.setItem("stashsense-color-mode", mode);
    document.documentElement.setAttribute("data-theme", mode);
  }, [mode]);

  const setColorMode = (newMode?: "light" | "dark") => {
    if (newMode) {
      setMode(newMode);
    } else {
      setMode((prev) => (prev === "light" ? "dark" : "light"));
    }
  };

  const theme = React.useMemo(
    () => createTheme(mode === "light" ? stashLightTheme : stashDarkTheme),
    [mode]
  );

  return (
    <ColorModeContext.Provider value={{ setMode: setColorMode, mode }}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </ColorModeContext.Provider>
  );
};
