"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import {
  Alert,
  Box,
  Pagination,
  Skeleton,
  Stack,
} from "@mui/material";
import CourseCard from "../../components/course-card";
import SiteFooter from "../../components/site-footer";
import SiteHeader from "../../components/site-header";
import { useLanguage } from "../../i18n/language-provider";
import { type Course } from "../../lib/course-catalog";
import { getMediaBlob } from "../../lib/media-store";
import { useAuthSession } from "../../lib/use-auth-session";
import {
  fetchServerCatalogMeta,
  getLocalDeletedCourseIds,
  INSTRUCTOR_COURSES_EVENT,
  mapBackendListItemToCourse,
} from "../../lib/use-catalog-courses";
import { getFriendlyApiErrorMessage } from "../../services/api";
import {
  getCategories,
  type BackendCategory,
} from "../../services/categories-api";
import {
  searchPublicCourses,
  type BackendCourseListItem,
} from "../../services/courses-api";
import { getCourseReviewsApi } from "../../services/reviews-api";
import styles from "./courses.module.css";

type SortOrder = "default" | "price-low" | "price-high";

const LEVEL_OPTIONS = [
  { value: "", label: "Tất cả trình độ" },
  { value: "Co ban", label: "Cơ bản" },
  { value: "Trung cap", label: "Trung cấp" },
  { value: "Nang cao", label: "Nâng cao" },
  { value: "Moi cap do", label: "Mọi cấp độ" },
];

const PAGE_LIMIT = 12;

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} ₫`;
}

function mapListItemToCourse(
  item: BackendCourseListItem,
  categoryName?: string,
  reviewStats?: { average: number; count: number },
  localThumbnailUrl?: string,
): Course {
  const base = mapBackendListItemToCourse(item);
  const priceAmount =
    typeof item.price === "number" && Number.isFinite(item.price)
      ? Math.max(0, item.price)
      : 0;
  const count = reviewStats?.count ?? 0;
  const avg = count > 0 && reviewStats ? reviewStats.average.toFixed(1) : "0.0";

  return {
    ...base,
    customCategory: categoryName || base.customCategory,
    rating: avg,
    reviews: String(count),
    students: "0",
    studentCount: 0,
    price: priceAmount === 0 ? "Miễn phí" : formatVnd(priceAmount),
    oldPrice: "",
    priceAmount,
    badge: "",
    image: localThumbnailUrl || base.image,
    hasCustomThumbnail: Boolean(localThumbnailUrl || base.hasCustomThumbnail),
  };
}

type CourseListingInnerProps = {
  initialQuery: string;
  initialCategoryId?: number;
  initialLevel: string;
  initialPage: number;
};

export default function CourseListing() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? searchParams.get("keyword") ?? "";
  const rawCategory = searchParams.get("maDanhMuc");
  const parsedCategory = rawCategory ? Number(rawCategory) : undefined;
  const initialCategoryId =
    parsedCategory && Number.isFinite(parsedCategory) && parsedCategory > 0
      ? parsedCategory
      : undefined;
  const initialLevel = searchParams.get("trinhDo") ?? "";
  const rawPage = Number(searchParams.get("page") ?? "1");
  const initialPage =
    Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;

  return (
    <CourseListingInner
      key={`${initialQuery}-${initialCategoryId ?? "all"}-${initialLevel}`}
      initialQuery={initialQuery}
      initialCategoryId={initialCategoryId}
      initialLevel={initialLevel}
      initialPage={initialPage}
    />
  );
}

function CourseListingInner({
  initialQuery,
  initialCategoryId,
  initialLevel,
  initialPage,
}: CourseListingInnerProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const auth = useAuthSession();

  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [selectedCategoryId, setSelectedCategoryId] = useState<
    number | undefined
  >(initialCategoryId);
  const [selectedLevel, setSelectedLevel] = useState(initialLevel);
  const [page, setPage] = useState(initialPage);
  const [sortOrder, setSortOrder] = useState<SortOrder>("default");
  const [favorites, setFavorites] = useState<number[]>([]);

  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [items, setItems] = useState<BackendCourseListItem[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [serverThumbnails, setServerThumbnails] = useState<
    Record<string, string>
  >({});
  const [reviewStatsByCourse, setReviewStatsByCourse] = useState<
    Record<number, { average: number; count: number }>
  >({});
  const [localThumbsByCourse, setLocalThumbsByCourse] = useState<
    Record<number, string>
  >({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metaNonce, setMetaNonce] = useState(0);

  useEffect(() => {
    const refreshMeta = () => setMetaNonce((n) => n + 1);
    window.addEventListener(INSTRUCTOR_COURSES_EVENT, refreshMeta);
    window.addEventListener("focus", refreshMeta);
    return () => {
      window.removeEventListener(INSTRUCTOR_COURSES_EVENT, refreshMeta);
      window.removeEventListener("focus", refreshMeta);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchServerCatalogMeta()
      .then((meta) => {
        if (!active) return;
        setDeletedIds(meta.deletedIds);
        setServerThumbnails(meta.thumbnails);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [metaNonce]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    getCategories()
      .then((list) => {
        if (active) setCategories(list);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      searchPublicCourses({
        keyword: debouncedQuery.trim() || undefined,
        maDanhMuc: selectedCategoryId,
        trinhDo: selectedLevel || undefined,
        page,
        limit: PAGE_LIMIT,
      })
        .then(async (res) => {
          if (!active) return;
          setItems(res.items);
          setTotal(res.total);

          const statsEntries = await Promise.all(
            res.items.map(async (courseItem) => {
              try {
                const revList = await getCourseReviewsApi(courseItem.id);
                const count = revList.length;
                const avg =
                  count > 0
                    ? revList.reduce((sum, r) => sum + Number(r.soSao || 0), 0) /
                      count
                    : 0;
                return [courseItem.id, { average: avg, count }] as const;
              } catch {
                return [courseItem.id, { average: 0, count: 0 }] as const;
              }
            }),
          );
          if (active) {
            setReviewStatsByCourse(Object.fromEntries(statsEntries));
          }
        })
        .catch((err) => {
          if (!active) return;
          setItems([]);
          setTotal(0);
          setError(
            getFriendlyApiErrorMessage(err, "Không thể tải danh sách khóa học."),
          );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [debouncedQuery, selectedCategoryId, selectedLevel, page]);

  const selectedCategoryName = useMemo(() => {
    if (!selectedCategoryId) return "Tất cả";
    return (
      categories.find((c) => c.maDanhMuc === selectedCategoryId)?.tenDanhMuc ??
      "Tất cả"
    );
  }, [categories, selectedCategoryId]);

  useEffect(() => {
    if (items.length === 0) return;
    let disposed = false;
    const createdUrls: string[] = [];

    Promise.all(
      items.map(async (item) => {
        const blob = await getMediaBlob(`media:thumbnail:${item.id}`).catch(
          () => null,
        );
        if (!blob) return [item.id, ""] as const;
        const url = URL.createObjectURL(blob);
        createdUrls.push(url);
        return [item.id, url] as const;
      }),
    )
      .then((entries) => {
        if (disposed) {
          createdUrls.forEach((url) => URL.revokeObjectURL(url));
          return;
        }
        const nextMap: Record<number, string> = {};
        entries.forEach(([id, url]) => {
          if (url) nextMap[id] = url;
        });
        setLocalThumbsByCourse(nextMap);
      })
      .catch(() => {});

    return () => {
      disposed = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [items]);

  const { visibleCourses, hiddenCount } = useMemo(() => {
    const deletedSet = new Set<string>([
      ...deletedIds,
      ...getLocalDeletedCourseIds(),
    ]);
    const activeItems = items.filter(
      (item) => !deletedSet.has(String(item.id)),
    );
    const mapped = activeItems.map((item) => {
      const serverThumb = serverThumbnails[`media:thumbnail:${item.id}`];
      return mapListItemToCourse(
        serverThumb ? { ...item, thumbnailUrl: serverThumb } : item,
        selectedCategoryId ? selectedCategoryName : undefined,
        reviewStatsByCourse[item.id],
        localThumbsByCourse[item.id],
      );
    });
    const sorted =
      sortOrder === "price-low"
        ? [...mapped].sort((a, b) => a.priceAmount - b.priceAmount)
        : sortOrder === "price-high"
          ? [...mapped].sort((a, b) => b.priceAmount - a.priceAmount)
          : mapped;
    return {
      visibleCourses: sorted,
      hiddenCount: items.length - activeItems.length,
    };
  }, [
    deletedIds,
    items,
    localThumbsByCourse,
    reviewStatsByCourse,
    selectedCategoryId,
    selectedCategoryName,
    serverThumbnails,
    sortOrder,
  ]);

  const visibleTotal = Math.max(visibleCourses.length, total - hiddenCount);
  const totalPages = Math.max(1, Math.ceil(visibleTotal / PAGE_LIMIT));

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setPage(1);
  };

  const handleHeaderCategorySelect = (categoryLabel: string) => {
    if (categoryLabel === "Tất cả") {
      setSelectedCategoryId(undefined);
      setPage(1);
      return;
    }
    const found = categories.find(
      (cat) =>
        cat.tenDanhMuc.toLowerCase() === categoryLabel.trim().toLowerCase(),
    );
    setSelectedCategoryId(found?.maDanhMuc);
    setPage(1);
  };

  const clearFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setSelectedCategoryId(undefined);
    setSelectedLevel("");
    setSortOrder("default");
    setPage(1);
    router.replace("/courses", { scroll: false });
  };

  const toggleFavorite = (courseId: number) => {
    setFavorites((current) =>
      current.includes(courseId)
        ? current.filter((id) => id !== courseId)
        : [...current, courseId],
    );
  };

  const hasActiveFilters =
    query.trim() !== "" ||
    selectedCategoryId !== undefined ||
    selectedLevel !== "" ||
    sortOrder !== "default";

  return (
    <div className={styles.shell}>
      <SiteHeader
        query={query}
        onQueryChange={handleQueryChange}
        selectedCategory={selectedCategoryName}
        onSelectCategory={handleHeaderCategorySelect}
        auth={auth}
      />

      <main className={styles.main}>
        <section id="courses" aria-labelledby="catalog-title">
          <div className={styles.resultsHeading}>
            <h1 id="catalog-title">{t("searchResults")}</h1>
            {query.trim() && <p>“{query.trim()}”</p>}
          </div>

          <div className={styles.filterToolbar}>
            <div className="filter-row" aria-label={t("filterAria")}>
              <button
                className={`filter-chip${selectedCategoryId === undefined ? " is-active" : ""}`}
                onClick={() => {
                  setSelectedCategoryId(undefined);
                  setPage(1);
                }}
                type="button"
                aria-pressed={selectedCategoryId === undefined}
              >
                Tất cả
              </button>
              {categories.map((category) => (
                <button
                  className={`filter-chip${selectedCategoryId === category.maDanhMuc ? " is-active" : ""}`}
                  key={category.maDanhMuc}
                  onClick={() => {
                    setSelectedCategoryId(category.maDanhMuc);
                    setPage(1);
                  }}
                  type="button"
                  aria-pressed={selectedCategoryId === category.maDanhMuc}
                >
                  {category.tenDanhMuc}
                </button>
              ))}
            </div>

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1.5}
              sx={{ alignItems: { xs: "stretch", sm: "center" } }}
            >
              <label className={styles.sortControl}>
                <span>Trình độ</span>
                <select
                  aria-label="Lọc theo trình độ"
                  value={selectedLevel}
                  onChange={(event) => {
                    setSelectedLevel(event.currentTarget.value);
                    setPage(1);
                  }}
                >
                  {LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.value || "all"} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.sortControl}>
                <span>{t("sortBy")}</span>
                <select
                  value={sortOrder}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (
                      value === "default" ||
                      value === "price-low" ||
                      value === "price-high"
                    ) {
                      setSortOrder(value);
                    }
                  }}
                >
                  <option value="default">Mặc định</option>
                  <option value="price-low">{t("sortPriceLow")}</option>
                  <option value="price-high">{t("sortPriceHigh")}</option>
                </select>
              </label>
            </Stack>
          </div>

          <div className={styles.resultsRow}>
            <p aria-live="polite">
              {loading
                ? "Đang tìm kiếm khóa học..."
                : `Tìm thấy ${visibleTotal} khóa học`}
            </p>
            {hasActiveFilters && (
              <button
                className={styles.clearFilters}
                type="button"
                onClick={clearFilters}
              >
                {t("clearFilters")}
              </button>
            )}
          </div>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {loading ? (
            <div className={styles.resultsGrid} aria-busy="true" aria-label="Đang tải danh sách khóa học">
              {Array.from({ length: 8 }).map((_, idx) => (
                <Box
                  key={idx}
                  sx={{
                    border: "1px solid #e3e6e8",
                    borderRadius: "8px",
                    overflow: "hidden",
                    bgcolor: "#fff",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <Skeleton
                    variant="rectangular"
                    sx={{ width: "100%", height: "auto", aspectRatio: "16 / 9" }}
                    animation="wave"
                  />
                  <Box sx={{ p: 1.75 }}>
                    <Skeleton width="35%" height={16} animation="wave" />
                    <Skeleton width="90%" height={22} sx={{ mt: 0.75 }} animation="wave" />
                    <Skeleton width="70%" height={22} animation="wave" />
                    <Skeleton width="45%" height={16} sx={{ mt: 0.75 }} animation="wave" />
                    <Skeleton width="55%" height={16} sx={{ mt: 0.75 }} animation="wave" />
                    <Stack
                      direction="row"
                      sx={{
                        mt: 1.5,
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Skeleton width="32%" height={24} animation="wave" />
                      <Skeleton
                        variant="rounded"
                        width={92}
                        height={30}
                        animation="wave"
                      />
                    </Stack>
                  </Box>
                </Box>
              ))}
            </div>
          ) : visibleCourses.length > 0 ? (
            <>
              <div className={styles.resultsGrid}>
                {visibleCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    favorite={favorites.includes(course.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <Stack sx={{ alignItems: "center", mt: 4 }}>
                  <Pagination
                    count={totalPages}
                    page={page}
                    onChange={(_, nextPage) => {
                      setPage(nextPage);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    color="primary"
                    shape="rounded"
                  />
                </Stack>
              )}
            </>
          ) : (
            <div className="empty-results">
              <SearchRoundedIcon />
              <h2>Không tìm thấy khóa học phù hợp</h2>
              <p>
                Thử thay đổi từ khóa, danh mục hoặc trình độ để xem thêm khóa học.
              </p>
              <button
                className={styles.clearFiltersButton}
                type="button"
                onClick={clearFilters}
              >
                {t("clearFilters")}
              </button>
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
