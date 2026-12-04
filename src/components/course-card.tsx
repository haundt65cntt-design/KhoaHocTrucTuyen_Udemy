"use client";

import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import { IconButton } from "@mui/material";
import Link from "next/link";
import { useLanguage } from "../i18n/language-provider";
import { categoryMessages, type Course } from "../lib/course-catalog";

type CourseCardProps = {
  course: Course;
  favorite: boolean;
  onToggleFavorite: (courseId: number) => void;
};

export default function CourseCard({
  course,
  favorite,
  onToggleFavorite,
}: CourseCardProps) {
  const { t } = useLanguage();

  return (
    <article className="course-card">
      <Link
        className="course-card-link"
        href={`/courses/${course.id}`}
        aria-label={`${t(course.titleKey)} - ${t(categoryMessages[course.category])}`}
      >
        <div
          className={`course-cover ${course.theme}`}
          style={{
            backgroundImage: `linear-gradient(135deg, rgba(20, 17, 44, .12), rgba(20, 17, 44, .25)), url("${course.image}")`,
          }}
        >
          <span className="cover-mark">{course.mark}</span>
          <span className="cover-label">
            UDemy<span>.</span> LEARNING
          </span>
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
            <span
              className="rating-stars"
              aria-label={`${course.rating} trên 5 sao`}
            >
              <StarRoundedIcon />
              <StarRoundedIcon />
              <StarRoundedIcon />
              <StarRoundedIcon />
              <StarRoundedIcon />
            </span>
            <span className="review-count">({course.reviews})</span>
          </div>
          <p className="student-count">
            {course.students} {t("students")}
          </p>
          <div className="course-pricing">
            <strong>{course.price}</strong>
            <del>{course.oldPrice}</del>
          </div>
        </div>
      </Link>
      <IconButton
        className="favorite-button"
        aria-label={favorite ? t("favoriteRemove") : t("favoriteAdd")}
        onClick={() => onToggleFavorite(course.id)}
      >
        {favorite ? <FavoriteRoundedIcon /> : <FavoriteBorderRoundedIcon />}
      </IconButton>
    </article>
  );
}
