"use client";

import { useEffect, useMemo, useState } from "react";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import { Button, IconButton, InputBase } from "@mui/material";
import LanguagePicker from "../components/language-picker";
import { useLanguage } from "../i18n/language-provider";
import type { MessageKey } from "../i18n/messages";

type Course = {
  id: number;
  titleKey: MessageKey;
  instructor: string;
  category: string;
  rating: string;
  reviews: string;
  students: string;
  price: string;
  oldPrice: string;
  badge?: string;
  theme: string;
  image: string;
  mark: string;
};

const categories: { value: string; label: MessageKey }[] = [
  { value: "Tất cả", label: "categoryAll" },
  { value: "Lập trình", label: "categoryDevelopment" },
  { value: "Thiết kế", label: "categoryDesign" },
  { value: "Kinh doanh", label: "categoryBusiness" },
  { value: "Marketing", label: "categoryMarketing" },
  { value: "Phát triển bản thân", label: "categoryPersonal" },
];

const categoryMessages: Record<string, MessageKey> = {
  "Lập trình": "categoryDevelopment",
  "Thiết kế": "categoryDesign",
  "Kinh doanh": "categoryBusiness",
  Marketing: "categoryMarketing",
  "Phát triển bản thân": "categoryPersonal",
};

const heroPhotos = [
  "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85",
];

const courses: Course[] = [
  {
    id: 1,
    titleKey: "courseWeb",
    instructor: "Nguyễn Hoàng Nam",
    category: "Lập trình",
    rating: "4.8",
    reviews: "2.4k",
    students: "18.320",
    price: "299.000đ",
    oldPrice: "899.000đ",
    badge: "Bán chạy nhất",
    theme: "cover-purple",
    image:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=720&q=85",
    mark: "</>",
  },
  {
    id: 2,
    titleKey: "courseDesign",
    instructor: "Lê Minh Anh",
    category: "Thiết kế",
    rating: "4.9",
    reviews: "1.8k",
    students: "12.640",
    price: "349.000đ",
    oldPrice: "999.000đ",
    badge: "Được yêu thích",
    theme: "cover-orange",
    image:
      "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=720&q=85",
    mark: "✳",
  },
  {
    id: 3,
    titleKey: "courseMarketing",
    instructor: "Trần Quỳnh Chi",
    category: "Marketing",
    rating: "4.7",
    reviews: "986",
    students: "9.850",
    price: "279.000đ",
    oldPrice: "799.000đ",
    theme: "cover-blue",
    image:
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=720&q=85",
    mark: "↗",
  },
  {
    id: 4,
    titleKey: "courseData",
    instructor: "Phạm Đức Long",
    category: "Lập trình",
    rating: "4.8",
    reviews: "1.2k",
    students: "10.420",
    price: "329.000đ",
    oldPrice: "899.000đ",
    theme: "cover-green",
    image:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=720&q=85",
    mark: "01",
  },
  {
    id: 5,
    titleKey: "courseFinance",
    instructor: "Đỗ Thanh Tùng",
    category: "Kinh doanh",
    rating: "4.9",
    reviews: "742",
    students: "6.210",
    price: "199.000đ",
    oldPrice: "599.000đ",
    theme: "cover-pink",
    image:
      "https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?auto=format&fit=crop&w=720&q=85",
    mark: "₫",
  },
  {
    id: 6,
    titleKey: "courseCommunication",
    instructor: "Vũ Bảo Ngọc",
    category: "Phát triển bản thân",
    rating: "4.8",
    reviews: "653",
    students: "5.430",
    price: "249.000đ",
    oldPrice: "699.000đ",
    theme: "cover-yellow",
    image:
      "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=720&q=85",
    mark: "✦",
  },
];

export default function Home() {
  const { locale, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tất cả");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [heroPhotoIndex, setHeroPhotoIndex] = useState(0);
  const [isHeroHovered, setIsHeroHovered] = useState(false);

  useEffect(() => {
    document.title = `Udemy | ${t("heroFirst")} ${t("heroSecond")}`;
  }, [t]);

  useEffect(() => {
    if (
      isHeroHovered ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setHeroPhotoIndex((current) => (current + 1) % heroPhotos.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [heroPhotoIndex, isHeroHovered]);

  const visibleCourses = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("vi");

    return courses.filter((course) => {
      const matchesCategory =
        selectedCategory === "Tất cả" || course.category === selectedCategory;
      const searchableText = `${t(course.titleKey)} ${course.instructor} ${t(
        categoryMessages[course.category],
      )}`.toLocaleLowerCase(locale);

      return matchesCategory && searchableText.includes(normalizedQuery);
    });
  }, [locale, query, selectedCategory, t]);

  const toggleFavorite = (courseId: number) => {
    setFavorites((current) =>
      current.includes(courseId)
        ? current.filter((id) => id !== courseId)
        : [...current, courseId],
    );
  };

  const changeHeroPhoto = (offset: number) => {
    setHeroPhotoIndex(
      (current) => (current + offset + heroPhotos.length) % heroPhotos.length,
    );
  };

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#" aria-label="Udemy trang chủ">
          udemy<span>.</span>
        </a>
        <button className="explore-link" type="button">
        {t("explore")}
        </button>
        <form className="search-bar" role="search" onSubmit={(event) => event.preventDefault()}>
          <SearchRoundedIcon aria-hidden="true" />
          <InputBase
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search")}
            inputProps={{ "aria-label": t("search") }}
            fullWidth
          />
          {query && (
            <button
              className="clear-search"
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("clearSearch")}
            >
              ×
            </button>
          )}
        </form>
        <nav className="header-links" aria-label="Điều hướng chính">
          <a href="#courses">{t("learning")}</a>
          <a href="#teach">{t("teaching")}</a>
        </nav>
        <IconButton className="header-icon" aria-label={t("cart")}>
          <ShoppingCartOutlinedIcon />
        </IconButton>
        <div className="auth-actions">
          <Button className="login-button" variant="outlined" href="/login">{t("login")}</Button>
          <Button className="signup-button" variant="contained" href="/signup">{t("signup")}</Button>
        </div>
        <LanguagePicker className="language-button" />
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" /> {t("heroEyebrow")}</p>
            <h1>
              {t("heroFirst")}
              <br />
              <span>{t("heroSecond")}</span>
            </h1>
            <p className="hero-description">
              {t("heroDescription")}
            </p>
            <div className="hero-actions">
              <Button
                className="hero-cta"
                variant="contained"
                href="#courses"
                endIcon={<PlayArrowRoundedIcon />}
              >
                {t("heroCta")}
              </Button>
              <div className="learner-proof">
                <div className="avatar-stack" aria-hidden="true">
                  <span>H</span><span>M</span><span>A</span><span>+</span>
                </div>
                <p><strong>12M+</strong><br />{t("learners")}</p>
              </div>
            </div>
            <div className="hero-proof-points">
              <span><span className="check-mark">✓</span> {t("ownPace")}</span>
              <span><span className="check-mark">✓</span> {t("lifetime")}</span>
            </div>
          </div>

          <div
            className="hero-art"
            role="region"
            aria-roledescription="carousel"
            aria-label={t("heroArtAlt")}
            onMouseEnter={() => setIsHeroHovered(true)}
            onMouseLeave={() => setIsHeroHovered(false)}
            onFocus={() => setIsHeroHovered(true)}
            onBlur={(event) => {
              const nextFocusedElement = event.relatedTarget;
              if (
                !(nextFocusedElement instanceof Node) ||
                !event.currentTarget.contains(nextFocusedElement)
              ) {
                setIsHeroHovered(false);
              }
            }}
          >
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div
              className="hero-image"
              key={heroPhotoIndex}
              role="group"
              aria-roledescription="slide"
              aria-label={`${heroPhotoIndex + 1} / ${heroPhotos.length}`}
              style={{ backgroundImage: `url("${heroPhotos[heroPhotoIndex]}")` }}
            >
              <div className="hero-image-shade" />
              <div className="hero-note">
                <span className="note-icon"><TrendingUpRoundedIcon /></span>
                <span><strong>{t("heroProgress")}</strong><small>{t("heroProgressDesc")}</small></span>
                <span className="note-arrow">↗</span>
              </div>
              <div className="hero-caption">
                <span className="caption-play"><PlayArrowRoundedIcon /></span>
                <span><strong>{t("heroExpert")}</strong><small>{t("heroExpertDesc")}</small></span>
              </div>
            </div>
            <IconButton
              className="hero-photo-control hero-photo-prev"
              aria-label={t("previousImage")}
              onClick={() => changeHeroPhoto(-1)}
            >
              <ChevronLeftRoundedIcon />
            </IconButton>
            <IconButton
              className="hero-photo-control hero-photo-next"
              aria-label={t("nextImage")}
              onClick={() => changeHeroPhoto(1)}
            >
              <ChevronRightRoundedIcon />
            </IconButton>
            <div className="hero-photo-indicators">
              {heroPhotos.map((_, index) => (
                <button
                  className={`hero-photo-indicator${heroPhotoIndex === index ? " is-active" : ""}`}
                  key={index}
                  type="button"
                  aria-label={`${t("selectImage")} ${index + 1}`}
                  aria-pressed={heroPhotoIndex === index}
                  onClick={() => setHeroPhotoIndex(index)}
                />
              ))}
            </div>
            <span className="art-sparkle sparkle-one">✦</span>
            <span className="art-sparkle sparkle-two">✳</span>
            <span className="art-circle">+</span>
          </div>
        </section>

        <section className="stats-strip" aria-label={t("statsAria")}>
          <div><strong>210K<span>+</span></strong><p>{t("statCourses")}</p></div>
          <i />
          <div><strong>75M<span>+</span></strong><p>{t("statLearners")}</p></div>
          <i />
          <div><strong>80</strong><p>{t("statLanguages")}</p></div>
          <i />
          <div><strong>4.7<span>/5</span></strong><p>{t("statRating")}</p></div>
        </section>

        <section className="courses-section" id="courses">
          <div className="section-heading">
            <div>
              <p className="section-kicker">{t("courseEyebrow")}</p>
              <h2>{t("courseHeading")}</h2>
              <p className="section-subtitle">
                {t("courseDescription")}
              </p>
            </div>
            <a className="view-all-link" href="#courses">{t("viewAll")} <span>→</span></a>
          </div>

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

          {visibleCourses.length > 0 ? (
            <div className="course-grid">
              {visibleCourses.map((course) => (
                <article className="course-card" key={course.id}>
                  <div
                    className={`course-cover ${course.theme}`}
                    style={{ backgroundImage: `linear-gradient(135deg, rgba(20, 17, 44, .12), rgba(20, 17, 44, .25)), url("${course.image}")` }}
                  >
                    <span className="cover-mark">{course.mark}</span>
                    <span className="cover-label">UDemy<span>.</span> LEARNING</span>
                    <IconButton
                      className="favorite-button"
                      aria-label={favorites.includes(course.id) ? t("favoriteRemove") : t("favoriteAdd")}
                      onClick={() => toggleFavorite(course.id)}
                    >
                      {favorites.includes(course.id) ? (
                        <FavoriteRoundedIcon />
                      ) : (
                        <FavoriteBorderRoundedIcon />
                      )}
                    </IconButton>
                    {course.badge && (
                      <span className="course-badge">
                        {t(course.badge === "Bán chạy nhất" ? "bestseller" : "popular")}
                      </span>
                    )}
                  </div>
                  <div className="course-details">
                    <p className="course-category">{t(categoryMessages[course.category])}</p>
                    <h3>{t(course.titleKey)}</h3>
                    <p className="course-instructor">{course.instructor}</p>
                    <div className="course-rating">
                      <strong>{course.rating}</strong>
                      <span className="rating-stars" aria-label={`${course.rating} trên 5 sao`}>
                        <StarRoundedIcon /><StarRoundedIcon /><StarRoundedIcon /><StarRoundedIcon /><StarRoundedIcon />
                      </span>
                      <span className="review-count">({course.reviews})</span>
                    </div>
                    <p className="student-count">{course.students} {t("students")}</p>
                    <div className="course-pricing">
                      <strong>{course.price}</strong>
                      <del>{course.oldPrice}</del>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-results">
              <SearchRoundedIcon />
              <h3>{t("noResults")}</h3>
              <p>{t("noResultsHint")}</p>
              <Button
                className="reset-filters"
                variant="outlined"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("Tất cả");
                }}
              >
                {t("clearFilters")}
              </Button>
            </div>
          )}
        </section>

        <section className="business-banner" id="teach">
          <div className="business-icon">✦</div>
          <div>
            <p className="section-kicker">{t("businessEyebrow")}</p>
            <h2>{t("businessTitle")}</h2>
            <p>{t("businessDescription")}</p>
          </div>
          <Button className="business-cta" variant="contained">{t("businessButton")}</Button>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#">udemy<span>.</span></a>
        <p>{t("footerTagline")}</p>
        <p>© 2026 Udemy, Inc.</p>
      </footer>
    </>
  );
}
