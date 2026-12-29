"use client";

import React, { useState, useEffect } from "react";
import {
  Alert,
  Box,
  Container,
  Typography,
  Paper,
  TextField,
  Button,
  Stack,
  Avatar,
  Chip,
} from "@mui/material";
import {
  Save as SaveIcon,
  Facebook as FacebookIcon,
  VideoLibrary as TikTokIcon,
  YouTube as YouTubeIcon,
  CloudUpload as CloudUploadIcon,
  Add as AddIcon,
} from "@mui/icons-material";
import { ensureUserInAdminStore } from "../../../lib/admin-store";
import {
  fetchServerUserAvatar,
  fileToCompactImageDataUrl,
  saveStudentProfile,
  syncServerUserAvatar,
} from "../../../lib/profile-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import { getUserProfile, updateUserProfile } from "../../../services/users-api";

const defaultProfile = {
  fullName: "Đoàn Anh Thái",
  age: 21,
  bio: "Giảng viên lập trình Web & Mobile, đam mê chia sẻ kiến thức công nghệ thực chiến với Next.js, Flutter và ASP.NET Core.",
  skills: ["Next.js", "TypeScript", "React", "Flutter", "Node.js", "SQL Server"],
  facebookUrl: "https://facebook.com/",
  tiktokUrl: "https://tiktok.com/",
  youtubeUrl: "https://youtube.com/",
  coverImage: "https://images.unsplash.com/photo-1557683316-973673baf926?w=1200&auto=format&fit=crop&q=80",
  avatarImage: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80",
  introVideoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
};

export default function InstructorProfilePage() {
  const auth = useAuthSession();
  const [profile, setProfile] = useState(defaultProfile);
  const [skillInput, setSkillInput] = useState(""); // State lưu giá trị ô nhập kỹ năng mới
  const [isSaving, setIsSaving] = useState(false);
  const [saveAlert, setSaveAlert] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const task = window.setTimeout(() => {
      const savedProfile = localStorage.getItem("instructor_profile");
      if (savedProfile) {
        try {
          setProfile(JSON.parse(savedProfile));
        } catch (e) {
          console.error("Lỗi đọc dữ liệu", e);
        }
      }
    }, 0);

    return () => window.clearTimeout(task);
  }, []);

  useEffect(() => {
    if (auth.status !== "signed-in" || !auth.user) {
      return;
    }
    let cancelled = false;
    Promise.all([
      getUserProfile().catch(() => null),
      fetchServerUserAvatar(auth.user.id),
    ])
      .then(([serverProfile, serverAvatar]) => {
        if (cancelled) return;
        if (!serverProfile && !serverAvatar) return;
        setProfile((prev) => ({
          ...prev,
          fullName: serverProfile?.hoTen || prev.fullName,
          bio: serverProfile?.gioiThieu ?? prev.bio,
          avatarImage:
            serverAvatar || serverProfile?.anhDaiDien || prev.avatarImage,
        }));
      })
      .catch(() => {
        // Giữ dữ liệu cục bộ nếu không tải được từ backend
      });
    return () => {
      cancelled = true;
    };
  }, [auth.status, auth.user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  // Thêm kỹ năng mới
  const handleAddSkill = () => {
    if (skillInput.trim() && !profile.skills.includes(skillInput.trim())) {
      setProfile((prev) => ({
        ...prev,
        skills: [...prev.skills, skillInput.trim()],
      }));
      setSkillInput(""); // Reset ô nhập
    }
  };

  // Xóa kỹ năng
  const handleDeleteSkill = (skillToDelete: string) => {
    setProfile((prev) => ({
      ...prev,
      skills: prev.skills.filter((skill) => skill !== skillToDelete),
    }));
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSaveAlert({
        type: "error",
        text: "Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...).",
      });
      return;
    }
    try {
      const compactAvatar = await fileToCompactImageDataUrl(file, {
        maxWidth: 360,
        maxHeight: 360,
        quality: 0.85,
      });
      setProfile((prev) => {
        const next = { ...prev, avatarImage: compactAvatar };
        localStorage.setItem("instructor_profile", JSON.stringify(next));
        return next;
      });
      if (auth.user) {
        saveStudentProfile({
          displayName: profile.fullName || auth.user.name || "Giảng viên",
          email: auth.user.email,
          bio: profile.bio || "",
          avatarDataUrl: compactAvatar,
        });
        void syncServerUserAvatar(auth.user.id, compactAvatar);
      }
      setSaveAlert({
        type: "success",
        text: "Đã chọn ảnh đại diện mới! Nhấn \"Lưu thông tin\" để đồng bộ hồ sơ.",
      });
    } catch {
      setSaveAlert({
        type: "error",
        text: "Không thể đọc tệp ảnh đại diện đã chọn.",
      });
    }
  };

  const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSaveAlert({
        type: "error",
        text: "Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...).",
      });
      return;
    }
    try {
      const compactCover = await fileToCompactImageDataUrl(file, {
        maxWidth: 1280,
        maxHeight: 480,
        quality: 0.82,
      });
      setProfile((prev) => ({ ...prev, coverImage: compactCover }));
    } catch {
      setSaveAlert({
        type: "error",
        text: "Không thể đọc tệp ảnh bìa đã chọn.",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveAlert(null);
    setIsSaving(true);
    try {
      localStorage.setItem("instructor_profile", JSON.stringify(profile));
      if (auth.user) {
        saveStudentProfile({
          displayName: profile.fullName.trim().slice(0, 100) || auth.user.name,
          email: auth.user.email,
          bio: profile.bio.trim().slice(0, 1000),
          avatarDataUrl: profile.avatarImage || "",
        });
        if (profile.avatarImage) {
          await syncServerUserAvatar(auth.user.id, profile.avatarImage);
        }
      }
      if (auth.status === "signed-in") {
        const remoteAvatar = /^https?:\/\/.+/i.test(profile.avatarImage.trim())
          ? profile.avatarImage.trim().slice(0, 500)
          : undefined;
        await updateUserProfile({
          hoTen: profile.fullName.trim().slice(0, 100),
          gioiThieu: profile.bio.trim().slice(0, 1000),
          ...(remoteAvatar ? { anhDaiDien: remoteAvatar } : {}),
        });
      }
      ensureUserInAdminStore({
        hoTen: profile.fullName,
        email: auth.user?.email || "instructor@udemy-demo.vn",
        vaiTro: "GiangVien",
        gioiThieu: profile.bio,
      });
      setSaveAlert({
        type: "success",
        text: "Đã lưu hồ sơ giảng viên và đồng bộ lên máy chủ thành công!",
      });
    } catch (error) {
      setSaveAlert({
        type: "error",
        text: getFriendlyApiErrorMessage(
          error,
          "Không thể cập nhật hồ sơ lên máy chủ.",
        ),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ mt: 2, mb: 6 }}>
      <Typography variant="h4" sx={{ fontWeight: "bold", mb: 3, color: "#1c1d1f" }}>
        Hồ sơ Giảng viên
      </Typography>
      {saveAlert && (
        <Alert severity={saveAlert.type} sx={{ mb: 2 }}>
          {saveAlert.text}
        </Alert>
      )}

      <Paper component="form" onSubmit={handleSubmit} elevation={0} sx={{ border: "1px solid #d1d7dc", borderRadius: 2, overflow: "hidden" }}>
        
        {/* --- ẢNH BÌA --- */}
        <Box sx={{ p: 3, borderBottom: "1px solid #d1d7dc" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: "bold", mb: 0.5 }}>
            Ảnh bìa
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73", mb: 2 }}>
            Kích thước tối thiểu 1440x480 pixel, Khuyến nghị 2880x976 pixel
          </Typography>
          
          <Box
            sx={{
              height: 180,
              backgroundImage: `url(${profile.coverImage})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              border: "1px dashed #d1d7dc",
              borderRadius: 1,
              mb: 2,
            }}
          />

          <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
            <Button
              component="label"
              variant="outlined"
              startIcon={<CloudUploadIcon />}
              sx={{ color: "#5624d0", borderColor: "#5624d0", textTransform: "none", fontWeight: "bold", px: 3, height: 40 }}
            >
              Tải hình ảnh lên
              <input type="file" hidden accept="image/*" onChange={handleCoverChange} />
            </Button>
          </Box>
        </Box>

        {/* --- ẢNH ĐẠI DIỆN & THÔNG TIN --- */}
        <Box sx={{ p: 4 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: "bold", mb: 2 }}>
            Ảnh đại diện (Avatar)
          </Typography>

          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 3, flexWrap: "wrap", gap: 2 }}>
            <Avatar
              src={profile.avatarImage}
              sx={{ width: 100, height: 100, border: "2px solid #d1d7dc" }}
            />
            <Button
              component="label"
              variant="outlined"
              startIcon={<CloudUploadIcon />}
              sx={{ color: "#5624d0", borderColor: "#5624d0", textTransform: "none", fontWeight: "bold", px: 3, height: 40 }}
            >
              Tải lên ảnh mới
              <input type="file" hidden accept="image/*" onChange={handleAvatarChange} />
            </Button>
          </Box>

          <Stack spacing={3}>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "2fr 1fr" }, gap: 2 }}>
              <TextField
                fullWidth
                label="Họ và tên"
                name="fullName"
                value={profile.fullName}
                onChange={handleChange}
                required
              />
              <TextField
                fullWidth
                type="number"
                label="Tuổi"
                name="age"
                value={profile.age}
                onChange={handleChange}
                required
              />
            </Box>

            <TextField
              fullWidth
              multiline
              rows={3}
              label="Tiểu sử / Giới thiệu bản thân"
              name="bio"
              value={profile.bio}
              onChange={handleChange}
            />

            {/* --- KỸ NĂNG: Ô NHẬP TỰ DO & DANH SÁCH CHIP --- */}
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: "bold", mb: 1, color: "#333" }}>
                Kỹ năng chuyên môn
              </Typography>
              
              <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Nhập kỹ năng mới (ví dụ: Docker, AWS...)"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddSkill();
                    }
                  }}
                />
                <Button
                  variant="contained"
                  onClick={handleAddSkill}
                  startIcon={<AddIcon />}
                  sx={{ bgcolor: "#5624d0", "&:hover": { bgcolor: "#401b9c" }, textTransform: "none", fontWeight: "bold", px: 3 }}
                >
                  Thêm
                </Button>
              </Stack>

              <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
                {profile.skills.map((skill, index) => (
                  <Chip
                    key={index}
                    label={skill}
                    color="primary"
                    variant="outlined"
                    onDelete={() => handleDeleteSkill(skill)} // Cho phép bấm X để xóa kỹ năng
                  />
                ))}
              </Stack>
            </Box>

                        {/* Video giới thiệu */}
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: "bold", mb: 1, color: "#333" }}>
                Video giới thiệu bản thân / Khóa học
              </Typography>
              <TextField
                fullWidth
                label="Đường dẫn Video (YouTube URL)"
                name="introVideoUrl"
                value={profile.introVideoUrl}
                onChange={handleChange}
                placeholder="Dán link YouTube vào đây (VD: https://www.youtube.com/watch?v=...)"
                sx={{ mb: 2 }}
              />

              {/* Khung hiển thị video chỉ render khi có link */}
              {profile.introVideoUrl ? (
                <Box
                  sx={{
                    position: "relative",
                    paddingTop: "56.25%", // Tỷ lệ khung hình 16:9
                    borderRadius: 2,
                    overflow: "hidden",
                    bgcolor: "#000",
                    border: "1px solid #d1d7dc",
                  }}
                >
                  {(() => {
                    let embedUrl = profile.introVideoUrl;
                    if (embedUrl.includes("watch?v=")) {
                      embedUrl = embedUrl.replace("watch?v=", "embed/");
                    } else if (embedUrl.includes("youtu.be/")) {
                      embedUrl = embedUrl.replace("youtu.be/", "www.youtube.com/embed/");
                    }

                    return (
                      <iframe
                        src={embedUrl}
                        title="Video giới thiệu"
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "100%",
                          height: "100%",
                          border: 0,
                        }}
                        allowFullScreen
                      />
                    );
                  })()}
                </Box>
              ) : (
                <Box 
                  sx={{ 
                    p: 4, 
                    textAlign: "center", 
                    border: "1px dashed #d1d7dc", 
                    borderRadius: 2, 
                    color: "#6a6f73" 
                  }}
                >
                  Chưa có video giới thiệu. Vui lòng dán đường dẫn YouTube ở trên.
                </Box>
              )}
            </Box>

            {/* Mạng xã hội */}
            <Typography variant="subtitle2" sx={{ fontWeight: "bold", mt: 1, color: "#333" }}>
              Liên kết Mạng xã hội
            </Typography>
            
            <Stack spacing={2}>
              <TextField
                fullWidth
                label="Facebook URL"
                name="facebookUrl"
                value={profile.facebookUrl}
                onChange={handleChange}
                slotProps={{
                  input: {
                    startAdornment: <FacebookIcon sx={{ color: "#1877f2", mr: 1 }} />,
                  },
                }}
              />
              <TextField
                fullWidth
                label="TikTok URL"
                name="tiktokUrl"
                value={profile.tiktokUrl}
                onChange={handleChange}
                slotProps={{
                  input: {
                    startAdornment: <TikTokIcon sx={{ color: "#000", mr: 1 }} />,
                  },
                }}
              />
              <TextField
                fullWidth
                label="YouTube URL"
                name="youtubeUrl"
                value={profile.youtubeUrl}
                onChange={handleChange}
                slotProps={{
                  input: {
                    startAdornment: <YouTubeIcon sx={{ color: "#ff0000", mr: 1 }} />,
                  },
                }}
              />
            </Stack>

            <Box sx={{ display: "flex", justifyContent: "flex-end", pt: 2 }}>
              <Button
                type="submit"
                variant="contained"
                startIcon={<SaveIcon />}
                disabled={isSaving}
                sx={{ 
                  bgcolor: "#a435f0", 
                  "&:hover": { bgcolor: "#8715d1" }, 
                  textTransform: "none", 
                  fontWeight: "bold", 
                  px: 4 
                }}
              >
                {isSaving ? "Đang lưu..." : "Lưu thay đổi hồ sơ"}
              </Button>
            </Box>

          </Stack>
        </Box>
      </Paper>
    </Container>
  );
}
