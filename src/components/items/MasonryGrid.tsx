import Box from "@mui/material/Box";

/** CSS-columns masonry: items flow into balanced columns with varied heights. */
export const MasonryGrid: React.FC<React.PropsWithChildren> = ({ children }) => (
  <Box
    sx={{
      columnCount: { xs: 1, sm: 2, md: 3, lg: 4, xl: 5 },
      columnGap: "16px",
    }}
  >
    {children}
  </Box>
);
