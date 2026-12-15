"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Lock as LockIcon,
  LockOpen as UnlockIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
} from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import {
  computeUnifiedPlatformMetrics,
  formatDateVi,
  USER_ROLE_META,
  USER_STATUS_META,
  type ComputedUserActivity,
} from "../../../lib/admin-helpers";
import {
  formatVnd,
  syncBackendUsersToAdminStore,
  toggleUserLock,
  type AdminUserRole,
  type AdminUserStatus,
} from "../../../lib/admin-store";
import { fetchBackendUsers } from "../../../lib/auth-api";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useStudentStore } from "../../../lib/use-student-store";

export default function AdminUsersPage() {
  const { store, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<AdminUserRole | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<AdminUserStatus | "ALL">(
    "ALL",
  );

  const [selectedActivity, setSelectedActivity] =
    useState<ComputedUserActivity | null>(null);
  const [lockTarget, setLockTarget] = useState<ComputedUserActivity | null>(
    null,
  );
  const [lockReason, setLockReason] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const metrics = useMemo(() => {
    if (!store) return null;
    return computeUnifiedPlatformMetrics(store, studentStore);
  }, [store, studentStore]);

  const filteredActivities = useMemo(() => {
    if (!metrics) return [];
    const normalized = searchTerm.trim().toLowerCase();
    return [...metrics.userActivities]
      .filter(({ user }) => {
        const matchesRole = roleFilter === "ALL" || user.vaiTro === roleFilter;
        const matchesStatus =
          statusFilter === "ALL" || user.trangThai === statusFilter;
        const matchesQuery =
          !normalized ||
          user.hoTen.toLowerCase().includes(normalized) ||
          user.email.toLowerCase().includes(normalized);
        return matchesRole && matchesStatus && matchesQuery;
      })
      .sort(
        (a, b) =>
          Date.parse(b.user.ngayTao) - Date.parse(a.user.ngayTao) ||
          b.user.id - a.user.id,
      );
  }, [metrics, searchTerm, roleFilter, statusFilter]);

  const handleSyncBackend = async () => {
    setIsSyncing(true);
    try {
      const users = await fetchBackendUsers();
      syncBackendUsersToAdminStore(users);
      setToast(`Đã đồng bộ ${users.length} tài khoản từ máy chủ Backend.`);
    } catch {
      setToast("Không thể tải danh sách tài khoản từ máy chủ Backend.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfirmLock = () => {
    if (!lockTarget) return;
    toggleUserLock(lockTarget.user.id, "BiKhoa", lockReason);
    setToast(`Đã khóa tài khoản ${lockTarget.user.hoTen}.`);
    setLockTarget(null);
    setLockReason("");
  };

  const handleUnlock = (activity: ComputedUserActivity) => {
    toggleUserLock(activity.user.id, "HoatDong");
    setToast(`Đã mở khóa tài khoản ${activity.user.hoTen}.`);
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store || !metrics) return null;

  const { userBreakdown } = metrics;

  return (
    <Box>
      <AdminPageHeader
        title="Quản lý người dùng"
        subtitle="Quản lý tập trung Học viên (Sinh viên), Giảng viên và Quản trị viên — số liệu khóa học và tài chính tự động đồng bộ."
        action={
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
            <Chip label={`Tổng: ${userBreakdown.total}`} />
            <Chip label={`Học viên: ${userBreakdown.hocVien}`} variant="outlined" />
            <Chip label={`Giảng viên: ${userBreakdown.giangVien}`} color="primary" variant="outlined" />
            <Chip label={`Hoạt động: ${userBreakdown.active}`} color="success" variant="outlined" />
            <Chip label={`Bị khóa: ${userBreakdown.locked}`} color="error" variant="outlined" />
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshIcon fontSize="small" />}
              disabled={isSyncing}
              onClick={handleSyncBackend}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              {isSyncing ? "Đang đồng bộ..." : "Đồng bộ từ API"}
            </Button>
          </Stack>
        }
      />

      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 3,
          border: "1px solid #e4e7ec",
          borderRadius: 2.5,
          bgcolor: "#fff",
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          sx={{ alignItems: { md: "center" } }}
        >
          <TextField
            fullWidth
            size="small"
            placeholder="Tìm theo họ tên hoặc email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <SearchIcon sx={{ color: "action.active", mr: 1 }} />
                ),
              },
            }}
          />
          <TextField
            select
            size="small"
            label="Vai trò"
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value as AdminUserRole | "ALL")
            }
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="ALL">Tất cả vai trò</MenuItem>
            <MenuItem value="HocVien">Học viên</MenuItem>
            <MenuItem value="GiangVien">Giảng viên</MenuItem>
            <MenuItem value="Admin">Quản trị viên</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Trạng thái"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as AdminUserStatus | "ALL")
            }
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="ALL">Tất cả trạng thái</MenuItem>
            <MenuItem value="HoatDong">Đang hoạt động</MenuItem>
            <MenuItem value="BiKhoa">Đã bị khóa</MenuItem>
            <MenuItem value="NgungHoatDong">Ngừng hoạt động</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          border: "1px solid #e4e7ec",
          borderRadius: 2.5,
          bgcolor: "#fff",
        }}
      >
        <Table>
          <TableHead sx={{ bgcolor: "#f8f9fb" }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Người dùng</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Vai trò</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Chi tiêu / Thu nhập</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Ngày tham gia</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                Thao tác
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredActivities.length > 0 ? (
              filteredActivities.map((activity) => {
                const { user, courseCount, totalAmount, orderCount } = activity;
                const roleMeta = USER_ROLE_META[user.vaiTro];
                const statusMeta = USER_STATUS_META[user.trangThai];
                const isAdmin = user.vaiTro === "Admin";
                return (
                  <TableRow key={`${user.id}-${user.email}`} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Avatar
                          sx={{
                            width: 36,
                            height: 36,
                            bgcolor: isAdmin ? "#5624d0" : "#1c1d1f",
                            fontSize: 14,
                            fontWeight: 700,
                          }}
                        >
                          {user.hoTen.charAt(0).toUpperCase()}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {user.hoTen}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {user.email}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={roleMeta.label}
                        color={roleMeta.color}
                        size="small"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {courseCount} khóa học
                      </Typography>
                      {user.vaiTro === "GiangVien" && (
                        <Typography variant="caption" color="text.secondary">
                          {orderCount} lượt ghi danh
                        </Typography>
                      )}
                      {user.vaiTro === "HocVien" && orderCount > 0 && (
                        <Typography variant="caption" color="text.secondary">
                          {orderCount} đơn đã duyệt
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>
                      {totalAmount > 0 ? formatVnd(totalAmount) : "0 ₫"}
                    </TableCell>
                    <TableCell sx={{ fontSize: 13, color: "#6a6f73" }}>
                      {formatDateVi(user.ngayTao)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={statusMeta.label}
                        color={statusMeta.color}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack
                        direction="row"
                        spacing={0.5}
                        sx={{ justifyContent: "flex-end" }}
                      >
                        <Tooltip title="Xem chi tiết">
                          <IconButton
                            size="small"
                            aria-label={`Xem ${user.hoTen}`}
                            onClick={() => setSelectedActivity(activity)}
                          >
                            <ViewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {!isAdmin &&
                          (user.trangThai === "BiKhoa" ? (
                            <Tooltip title="Mở khóa tài khoản">
                              <IconButton
                                size="small"
                                color="success"
                                aria-label={`Mở khóa ${user.hoTen}`}
                                onClick={() => handleUnlock(activity)}
                              >
                                <UnlockIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          ) : (
                            <Tooltip title="Khóa tài khoản">
                              <IconButton
                                size="small"
                                color="error"
                                aria-label={`Khóa ${user.hoTen}`}
                                onClick={() => {
                                  setLockTarget(activity);
                                  setLockReason("");
                                }}
                              >
                                <LockIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          ))}
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    Không tìm thấy người dùng nào phù hợp bộ lọc.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={Boolean(selectedActivity)}
        onClose={() => setSelectedActivity(null)}
        maxWidth="sm"
        fullWidth
      >
        {selectedActivity && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>
              Hồ sơ người dùng #{selectedActivity.user.id}
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
                  <Avatar
                    sx={{
                      width: 52,
                      height: 52,
                      bgcolor: "#5624d0",
                      fontSize: 20,
                      fontWeight: 700,
                    }}
                  >
                    {selectedActivity.user.hoTen.charAt(0).toUpperCase()}
                  </Avatar>
                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      {selectedActivity.user.hoTen}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {selectedActivity.user.email}
                    </Typography>
                  </Box>
                </Stack>
                <Divider />
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, 1fr)",
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Vai trò
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {USER_ROLE_META[selectedActivity.user.vaiTro].label}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Trạng thái
                    </Typography>
                    <Box sx={{ mt: 0.5 }}>
                      <Chip
                        label={
                          USER_STATUS_META[selectedActivity.user.trangThai].label
                        }
                        color={
                          USER_STATUS_META[selectedActivity.user.trangThai].color
                        }
                        size="small"
                      />
                    </Box>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Ngày tạo tài khoản
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatDateVi(selectedActivity.user.ngayTao)}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      {selectedActivity.user.vaiTro === "GiangVien"
                        ? "Khóa học giảng dạy & Thu nhập"
                        : "Khóa học đã duyệt & Chi tiêu"}
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {selectedActivity.courseCount} khóa ·{" "}
                      {formatVnd(selectedActivity.totalAmount)}
                    </Typography>
                  </Box>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Giới thiệu
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {selectedActivity.user.gioiThieu}
                  </Typography>
                </Box>
                {selectedActivity.user.lyDoKhoa && (
                  <Alert severity="error">
                    <strong>Lý do khóa:</strong>{" "}
                    {selectedActivity.user.lyDoKhoa}
                  </Alert>
                )}
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}>
              <Button onClick={() => setSelectedActivity(null)}>Đóng</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog
        open={Boolean(lockTarget)}
        onClose={() => setLockTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Khóa tài khoản người dùng
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Bạn đang khóa tài khoản{" "}
            <strong>{lockTarget?.user.hoTen}</strong> (
            {lockTarget?.user.email}). Người dùng sẽ không thể đăng nhập cho đến
            khi được mở khóa.
          </Typography>
          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Lý do khóa tài khoản"
            placeholder="Ví dụ: Vi phạm điều khoản cộng đồng hoặc giao dịch bất thường..."
            value={lockReason}
            onChange={(e) => setLockReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setLockTarget(null)}>Hủy</Button>
          <Button variant="contained" color="error" onClick={handleConfirmLock}>
            Xác nhận khóa
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3200}
        onClose={() => setToast(null)}
        message={toast}
      />
    </Box>
  );
}
