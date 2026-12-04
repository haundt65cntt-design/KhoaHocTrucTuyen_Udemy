"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CourseCard from "../../components/course-card";
import { useLanguage } from "../../i18n/language-provider";
import { categories, categoryMessages, courses } from "../../lib/course-catalog";
import styles from "./courses.module.css";

type SortOrder = "popular" | "rating" | "price-low" | "price-high";

type CourseListingProps = {
  initialQuery: string;
};

export default function CourseListing({
  initialQuery,
}: CourseListingProps) {
  const { locale, t } = useLanguage();
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState("Tất cả");
  const [sortOrder, setSortOrder] = useState<SortOrder>("popular");
  const [favorites, setFavorites] = useState<number[]>([]);

  const visibleCourses = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase(locale);
    const filtered = courses.filter((course) => {
      const matchesCategory =
        selectedCategory === "Tất cả" || course.category === selectedCategory;
      const searchableText = [
        t(course.titleKey),
        course.instructor,
        t(categoryMessages[course.category]),
      ]
        .join(" ")
        .toLocaleLowerCase(locale);

      return matchesCategory && searchableText.includes(normalizedQuery);
    });

    return filtered.sort((first, second) => {
      switch (sortOrder) {
        case "rating":
          return Number(second.rating) - Number(first.rating);
        case "price-low":
          return first.priceAmount - second.priceAmount;
        case "price-high":
          return second.priceAmount - first.priceAmount;
        case "popular":
          return second.studentCount - first.studentCount;
      }
    });
  }, [locale, query, selectedCategory, sortOrder, t]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const search = query.trim();
    router.push(search ? `/courses?q=${encodeURIComponent(search)}` : "/courses");
  };

  const clearFilters = () => {
    setQuery("");
    setSelectedCategory("Tất cả");
    setSortOrder("popular");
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
    selectedCategory !== "Tất cả" ||
    sortOrder !== "popular";

  return (
    <div className={styles.shell}>
      <div className={styles.promoBanner}>
        <span>
          <strong>{t("promoLead")}</strong> {t("promoHighlight")}
        </span>
        <Link href="/signup">{t("signup")}</Link>
      </div>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.brand} href="/" aria-label="Udemy trang chủ">
            <span className={styles.brandCaret} aria-hidden="true">
              ^
            </span>
            udemy
          </Link>
          <nav className={styles.headerNav} aria-label={t("menu")}>
            <Link href="/">{t("explore")}</Link>
          </nav>
          <form
            className={`${styles.searchForm} ${styles.headerSearch}`}
            role="search"
            onSubmit={handleSearchSubmit}
          >
            <SearchRoundedIcon aria-hidden="true" />
            <input
              type="search"
              name="q"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("search")}
              aria-label={t("search")}
            />
            {query && (
              <button
                type="button"
                className={styles.clearSearch}
                aria-label={t("clearSearch")}
                onClick={() => setQuery("")}
              >
                ×
              </button>
            )}
            <button
              className={styles.searchButton}
              type="submit"
              aria-label={t("search")}
            >
              <SearchRoundedIcon />
            </button>
          </form>
          <nav className={styles.accountNav} aria-label={t("menu")}>
            <Link href="/login">{t("login")}</Link>
            <Link href="/signup">{t("signup")}</Link>
          </nav>
        </div>
      </header>

      <main className={styles.main}>
        <section aria-labelledby="catalog-title">
          <div className={styles.resultsHeading}>
            <h1 id="catalog-title">{t("searchResults")}</h1>
            {query.trim() && <p>“{query.trim()}”</p>}
          </div>

          <div className={styles.filterToolbar}>
            <div className="filter-row" aria-label={t("filterAria")}>
              {categories.map((category) => (
                <button
                  className={`filter-chip${selectedCategory === category.value ? " is-active" : ""}`}
                  key={category.value}
                  onClick={() => setSelectedCategory(category.value)}
                  type="button"
                  aria-pressed={selectedCategory === category.value}
                >
                  {t(category.label)}
                </button>
              ))}
            </div>
            <label className={styles.sortControl}>
              <span>{t("sortBy")}</span>
              <select
                value={sortOrder}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (
                    value === "popular" ||
                    value === "rating" ||
                    value === "price-low" ||
                    value === "price-high"
                  ) {
                    setSortOrder(value);
                  }
                }}
              >
                <option value="popular">{t("sortPopular")}</option>
                <option value="rating">{t("sortRating")}</option>
                <option value="price-low">{t("sortPriceLow")}</option>
                <option value="price-high">{t("sortPriceHigh")}</option>
              </select>
            </label>
          </div>

          <div className={styles.resultsRow}>
            <p aria-live="polite">
              {t("coursesFound").replace(
                "{count}",
                String(visibleCourses.length),
              )}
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

          {visibleCourses.length > 0 ? (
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
          ) : (
            <div className="empty-results">
              <SearchRoundedIcon />
              <h2>{t("noResults")}</h2>
              <p>{t("noResultsHint")}</p>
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
    </div>
  );
}
