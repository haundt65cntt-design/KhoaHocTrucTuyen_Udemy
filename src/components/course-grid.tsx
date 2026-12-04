"use client";

import CourseCard from "./course-card";
import type { Course } from "../lib/course-catalog";

type CourseGridProps = {
  courses: Course[];
  favorites: number[];
  onToggleFavorite: (courseId: number) => void;
};

export default function CourseGrid({
  courses,
  favorites,
  onToggleFavorite,
}: CourseGridProps) {
  return (
    <div className="course-grid">
      {courses.map((course) => (
        <CourseCard
          key={course.id}
          course={course}
          favorite={favorites.includes(course.id)}
          onToggleFavorite={onToggleFavorite}
        />
      ))}
    </div>
  );
}
