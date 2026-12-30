"use client";

import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import { IconButton } from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "../i18n/language-provider";
import { categoryMessages, type Course } from "../lib/course-catalog";
import {
  addCourseToCart,
  getCoursePurchaseStatus,
} from "../lib/student-store";
import { useStudentStore } from "../lib/use-student-store";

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
  const router = useRouter();
  const { store } = useStudentStore();
  const isPurchased = getCoursePurchaseStatus(store, course.id) === "approved";
  const isInCart = Boolean(store?.cartCourseIds.includes(course.id));
  const title = course.customTitle ?? t(course.titleKey);
  const categoryLabel =
    course.customCategory ??
    (categoryMessages[course.category]
      ? t(categoryMessages[course.category])
      : course.category);
  const badgeLabel =
    course.badge === "Bán chạy nhất"
      ? t("bestseller")
      : course.badge === "Được yêu thích"
        ? t("popular")
        : course.badge;

  return (
    <article className="course-card">
      <Link
        className="course-card-link"
        href={`/courses/${course.id}`}
        aria-label={`${title} - ${categoryLabel}`}
      >
        <div
          className={`course-cover ${course.theme}`}
          style={{
            backgroundImage: `linear-gradient(135deg, rgba(20, 17, 44, .12), rgba(20, 17, 44, .25)), url("${course.image}")`,
          }}
        >
          {!course.hasCustomThumbnail && (
            <span className="cover-mark">{course.mark}</span>
          )}
          <span className="cover-label">
            UDemy<span>.</span> LEARNING
          </span>
          {badgeLabel && <span className="course-badge">{badgeLabel}</span>}
        </div>
        <div className="course-details">
          <p className="course-category">{categoryLabel}</p>
          <h3>{title}</h3>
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
        </div>
      </Link>
      <div className="course-card-footer">
        <div className="course-pricing-stack">
          <strong>{course.price}</strong>
          {course.oldPrice && <del>{course.oldPrice}</del>}
        </div>
        {isPurchased ? (
          <button
            type="button"
            className="course-add-cart-btn is-owned"
            onClick={() => router.push(`/learn/${course.id}`)}
          >
            Vào học
          </button>
        ) : isInCart ? (
          <button
            type="button"
            className="course-add-cart-btn is-in-cart"
            onClick={() => router.push("/cart")}
          >
            Vào giỏ hàng
          </button>
        ) : (
          <button
            type="button"
            className="course-add-cart-btn"
            onClick={() => {
              try {
                addCourseToCart(course.id);
              } catch {
                // Bỏ qua nếu store chưa sẵn sàng
              }
            }}
          >
            Thêm vào giỏ
          </button>
        )}
      </div>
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
