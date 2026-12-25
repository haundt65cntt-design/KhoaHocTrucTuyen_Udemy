import type { NextRequest } from "next/server";
import {
  getCourseMetaEntry,
  mergeCourseMetaEntry,
  type ServerCourseExtraDetails,
  type ServerCourseSnapshot,
} from "../../../../lib/course-meta-store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const courseId = String(id || "").trim();
  if (!courseId) {
    return Response.json({}, { status: 400 });
  }

  const entry = await getCourseMetaEntry(courseId);
  return Response.json(entry ?? {}, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const courseId = String(id || "").trim();
  if (!courseId) {
    return Response.json({ message: "Missing course id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ message: "Invalid payload" }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const saved = await mergeCourseMetaEntry(courseId, {
    sections: Array.isArray(record.sections) ? record.sections : undefined,
    lessonsBySection:
      record.lessonsBySection &&
      typeof record.lessonsBySection === "object" &&
      !Array.isArray(record.lessonsBySection)
        ? (record.lessonsBySection as Record<string, unknown[]>)
        : undefined,
    extraDetails:
      record.extraDetails && typeof record.extraDetails === "object"
        ? (record.extraDetails as ServerCourseExtraDetails)
        : undefined,
    thumbnailDataUrl:
      typeof record.thumbnailDataUrl === "string"
        ? record.thumbnailDataUrl
        : undefined,
    clearThumbnail: record.clearThumbnail === true,
    isDeleted:
      typeof record.isDeleted === "boolean" ? record.isDeleted : undefined,
    deletedAt:
      typeof record.deletedAt === "string" ? record.deletedAt : undefined,
    courseSnapshot:
      record.courseSnapshot &&
      typeof record.courseSnapshot === "object" &&
      !Array.isArray(record.courseSnapshot)
        ? (record.courseSnapshot as ServerCourseSnapshot)
        : undefined,
  });

  return Response.json(saved, {
    headers: { "Cache-Control": "no-store" },
  });
}
