import {
  readCourseMetaStore,
  type ServerCourseSnapshot,
} from "../../../lib/course-meta-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await readCourseMetaStore();
  const thumbnails: Record<string, string> = {};
  const deletedIds: string[] = [];
  const deletedCourses: Record<
    string,
    {
      snapshot: ServerCourseSnapshot;
      thumbnailDataUrl?: string;
      deletedAt?: string;
    }
  > = {};

  for (const [courseId, entry] of Object.entries(store)) {
    if (entry?.thumbnailDataUrl) {
      thumbnails[courseId] = entry.thumbnailDataUrl;
    }
    if (entry?.isDeleted) {
      deletedIds.push(courseId);
      if (entry.courseSnapshot) {
        deletedCourses[courseId] = {
          snapshot: entry.courseSnapshot,
          thumbnailDataUrl: entry.thumbnailDataUrl,
          deletedAt: entry.deletedAt,
        };
      }
    }
  }

  return Response.json(
    { thumbnails, deletedIds, deletedCourses },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
