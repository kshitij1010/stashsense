import GlobalStyles from "@mui/material/GlobalStyles";

/** Keyframes and utility classes used across the app (fade-in, float, twinkle, shimmer). */
export const StashGlobalStyles = () => (
  <GlobalStyles
    styles={{
      html: { WebkitFontSmoothing: "antialiased", scrollBehavior: "smooth" },
      body: { fontFamily: "'Open Sans', system-ui, sans-serif", margin: 0 },
      "h1, h2, h3, h4, h5, h6": { fontFamily: "'Quicksand', sans-serif" },
      "::selection": { background: "rgba(124,58,237,0.25)" },
      "@keyframes ssFadeIn": {
        from: { opacity: 0, transform: "translateY(10px)" },
        to: { opacity: 1, transform: "translateY(0)" },
      },
      "@keyframes ssFloat": {
        "0%, 100%": { transform: "translateY(0)" },
        "50%": { transform: "translateY(-7px)" },
      },
      "@keyframes ssTwinkle": {
        "0%, 100%": { opacity: 1, transform: "scale(1)" },
        "50%": { opacity: 0.35, transform: "scale(0.8)" },
      },
      "@keyframes ssPop": {
        "0%": { opacity: 0, transform: "scale(0.85)" },
        "100%": { opacity: 1, transform: "scale(1)" },
      },
      "@keyframes ssSpin": {
        from: { transform: "rotate(0deg)" },
        to: { transform: "rotate(360deg)" },
      },
      "@keyframes ssShimmer": {
        "0%": { backgroundPosition: "-400px 0" },
        "100%": { backgroundPosition: "400px 0" },
      },
      "@keyframes ssGradient": {
        "0%": { backgroundPosition: "0% 50%" },
        "50%": { backgroundPosition: "100% 50%" },
        "100%": { backgroundPosition: "0% 50%" },
      },
      ".ss-fade-in": { animation: "ssFadeIn .45s cubic-bezier(.2,.8,.2,1) both" },
      ".ss-pop": { animation: "ssPop .25s cubic-bezier(.2,.8,.2,1) both" },
      ".ss-float": { animation: "ssFloat 4.5s ease-in-out infinite", transformOrigin: "center" },
      ".ss-twinkle": { animation: "ssTwinkle 2.8s ease-in-out infinite", transformOrigin: "center", transformBox: "fill-box" },
      ".ss-gradient-text": {
        background: "linear-gradient(135deg,#7C3AED 0%,#C026D3 50%,#F59E0B 100%)",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        WebkitTextFillColor: "transparent",
        color: "transparent",
      },
      "*::-webkit-scrollbar": { width: 10, height: 10 },
      "*::-webkit-scrollbar-track": { background: "transparent" },
      "*::-webkit-scrollbar-thumb": { background: "rgba(124,58,237,0.25)", borderRadius: 8 },
      "*::-webkit-scrollbar-thumb:hover": { background: "rgba(124,58,237,0.45)" },
      "@media (prefers-reduced-motion: reduce)": {
        ".ss-fade-in, .ss-float, .ss-twinkle, .ss-pop": { animation: "none !important" },
      },
    }}
  />
);
