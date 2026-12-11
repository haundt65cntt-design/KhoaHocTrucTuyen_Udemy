"use client";

import { useState } from "react";
import Link from "next/link";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LanguageOutlinedIcon from "@mui/icons-material/LanguageOutlined";
import {
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Typography,
} from "@mui/material";
import { useLanguage } from "../i18n/language-provider";
import { languageOptions } from "../i18n/messages";

const SKILL_GROUPS = [
  {
    title: "Nghề nghiệp được ưa chuộng",
    links: [
      { label: "Nhà khoa học dữ liệu", href: "/courses?q=Python" },
      { label: "Lập trình viên web Full Stack", href: "/courses?q=Web" },
      { label: "Kỹ sư đám mây", href: "/courses" },
      { label: "Quản lý dự án", href: "/courses?q=Kinh+doanh" },
      { label: "Nhà phát triển trò chơi", href: "/courses" },
      { label: "Tất cả các chương trình tăng tốc sự nghiệp", href: "/courses" },
    ],
  },
  {
    title: "Phát triển Web",
    links: [
      { label: "Phát triển Web", href: "/courses?q=Web" },
      { label: "JavaScript", href: "/courses?q=JavaScript" },
      { label: "React JS", href: "/courses" },
      { label: "Angular", href: "/courses" },
      { label: "Java", href: "/courses" },
    ],
  },
  {
    title: "Chứng chỉ CNTT",
    links: [
      { label: "Amazon AWS", href: "/courses" },
      { label: "Chứng chỉ AWS Certified Cloud Practitioner", href: "/courses" },
      { label: "AZ-900: Nguyên tắc cơ bản của Microsoft Azure", href: "/courses" },
      { label: "Chứng chỉ AWS Certified Solutions Architect - Associate", href: "/courses" },
      { label: "Kubernetes", href: "/courses" },
    ],
  },
  {
    title: "Lãnh đạo",
    links: [
      { label: "Lãnh đạo", href: "/courses?q=Giao+ti%E1%BA%BFp" },
      { label: "Kỹ năng quản lý", href: "/courses?q=T%C3%A0i+ch%C3%ADnh" },
      { label: "Quản lý dự án", href: "/courses" },
      { label: "Năng suất cá nhân", href: "/courses" },
      { label: "Trí tuệ cảm xúc", href: "/courses" },
    ],
  },
  {
    title: "Chứng chỉ theo kỹ năng",
    links: [
      { label: "Chứng chỉ An ninh mạng", href: "/courses" },
      { label: "Chứng chỉ Quản lý Dự án", href: "/courses" },
      { label: "Chứng nhận đám mây", href: "/courses" },
      { label: "Chứng chỉ Phân tích Dữ liệu", href: "/courses?q=d%E1%BB%AF+li%E1%BB%87u" },
      { label: "Chứng chỉ Quản lý Nhân sự", href: "/courses" },
      { label: "Xem tất cả Chứng chỉ", href: "/certificates" },
    ],
  },
  {
    title: "Khoa học dữ liệu",
    links: [
      { label: "Khoa học dữ liệu", href: "/courses?q=d%E1%BB%AF+li%E1%BB%87u" },
      { label: "Python", href: "/courses?q=Python" },
      { label: "Học máy", href: "/courses?q=Python" },
      { label: "ChatGPT", href: "/courses" },
      { label: "Học sâu", href: "/courses" },
    ],
  },
  {
    title: "Giao tiếp",
    links: [
      { label: "Kỹ năng giao tiếp", href: "/courses?q=Giao+ti%E1%BA%BFp" },
      { label: "Kỹ năng thuyết trình", href: "/courses?q=thuy%E1%BA%BFt+tr%C3%ACnh" },
      { label: "Nói trước công chúng", href: "/courses" },
      { label: "Viết", href: "/courses" },
      { label: "PowerPoint", href: "/courses" },
    ],
  },
  {
    title: "Phân tích và trí tuệ kinh doanh",
    links: [
      { label: "Microsoft Excel", href: "/courses" },
      { label: "SQL", href: "/courses?q=SQL" },
      { label: "Microsoft Power BI", href: "/courses" },
      { label: "Phân tích dữ liệu", href: "/courses?q=d%E1%BB%AF+li%E1%BB%87u" },
      { label: "Phân tích kinh doanh", href: "/courses?q=t%C3%A0i+ch%C3%ADnh" },
    ],
  },
];

const FOOTER_SECTIONS = [
  {
    title: "Giới thiệu",
    links: [
      { label: "Về chúng tôi", href: "/courses" },
      { label: "Nghề nghiệp", href: "/courses" },
      { label: "Liên hệ với chúng tôi", href: "/courses" },
      { label: "Blog", href: "/courses" },
      { label: "Nhà đầu tư", href: "/courses" },
    ],
  },
  {
    title: "Khám phá Udemy",
    links: [
      { label: "Tải ứng dụng", href: "/courses" },
      { label: "Dạy học trên Udemy", href: "/instructor/register" },
      { label: "Gói cước và giá cả", href: "/courses" },
      { label: "Liên kết tiếp thị liên kết", href: "/courses" },
      { label: "Trợ giúp và Hỗ trợ", href: "/courses" },
    ],
  },
  {
    title: "Udemy dành cho Doanh nghiệp",
    links: [{ label: "Udemy Business", href: "/courses" }],
  },
  {
    title: "Pháp lý & Khả năng tiếp cận",
    links: [
      { label: "Tuyên bố về khả năng truy cập", href: "/courses" },
      { label: "Chính sách bảo mật", href: "/courses" },
      { label: "Sơ đồ trang web", href: "/courses" },
      { label: "Điều khoản", href: "/courses" },
    ],
  },
];

export default function SiteFooter() {
  const { locale, setLocale, t } = useLanguage();
  const [cookieDialogOpen, setCookieDialogOpen] = useState(false);
  const [languageDialogOpen, setLanguageDialogOpen] = useState(false);

  const selectedLanguage =
    languageOptions.find((language) => language.code === locale)?.label ??
    "Tiếng Việt";

  return (
    <Box component="footer" sx={{ color: "#fff", mt: "auto" }}>
      {/* TẦNG 1: Thanh đối tác doanh nghiệp */}
      <Box
        sx={{
          bgcolor: "#22232c",
          borderTop: "1px solid #353743",
          borderBottom: "1px solid #353743",
          py: 2.5,
        }}
      >
        <Container maxWidth="xl">
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2.5,
            }}
          >
            <Typography
              sx={{
                fontSize: { xs: 14, md: 16 },
                fontWeight: 700,
                lineHeight: 1.45,
                maxWidth: 680,
              }}
            >
              Các công ty hàng đầu lựa chọn{" "}
              <Box
                component={Link}
                href="/courses"
                sx={{
                  color: "#cec0fc",
                  textDecoration: "none",
                  "&:hover": { textDecoration: "underline" },
                }}
              >
                Udemy Business
              </Box>{" "}
              để xây dựng các kỹ năng nghề nghiệp được săn đón.
            </Typography>

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: { xs: 2.5, md: 3.5 },
                flexWrap: "wrap",
                color: "#d1d7dc",
              }}
              aria-label="Đối tác doanh nghiệp"
            >
              <Typography
                sx={{
                  fontWeight: 800,
                  fontSize: { xs: 16, md: 19 },
                  letterSpacing: "-0.4px",
                  userSelect: "none",
                }}
              >
                Nasdaq
              </Typography>
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "2px solid #d1d7dc",
                  display: "grid",
                  placeItems: "center",
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: "-0.5px",
                  userSelect: "none",
                }}
                aria-label="Volkswagen"
              >
                VW
              </Box>
              <Typography
                sx={{
                  fontWeight: 800,
                  fontSize: { xs: 16, md: 19 },
                  letterSpacing: "-0.3px",
                  userSelect: "none",
                }}
              >
                NetApp
              </Typography>
              <Typography
                sx={{
                  fontWeight: 700,
                  fontSize: { xs: 16, md: 19 },
                  letterSpacing: "-0.4px",
                  userSelect: "none",
                }}
              >
                eventbrite
              </Typography>
            </Box>
          </Box>
        </Container>
      </Box>

      {/* TẦNG 2: Khám phá các kỹ năng và chứng chỉ hàng đầu */}
      <Box sx={{ bgcolor: "#22232c" }}>
        <Container maxWidth="xl" sx={{ pt: 4.5, pb: 5 }}>
          <Typography
            component="h2"
            sx={{
              fontSize: { xs: 17, md: 19 },
              fontWeight: 700,
              color: "#fff",
              mb: 3.5,
            }}
          >
            Khám phá các kỹ năng và chứng chỉ hàng đầu
          </Typography>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                md: "repeat(4, 1fr)",
              },
              rowGap: 4.5,
              columnGap: 4,
            }}
          >
            {SKILL_GROUPS.map((group) => (
              <Box key={group.title}>
                <Typography
                  sx={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: "#fff",
                    mb: 1.5,
                  }}
                >
                  {group.title}
                </Typography>
                <Box
                  component="ul"
                  sx={{
                    listStyle: "none",
                    p: 0,
                    m: 0,
                    display: "grid",
                    gap: 0.9,
                  }}
                >
                  {group.links.map((item) => (
                    <li key={item.label}>
                      <Box
                        component={Link}
                        href={item.href}
                        sx={{
                          color: "#d1d7dc",
                          fontSize: 13,
                          lineHeight: 1.45,
                          textDecoration: "none",
                          display: "inline-block",
                          transition: "color 0.15s ease",
                          "&:hover": {
                            color: "#fff",
                            textDecoration: "underline",
                          },
                        }}
                      >
                        {item.label}
                      </Box>
                    </li>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        </Container>
      </Box>

      {/* TẦNG 3 & 4: 4 cột liên kết & Thanh bản quyền */}
      <Box sx={{ bgcolor: "#131318", borderTop: "1px solid #2e2f38" }}>
        <Container maxWidth="xl" sx={{ pt: 4.5, pb: 3 }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                md: "repeat(4, 1fr)",
              },
              rowGap: 3.5,
              columnGap: 4,
              pb: 4.5,
            }}
          >
            {FOOTER_SECTIONS.map((section) => (
              <Box key={section.title}>
                <Typography
                  sx={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: "#fff",
                    mb: 1.5,
                  }}
                >
                  {section.title}
                </Typography>

                <Box
                  component="ul"
                  sx={{
                    listStyle: "none",
                    p: 0,
                    m: 0,
                    display: "grid",
                    gap: 0.9,
                  }}
                >
                  {section.links.map((item) => (
                    <li key={item.label}>
                      <Box
                        component={Link}
                        href={item.href}
                        sx={{
                          color: "#d1d7dc",
                          fontSize: 13,
                          lineHeight: 1.45,
                          textDecoration: "none",
                          display: "inline-block",
                          transition: "color 0.15s ease",
                          "&:hover": {
                            color: "#fff",
                            textDecoration: "underline",
                          },
                        }}
                      >
                        {item.label}
                      </Box>
                    </li>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>

          <Divider sx={{ borderColor: "#2e2f38", mb: 3 }} />

          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box
                component={Link}
                href="/"
                sx={{
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 24,
                  letterSpacing: "-0.6px",
                  textDecoration: "none",
                  lineHeight: 1,
                }}
              >
                udemy
                <Box component="span" sx={{ color: "#a435f0" }}>
                  .
                </Box>
              </Box>
              <Typography sx={{ color: "#d1d7dc", fontSize: 12 }}>
                © 2026 Udemy, Inc.
              </Typography>
            </Box>

            <Typography
              component="button"
              type="button"
              onClick={() => setCookieDialogOpen(true)}
              sx={{
                background: "none",
                border: 0,
                p: 0,
                color: "#d1d7dc",
                fontSize: 13,
                cursor: "pointer",
                "&:hover": { color: "#fff", textDecoration: "underline" },
              }}
            >
              Cài đặt cookie
            </Typography>

            <Button
              variant="outlined"
              size="small"
              startIcon={<LanguageOutlinedIcon fontSize="small" />}
              onClick={() => setLanguageDialogOpen(true)}
              sx={{
                color: "#fff",
                borderColor: "#fff",
                borderRadius: 0,
                textTransform: "none",
                fontSize: 13,
                fontWeight: 600,
                px: 2,
                py: 0.7,
                "&:hover": {
                  borderColor: "#fff",
                  bgcolor: "rgba(255, 255, 255, 0.08)",
                },
              }}
            >
              {selectedLanguage}
            </Button>
          </Box>
        </Container>
      </Box>

      <Dialog
        open={cookieDialogOpen}
        onClose={() => setCookieDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Cài đặt cookie &amp; lưu trữ trình duyệt</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Ứng dụng đang lưu phiên đăng nhập, tùy chọn ngôn ngữ, giỏ hàng và tiến độ
            học tập cục bộ trên trình duyệt của bạn.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCookieDialogOpen(false)}>Đóng</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={languageDialogOpen}
        onClose={() => setLanguageDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="footer-language-dialog-title"
      >
        <DialogTitle
          id="footer-language-dialog-title"
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {t("chooseLanguage")}
          <IconButton
            aria-label="Đóng"
            size="small"
            onClick={() => setLanguageDialogOpen(false)}
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(3, minmax(0, 1fr))",
              },
              gap: 1,
            }}
          >
            {languageOptions.map((language) => {
              const isSelected = locale === language.code;
              return (
                <Button
                  key={language.code}
                  variant={isSelected ? "contained" : "outlined"}
                  size="small"
                  onClick={() => {
                    setLocale(language.code);
                    setLanguageDialogOpen(false);
                  }}
                  sx={{
                    justifyContent: "flex-start",
                    textTransform: "none",
                    borderColor: isSelected ? "#5624d0" : "#d1d7dc",
                    bgcolor: isSelected ? "#5624d0" : "transparent",
                    color: isSelected ? "#fff" : "#1c1d1f",
                  }}
                >
                  {language.label}
                </Button>
              );
            })}
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
