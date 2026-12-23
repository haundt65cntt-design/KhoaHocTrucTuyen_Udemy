"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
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
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import { formatDateVi } from "../../../lib/admin-helpers";
import {
  deleteCategory,
  slugifyVietnamese,
  upsertCategory,
  type AdminCategoryRecord,
} from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import {
  createCategoryApi,
  deleteCategoryApi,
  getCategories,
  updateCategoryApi,
  type BackendCategory,
} from "../../../services/categories-api";

type CategoryFormState = {
  id?: number;
  tenDanhMuc: string;
  duongDan: string;
  moTa: string;
  slugManuallyEdited: boolean;
};

const EMPTY_FORM: CategoryFormState = {
  tenDanhMuc: "",
  duongDan: "",
  moTa: "",
  slugManuallyEdited: false,
};

function mapBackendCategory(item: BackendCategory): AdminCategoryRecord {
  return {
    id: item.maDanhMuc,
    tenDanhMuc: item.tenDanhMuc,
    duongDan: item.duongDan,
    moTa: item.moTa ?? "",
    ngayTao: item.ngayTao ?? item.createdAt ?? new Date().toISOString(),
  };
}

export default function AdminCategoriesPage() {
  const { store, error } = useAdminStore();
  const [backendCategories, setBackendCategories] = useState<
    AdminCategoryRecord[] | null
  >(null);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState<CategoryFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryRecord | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setApiError(null);
    try {
      const items = await getCategories();
      setBackendCategories(items.map(mapBackendCategory));
    } catch (err) {
      setApiError(
        getFriendlyApiErrorMessage(err, "Không thể tải danh mục từ máy chủ."),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCategories]);

  const categoriesSource = useMemo(
    () => backendCategories ?? store?.categories ?? [],
    [backendCategories, store?.categories],
  );

  const courseCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (!store) return counts;
    for (const course of store.courses) {
      counts.set(course.danhMuc, (counts.get(course.danhMuc) ?? 0) + 1);
    }
    return counts;
  }, [store]);

  const filteredCategories = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    return categoriesSource.filter(
      (cat) =>
        !normalized ||
        cat.tenDanhMuc.toLowerCase().includes(normalized) ||
        cat.duongDan.toLowerCase().includes(normalized) ||
        cat.moTa.toLowerCase().includes(normalized),
    );
  }, [categoriesSource, searchTerm]);

  const openCreateDialog = () => {
    setFormState(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditDialog = (category: AdminCategoryRecord) => {
    setFormState({
      id: category.id,
      tenDanhMuc: category.tenDanhMuc,
      duongDan: category.duongDan,
      moTa: category.moTa,
      slugManuallyEdited: true,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const tenDanhMuc = formState.tenDanhMuc.trim();
    const duongDan = formState.duongDan.trim().toLowerCase();
    const moTa = formState.moTa.trim();

    if (!tenDanhMuc || tenDanhMuc.length > 100) {
      setFormError("Tên danh mục không được để trống và tối đa 100 ký tự.");
      return;
    }
    if (!/^[a-z0-9-]+$/.test(duongDan) || duongDan.length > 150) {
      setFormError(
        "Đường dẫn (slug) chỉ gồm chữ thường, số và dấu gạch ngang (tối đa 150 ký tự).",
      );
      return;
    }
    if (moTa.length > 500) {
      setFormError("Mô tả tối đa 500 ký tự.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (formState.id) {
        const updated = await updateCategoryApi(formState.id, {
          tenDanhMuc,
          duongDan,
          moTa,
        });
        const mapped = mapBackendCategory(updated);
        setBackendCategories((prev) =>
          prev
            ? prev.map((item) => (item.id === mapped.id ? mapped : item))
            : [mapped],
        );
        upsertCategory({
          id: mapped.id,
          tenDanhMuc: mapped.tenDanhMuc,
          duongDan: mapped.duongDan,
          moTa: mapped.moTa,
        });
        setToast(`Đã cập nhật danh mục "${mapped.tenDanhMuc}".`);
      } else {
        const created = await createCategoryApi({
          tenDanhMuc,
          duongDan,
          moTa: moTa || undefined,
        });
        const mapped = mapBackendCategory(created);
        setBackendCategories((prev) => (prev ? [mapped, ...prev] : [mapped]));
        upsertCategory({
          tenDanhMuc: mapped.tenDanhMuc,
          duongDan: mapped.duongDan,
          moTa: mapped.moTa,
        });
        setToast(`Đã thêm danh mục "${mapped.tenDanhMuc}".`);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(
        getFriendlyApiErrorMessage(err, "Không thể lưu danh mục lên máy chủ."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setApiError(null);
    try {
      await deleteCategoryApi(deleteTarget.id);
      setBackendCategories((prev) =>
        prev ? prev.filter((item) => item.id !== deleteTarget.id) : prev,
      );
      deleteCategory(deleteTarget.id);
      setToast(`Đã xóa danh mục "${deleteTarget.tenDanhMuc}".`);
      setDeleteTarget(null);
    } catch (err) {
      setApiError(
        getFriendlyApiErrorMessage(err, "Không thể xóa danh mục trên máy chủ."),
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store && !backendCategories && isLoading) {
    return (
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", py: 4 }}>
        <CircularProgress size={22} />
        <Typography variant="body2">Đang tải danh mục từ máy chủ...</Typography>
      </Stack>
    );
  }

  return (
    <Box>
      <AdminPageHeader
        title="Quản lý danh mục"
        subtitle="Đồng bộ trực tiếp với API /categories: thêm mới, cập nhật đường dẫn hoặc xóa các danh mục khóa học."
        action={
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              disabled={isLoading}
              onClick={() => void loadCategories()}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Làm mới
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={openCreateDialog}
              sx={{
                textTransform: "none",
                fontWeight: 700,
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
              }}
            >
              Thêm danh mục
            </Button>
          </Stack>
        }
      />

      {apiError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {apiError}
        </Alert>
      )}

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
        <TextField
          fullWidth
          size="small"
          placeholder="Tìm theo tên danh mục, slug hoặc mô tả..."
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
              <TableCell sx={{ fontWeight: 700 }}>Tên danh mục</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Đường dẫn (Slug)</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Mô tả</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Số khóa học</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Ngày tạo</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                Thao tác
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredCategories.length > 0 ? (
              filteredCategories.map((cat) => {
                const count = courseCounts.get(cat.tenDanhMuc) ?? 0;
                return (
                  <TableRow key={cat.id} hover>
                    <TableCell sx={{ fontWeight: 700 }}>
                      {cat.tenDanhMuc}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={`/${cat.duongDan}`}
                        size="small"
                        variant="outlined"
                        sx={{ fontFamily: "monospace" }}
                      />
                    </TableCell>
                    <TableCell sx={{ maxWidth: 360, color: "#475467" }}>
                      {cat.moTa || "Chưa có mô tả"}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={`${count} khóa học`}
                        size="small"
                        color={count > 0 ? "primary" : "default"}
                      />
                    </TableCell>
                    <TableCell sx={{ fontSize: 13, color: "#6a6f73" }}>
                      {formatDateVi(cat.ngayTao)}
                    </TableCell>
                    <TableCell align="right">
                      <Stack
                        direction="row"
                        spacing={0.5}
                        sx={{ justifyContent: "flex-end" }}
                      >
                        <Tooltip title="Sửa danh mục">
                          <IconButton
                            size="small"
                            color="primary"
                            aria-label={`Sửa ${cat.tenDanhMuc}`}
                            onClick={() => openEditDialog(cat)}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Xóa danh mục">
                          <IconButton
                            size="small"
                            color="error"
                            aria-label={`Xóa ${cat.tenDanhMuc}`}
                            onClick={() => setDeleteTarget(cat)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    Không có danh mục nào phù hợp.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <Box component="form" onSubmit={handleSubmit}>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {formState.id ? "Chỉnh sửa danh mục" : "Thêm danh mục mới"}
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2.5} sx={{ pt: 0.5 }}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField
                required
                fullWidth
                label="Tên danh mục"
                value={formState.tenDanhMuc}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setFormState((prev) => ({
                    ...prev,
                    tenDanhMuc: nextName,
                    duongDan: prev.slugManuallyEdited
                      ? prev.duongDan
                      : slugifyVietnamese(nextName),
                  }));
                }}
              />
              <TextField
                required
                fullWidth
                label="Đường dẫn (Slug)"
                value={formState.duongDan}
                helperText="Tự động tạo từ tên danh mục, không dấu và phân tách bằng dấu gạch ngang."
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    duongDan: e.target.value,
                    slugManuallyEdited: true,
                  }))
                }
              />
              <TextField
                fullWidth
                multiline
                minRows={3}
                label="Mô tả danh mục"
                value={formState.moTa}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, moTa: e.target.value }))
                }
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setFormOpen(false)} disabled={isSubmitting}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={isSubmitting}
              sx={{
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
              }}
            >
              {isSubmitting
                ? "Đang lưu..."
                : formState.id
                  ? "Lưu thay đổi"
                  : "Tạo danh mục"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Xóa danh mục</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Bạn có chắc muốn xóa danh mục{" "}
            <strong>{deleteTarget?.tenDanhMuc}</strong>?
          </Typography>
          {deleteTarget &&
            (courseCounts.get(deleteTarget.tenDanhMuc) ?? 0) > 0 && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                Hiện có {courseCounts.get(deleteTarget.tenDanhMuc)} khóa học thuộc
                danh mục này.
              </Alert>
            )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
            Hủy
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={isDeleting}
            onClick={handleDeleteConfirm}
          >
            {isDeleting ? "Đang xóa..." : "Xóa danh mục"}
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
