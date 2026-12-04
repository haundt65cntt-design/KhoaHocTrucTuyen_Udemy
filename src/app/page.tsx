"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import PeopleOutlineRoundedIcon from "@mui/icons-material/PeopleOutlineRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { Button, IconButton } from "@mui/material";
import CourseGrid from "../components/course-grid";
import SiteHeader from "../components/site-header";
import { useLanguage } from "../i18n/language-provider";
import type { MessageKey } from "../i18n/messages";
import {
  categories,
  categoryMessages,
  courses,
} from "../lib/course-catalog";
import {
  AuthUser,
  getCurrentUser,
  logoutAuthRequest,
} from "../lib/auth-api";

type HeroSlide = {
  image: string;
  titleKey: MessageKey;
  descriptionKey: MessageKey;
  ctaKey: MessageKey;
  badgeText: string;
};

type SkillCardItem = {
  title: string;
  learners: string;
  tag: string;
  category: string;
  image: string;
  accent: string;
};

const heroSlides: HeroSlide[] = [
  {
    image:
      "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1400&q=85",
    titleKey: "heroSlide1Title",
    descriptionKey: "heroSlide1Desc",
    ctaKey: "heroSlide1Cta",
    badgeText: "TS + Next.js",
  },
  {
    image:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1400&q=85",
    titleKey: "heroSlide2Title",
    descriptionKey: "heroSlide2Desc",
    ctaKey: "heroSlide2Cta",
    badgeText: "NestJS + Prisma",
  },
];

const skillPages: SkillCardItem[][] = [
  [
    {
      title: "TypeScript Core",
      learners: "18K+",
      tag: "TS 5",
      category: "Lập trình",
      image:
        "https://images.unsplash.com/photo-1516116216624-53e697fedbea?auto=format&fit=crop&w=720&q=85",
      accent: "#3178c6",
    },
    {
      title: "Next.js App Router",
      learners: "24K+",
      tag: "Next 16",
      category: "Lập trình",
      image:
        "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=720&q=85",
      accent: "#6d28d2",
    },
    {
      title: "NestJS & Prisma",
      learners: "14K+",
      tag: "API & DB",
      category: "Lập trình",
      image:
        "https://images.unsplash.com/photo-1504639725590-34d0984388bd?auto=format&fit=crop&w=720&q=85",
      accent: "#e0234e",
    },
  ],
  [
    {
      title: "Material UI (MUI)",
      learners: "11K+",
      tag: "UI System",
      category: "Thiết kế",
      image:
        "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=720&q=85",
      accent: "#007fff",
    },
    {
      title: "PostgreSQL & SQL",
      learners: "15K+",
      tag: "Database",
      category: "Lập trình",
      image:
        "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=720&q=85",
      accent: "#336791",
    },
    {
      title: "Testing & Deploy",
      learners: "9K+",
      tag: "CI / CD",
      category: "Lập trình",
      image:
        "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=720&q=85",
      accent: "#0f766e",
    },
  ],
];

export default function Home() {
  const { locale, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tất cả");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [isHeroHovered, setIsHeroHovered] = useState(false);
  const [skillPageIndex, setSkillPageIndex] = useState(0);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<
    "loading" | "signed-in" | "signed-out" | "error"
  >("loading");
  const [authError, setAuthError] = useState<"session" | "logout" | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const refreshSession = useCallback(async () => {
    setAuthStatus("loading");
    setAuthError(null);
    try {
      const user = await getCurrentUser();
      setCurrentUser(user);
      setAuthStatus(user ? "signed-in" : "signed-out");
    } catch {
      setCurrentUser(null);
      setAuthStatus("error");
      setAuthError("session");
    }
  }, []);

  const handleLogout = async (): Promise<boolean> => {
    setIsLoggingOut(true);
    setAuthError(null);
    try {
      await logoutAuthRequest();
      setCurrentUser(null);
      setAuthStatus("signed-out");
      return true;
    } catch {
      setAuthError("logout");
      return false;
    } finally {
      setIsLoggingOut(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    getCurrentUser()
      .then((user) => {
        if (!isMounted) {
          return;
        }
        setCurrentUser(user);
        setAuthStatus(user ? "signed-in" : "signed-out");
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }
        setCurrentUser(null);
        setAuthStatus("error");
        setAuthError("session");
      });

    return () => {
      isMounted = false;
    };
  }, []);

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
      setHeroSlideIndex((current) => (current + 1) % heroSlides.length);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [heroSlideIndex, isHeroHovered]);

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

  const changeHeroSlide = (offset: number) => {
    setHeroSlideIndex(
      (current) => (current + offset + heroSlides.length) % heroSlides.length,
    );
  };

  const changeSkillPage = (offset: number) => {
    setSkillPageIndex(
      (current) => (current + offset + skillPages.length) % skillPages.length,
    );
  };

  const activeSlide = heroSlides[heroSlideIndex];
  const visibleSkills = skillPages[skillPageIndex];

  return (
    <>
      <SiteHeader
        query={query}
        onQueryChange={setQuery}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        auth={{
          user: currentUser,
          status: authStatus,
          error: authError,
          isLoggingOut,
          onLogout: handleLogout,
          onRetrySession: () => void refreshSession(),
        }}
      />

      {currentUser && (
        <section className="account-welcome" aria-label="Thông tin tài khoản">
          <div className="account-welcome-avatar">
            {currentUser.name.trim().charAt(0).toUpperCase()}
          </div>
          <div>
            <h2>Chào mừng trở lại, {currentUser.name}</h2>
            <a href="#courses">Thêm nghề nghiệp và sở thích</a>
          </div>
        </section>
      )}

      <main>
        <section
          className="udemy-hero"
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
          <div
            className="udemy-hero-media"
            key={heroSlideIndex}
            role="group"
            aria-roledescription="slide"
            aria-label={`${heroSlideIndex + 1} / ${heroSlides.length}`}
            style={{ backgroundImage: `url("${activeSlide.image}")` }}
          >
            <div className="udemy-hero-overlay" />
            <span className="udemy-hero-ribbon" aria-hidden="true">
              {activeSlide.badgeText}
            </span>
          </div>

          <div className="udemy-hero-card">
            <h1>{t(activeSlide.titleKey)}</h1>
            <p>{t(activeSlide.descriptionKey)}</p>
            <Button className="udemy-hero-cta" variant="contained" href="#courses">
              {t(activeSlide.ctaKey)}
            </Button>
          </div>

          <IconButton
            className="udemy-hero-arrow udemy-hero-prev"
            aria-label={t("previousImage")}
            onClick={() => changeHeroSlide(-1)}
          >
            <ChevronLeftRoundedIcon />
          </IconButton>
          <IconButton
            className="udemy-hero-arrow udemy-hero-next"
            aria-label={t("nextImage")}
            onClick={() => changeHeroSlide(1)}
          >
            <ChevronRightRoundedIcon />
          </IconButton>

          <div className="udemy-hero-dots">
            {heroSlides.map((_, index) => (
              <button
                key={index}
                type="button"
                className={`udemy-hero-dot${heroSlideIndex === index ? " is-active" : ""}`}
                aria-label={`${t("selectImage")} ${index + 1}`}
                aria-pressed={heroSlideIndex === index}
                onClick={() => setHeroSlideIndex(index)}
              />
            ))}
          </div>
        </section>

        <section className="skills-showcase" aria-label={t("skillsHeadingLead")}>
          <div className="skills-intro">
            <h2>
              {t("skillsHeadingLead")} <em>{t("skillsHeadingAccent")}</em>{" "}
              {t("skillsHeadingMid")} <em>{t("skillsHeadingEnd")}</em>
            </h2>
            <p>{t("skillsDescription")}</p>
          </div>

          <div className="skills-carousel-wrap">
            <div className="skills-cards-grid">
              {visibleSkills.map((skill) => (
                <a
                  key={skill.title}
                  href="#courses"
                  className="skill-card"
                  onClick={() => setSelectedCategory(skill.category)}
                >
                  <div
                    className="skill-card-bg"
                    style={{
                      backgroundImage: `linear-gradient(155deg, ${skill.accent}cc, rgba(22, 23, 38, 0.45)), url("${skill.image}")`,
                    }}
                  >
                    <span className="skill-card-tag">{skill.tag}</span>
                  </div>
                  <div className="skill-card-panel">
                    <span className="skill-learners">
                      <PeopleOutlineRoundedIcon />
                      {skill.learners}
                    </span>
                    <div className="skill-card-title-row">
                      <h3>{skill.title}</h3>
                      <ArrowForwardRoundedIcon />
                    </div>
                  </div>
                </a>
              ))}
            </div>

            <div className="skills-controls">
              <IconButton
                className="skills-nav-btn"
                aria-label={t("skillPrev")}
                onClick={() => changeSkillPage(-1)}
              >
                <ChevronLeftRoundedIcon fontSize="small" />
              </IconButton>
              <div className="skills-dots">
                {skillPages.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`skills-dot${skillPageIndex === index ? " is-active" : ""}`}
                    aria-label={`${t("selectImage")} ${index + 1}`}
                    aria-pressed={skillPageIndex === index}
                    onClick={() => setSkillPageIndex(index)}
                  />
                ))}
              </div>
              <IconButton
                className="skills-nav-btn"
                aria-label={t("skillNext")}
                onClick={() => changeSkillPage(1)}
              >
                <ChevronRightRoundedIcon fontSize="small" />
              </IconButton>
            </div>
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
            <Link className="view-all-link" href="/courses">
              {t("viewAll")} <span>→</span>
            </Link>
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
            <CourseGrid
              courses={visibleCourses}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
            />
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
