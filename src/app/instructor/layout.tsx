"use client";

import React from "react";
import { Box, List, ListItemButton, ListItemIcon, ListItemText, Typography } from "@mui/material";
import {
  Person as PersonIcon,
  School as SchoolIcon,
  BarChart as BarChartIcon,
} from "@mui/icons-material";
import Link from "next/link";
import { usePathname } from "next/navigation";

const menuItems = [
  { text: "Hồ sơ", icon: <PersonIcon />, href: "/instructor/profile" },
  { text: "Khóa học", icon: <SchoolIcon />, href: "/instructor/courses" },
  { text: "Hiệu suất", icon: <BarChartIcon />, href: "/instructor/performance" },
];

export default function InstructorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "#f7f9fa" }}>
      {/* Sidebar bên trái chỉ giữ lại 3 mục chính */}
      <Box
        component="nav"
        sx={{
          width: 260,
          bgcolor: "#1c1d1f",
          color: "#fff",
          flexShrink: 0,
          display: { xs: "none", md: "block" },
        }}
      >
        <Box sx={{ p: 3, display: "flex", alignItems: "center", gap: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: "bold", letterSpacing: 1 }}>
            udemy<Box component="span" sx={{ color: "#a435f0" }}>.</Box>
          </Typography>
        </Box>

        <List sx={{ px: 2 }}>
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <ListItemButton
                key={item.text}
                component={Link}
                href={item.href}
                selected={isActive}
                sx={{
                  borderRadius: 1,
                  mb: 0.5,
                  color: "#fff",
                  bgcolor: isActive ? "rgba(255, 255, 255, 0.1)" : "transparent",
                  "&:hover": {
                    bgcolor: "rgba(255, 255, 255, 0.08)",
                  },
                  "&.Mui-selected": {
                    bgcolor: "rgba(255, 255, 255, 0.15)",
                    "&:hover": {
                      bgcolor: "rgba(255, 255, 255, 0.2)",
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ color: "#fff", minWidth: 40 }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText primary={item.text} />
              </ListItemButton>
            );
          })}
        </List>
      </Box>

      {/* Nội dung chính bên phải */}
      <Box component="main" sx={{ flexGrow: 1, p: 3, overflowX: "auto" }}>
        {children}
      </Box>
    </Box>
  );
}
