export type StudentOrder = {
  id: string;
  courseIds: number[];
  subtotal: number;
  discount: number;
  total: number;
  couponCode: string | null;
  createdAt: string;
};

export type PurchasedCourse = {
  courseId: number;
  purchasedAt: string;
  orderId: string;
};

export type CourseProgress = {
  courseId: number;
  completedLessonIds: string[];
  activeLessonId: string | null;
  completedAt?: string;
};

export type CourseReview = {
  id: string;
  courseId: number;
  rating: number;
  comment: string;
  author: string;
  createdAt: string;
};

export type StudentStore = {
  cartCourseIds: number[];
  orders: StudentOrder[];
  purchases: PurchasedCourse[];
  progress: CourseProgress[];
  reviews: CourseReview[];
};

export type StudentStoreSnapshot = {
  store: StudentStore | null;
  error: string | null;
};

const serverSnapshot: StudentStoreSnapshot = { store: null, error: null };
let cachedRaw: string | null | undefined;
let cachedReadError: string | null = null;
let cachedSnapshot = serverSnapshot;

const STORAGE_KEY = "udemy-student-demo-v1";
const STORE_CHANGE_EVENT = "udemy-student-demo-change";

function emptyStore(): StudentStore {
  return {
    cartCourseIds: [],
    orders: [],
    purchases: [],
    progress: [],
    reviews: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCourseId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(isCourseId);
}

function isOrder(value: unknown): value is StudentOrder {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isNumberArray(value.courseIds) &&
    typeof value.subtotal === "number" &&
    Number.isFinite(value.subtotal) &&
    typeof value.discount === "number" &&
    Number.isFinite(value.discount) &&
    typeof value.total === "number" &&
    Number.isFinite(value.total) &&
    (value.couponCode === null || typeof value.couponCode === "string") &&
    typeof value.createdAt === "string"
  );
}

function isPurchase(value: unknown): value is PurchasedCourse {
  return (
    isRecord(value) &&
    isCourseId(value.courseId) &&
    typeof value.purchasedAt === "string" &&
    typeof value.orderId === "string"
  );
}

function isProgress(value: unknown): value is CourseProgress {
  return (
    isRecord(value) &&
    isCourseId(value.courseId) &&
    isStringArray(value.completedLessonIds) &&
    (value.activeLessonId === null || typeof value.activeLessonId === "string") &&
    (value.completedAt === undefined ||
      (typeof value.completedAt === "string" &&
        !Number.isNaN(Date.parse(value.completedAt))))
  );
}

function isReview(value: unknown): value is CourseReview {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isCourseId(value.courseId) &&
    typeof value.rating === "number" &&
    Number.isInteger(value.rating) &&
    value.rating >= 1 &&
    value.rating <= 5 &&
    typeof value.comment === "string" &&
    typeof value.author === "string" &&
    typeof value.createdAt === "string"
  );
}

function isStudentStore(value: unknown): value is StudentStore {
  return (
    isRecord(value) &&
    isNumberArray(value.cartCourseIds) &&
    Array.isArray(value.orders) &&
    value.orders.every(isOrder) &&
    Array.isArray(value.purchases) &&
    value.purchases.every(isPurchase) &&
    Array.isArray(value.progress) &&
    value.progress.every(isProgress) &&
    Array.isArray(value.reviews) &&
    value.reviews.every(isReview)
  );
}

export function readStudentStore(): StudentStore {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return emptyStore();
  }

  return parseStudentStore(raw);
}

function parseStudentStore(raw: string): StudentStore {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Dữ liệu học tập trong trình duyệt không hợp lệ.");
  }

  if (!isStudentStore(parsed)) {
    throw new Error("Dữ liệu học tập trong trình duyệt không đúng định dạng.");
  }

  return parsed;
}

export function getStudentStoreSnapshot(): StudentStoreSnapshot {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể đọc dữ liệu học tập trong trình duyệt.";
    if (cachedReadError === message) {
      return cachedSnapshot;
    }
    cachedRaw = undefined;
    cachedReadError = message;
    cachedSnapshot = { store: null, error: message };
    return cachedSnapshot;
  }

  if (cachedReadError === null && raw === cachedRaw) {
    return cachedSnapshot;
  }

  cachedReadError = null;
  cachedRaw = raw;
  try {
    cachedSnapshot = {
      store: raw === null ? emptyStore() : parseStudentStore(raw),
      error: null,
    };
  } catch (error) {
    cachedSnapshot = {
      store: null,
      error:
        error instanceof Error
          ? error.message
          : "Không thể đọc dữ liệu học tập trong trình duyệt.",
    };
  }

  return cachedSnapshot;
}

export function subscribeToStudentStore(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORE_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORE_CHANGE_EVENT, onStoreChange);
  };
}

export function saveStudentStore(store: StudentStore): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  window.dispatchEvent(new Event(STORE_CHANGE_EVENT));
}

export function addCourseToCart(
  courseId: number,
): "added" | "already-in-cart" | "already-owned" {
  const store = readStudentStore();

  if (store.purchases.some((purchase) => purchase.courseId === courseId)) {
    return "already-owned";
  }
  if (store.cartCourseIds.includes(courseId)) {
    return "already-in-cart";
  }

  saveStudentStore({
    ...store,
    cartCourseIds: [...store.cartCourseIds, courseId],
  });
  return "added";
}

export function removeCourseFromCart(courseId: number): StudentStore {
  const store = readStudentStore();
  const nextStore = {
    ...store,
    cartCourseIds: store.cartCourseIds.filter((id) => id !== courseId),
  };
  saveStudentStore(nextStore);
  return nextStore;
}

export function placeDemoOrder(input: {
  subtotal: number;
  discount: number;
  total: number;
  couponCode: string | null;
}): StudentStore {
  const store = readStudentStore();
  if (store.cartCourseIds.length === 0) {
    throw new Error("Giỏ hàng đang trống.");
  }

  const orderId = `demo-${Date.now()}`;
  const createdAt = new Date().toISOString();
  const purchasedCourseIds = store.cartCourseIds.filter(
    (courseId) =>
      !store.purchases.some((purchase) => purchase.courseId === courseId),
  );
  const order: StudentOrder = {
    id: orderId,
    courseIds: purchasedCourseIds,
    ...input,
    createdAt,
  };

  const nextStore: StudentStore = {
    ...store,
    cartCourseIds: [],
    orders: [...store.orders, order],
    purchases: [
      ...store.purchases,
      ...purchasedCourseIds.map((courseId) => ({
        courseId,
        purchasedAt: createdAt,
        orderId,
      })),
    ],
  };
  saveStudentStore(nextStore);
  return nextStore;
}

export function saveCourseProgress(progress: CourseProgress): StudentStore {
  const store = readStudentStore();
  const existingIndex = store.progress.findIndex(
    (item) => item.courseId === progress.courseId,
  );
  const nextProgress = [...store.progress];

  if (existingIndex === -1) {
    nextProgress.push(progress);
  } else {
    const existingProgress = nextProgress[existingIndex];
    nextProgress[existingIndex] =
      progress.completedAt === undefined && existingProgress.completedAt
        ? { ...progress, completedAt: existingProgress.completedAt }
        : progress;
  }

  const nextStore = { ...store, progress: nextProgress };
  saveStudentStore(nextStore);
  return nextStore;
}

export function saveCourseReview(review: CourseReview): StudentStore {
  const store = readStudentStore();
  const nextStore = {
    ...store,
    reviews: [
      ...store.reviews.filter((item) => item.courseId !== review.courseId),
      review,
    ],
  };
  saveStudentStore(nextStore);
  return nextStore;
}
