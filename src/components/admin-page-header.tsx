"use client";

import React from "react";
import { Box, Paper, Stack, Typography } from "@mui/material";

export function AdminPageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={2}
      sx={{
        justifyContent: "space-between",
        alignItems: { xs: "flex-start", sm: "center" },
        mb: 3,
      }}
    >
      <Box>
        <Typography
          variant="h5"
          component="h1"
          sx={{ fontWeight: 800, color: "#1c1d1f", letterSpacing: -0.3 }}
        >
          {title}
        </Typography>
        <Typography variant="body2" sx={{ color: "#6a6f73", mt: 0.5 }}>
          {subtitle}
        </Typography>
      </Box>
      {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
    </Stack>
  );
}

export function AdminStatCard({
  label,
  value,
  hint,
  icon,
  accentColor = "#5624d0",
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: React.ReactNode;
  accentColor?: string;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.5,
        border: "1px solid #e4e7ec",
        borderRadius: 2.5,
        bgcolor: "#fff",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 2,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="body2"
          sx={{ color: "#6a6f73", fontWeight: 600, mb: 0.75 }}
        >
          {label}
        </Typography>
        <Typography
          variant="h5"
          sx={{
            fontWeight: 800,
            color: "#1c1d1f",
            letterSpacing: -0.4,
            lineHeight: 1.2,
          }}
        >
          {value}
        </Typography>
        <Typography
          variant="caption"
          sx={{ color: "#6a6f73", mt: 0.75, display: "block" }}
        >
          {hint}
        </Typography>
      </Box>
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: 2,
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
          bgcolor: `${accentColor}14`,
          color: accentColor,
        }}
      >
        {icon}
      </Box>
    </Paper>
  );
}
