import { readCourseMetaStore } from "../../../lib/course-meta-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await readCourseMetaStore();
  const thumbnails: Record<string, string> = {};

  for (const [courseId, entry] of Object.entries(store)) {
    if (entry?.thumbnailDataUrl) {
      thumbnails[courseId] = entry.thumbnailDataUrl;
    }
  }

  return Response.json(
    { thumbnails },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
