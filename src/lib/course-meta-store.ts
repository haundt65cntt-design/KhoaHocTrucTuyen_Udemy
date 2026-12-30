import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export type ServerCourseExtraDetails = {
  learningOutcomes?: string[];
  requirements?: string[];
  targetAudiences?: string[];
};

export type ServerCourseSnapshot = {
  id: number;
  ownerId?: number;
  ownerEmail?: string;
  title: string;
  category?: string;
  customCategory?: string;
  instructor?: string;
  priceAmount?: number;
  oldPriceAmount?: number;
  description?: string;
  badge?: string;
  level?: string;
};

export type ServerCourseMetaEntry = {
  sections?: unknown[];
  lessonsBySection?: Record<string, unknown[]>;
  extraDetails?: ServerCourseExtraDetails;
  thumbnailDataUrl?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  courseSnapshot?: ServerCourseSnapshot;
  updatedAt?: string;
};

type StoreMap = Record<string, ServerCourseMetaEntry>;

const STORE_FILE_PATH = path.join(
  os.tmpdir(),
  "udemy-course-meta-cache.json",
);

let writeQueue: Promise<void> = Promise.resolve();

export async function readCourseMetaStore(): Promise<StoreMap> {
  try {
    const raw = await readFile(STORE_FILE_PATH, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as StoreMap;
  } catch {
    return {};
  }
}

export async function getCourseMetaEntry(
  courseId: string,
): Promise<ServerCourseMetaEntry | null> {
  const store = await readCourseMetaStore();
  return store[courseId] ?? null;
}

export async function mergeCourseMetaEntry(
  courseId: string,
  patch: Partial<ServerCourseMetaEntry> & { clearThumbnail?: boolean },
): Promise<ServerCourseMetaEntry> {
  let result: ServerCourseMetaEntry = {};

  const nextTask = writeQueue.then(async () => {
    const store = await readCourseMetaStore();
    const prev = store[courseId] ?? {};
    const next: ServerCourseMetaEntry = {
      ...prev,
      updatedAt: new Date().toISOString(),
    };

    if (Array.isArray(patch.sections) && patch.sections.length > 0) {
      next.sections = patch.sections;
    }
    if (
      patch.lessonsBySection &&
      typeof patch.lessonsBySection === "object" &&
      !Array.isArray(patch.lessonsBySection)
    ) {
      next.lessonsBySection = patch.lessonsBySection;
    }
    if (patch.extraDetails && typeof patch.extraDetails === "object") {
      next.extraDetails = {
        learningOutcomes: Array.isArray(patch.extraDetails.learningOutcomes)
          ? patch.extraDetails.learningOutcomes
          : prev.extraDetails?.learningOutcomes,
        requirements: Array.isArray(patch.extraDetails.requirements)
          ? patch.extraDetails.requirements
          : prev.extraDetails?.requirements,
        targetAudiences: Array.isArray(patch.extraDetails.targetAudiences)
          ? patch.extraDetails.targetAudiences
          : prev.extraDetails?.targetAudiences,
      };
    }
    if (patch.clearThumbnail) {
      delete next.thumbnailDataUrl;
    } else if (
      typeof patch.thumbnailDataUrl === "string" &&
      patch.thumbnailDataUrl.startsWith("data:image/") &&
      patch.thumbnailDataUrl.length < 2_000_000
    ) {
      next.thumbnailDataUrl = patch.thumbnailDataUrl;
    }
    if (typeof patch.isDeleted === "boolean") {
      next.isDeleted = patch.isDeleted;
      if (patch.isDeleted) {
        next.deletedAt = patch.deletedAt || prev.deletedAt || new Date().toISOString();
      } else {
        delete next.deletedAt;
      }
    }
    if (
      patch.courseSnapshot &&
      typeof patch.courseSnapshot === "object" &&
      !Array.isArray(patch.courseSnapshot)
    ) {
      next.courseSnapshot = {
        ...prev.courseSnapshot,
        ...patch.courseSnapshot,
      };
    }

    store[courseId] = next;
    await mkdir(path.dirname(STORE_FILE_PATH), { recursive: true });
    await writeFile(STORE_FILE_PATH, JSON.stringify(store), "utf8");
    result = next;
  });

  writeQueue = nextTask.catch(() => {});
  await nextTask;
  return result;
}
