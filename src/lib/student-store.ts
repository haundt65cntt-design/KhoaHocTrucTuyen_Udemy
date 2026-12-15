import { ACCOUNT_CHANGE_EVENT, getCachedAuthUserId } from "./auth-api";

export type StudentOrderStatus = "pending" | "approved" | "rejected";
export type StudentPaymentMethod =
  | "STRIPE"
  | "VNPAY"
  | "MOMO"
  | "ZALOPAY"
  | "BANK";

export type StudentOrder = {
  id: string;
  courseIds: number[];
  subtotal: number;
  discount: number;
  total: number;
  couponCode: string | null;
  createdAt: string;
  status?: StudentOrderStatus;
  buyerName?: string;
  buyerEmail?: string;
  paymentMethod?: StudentPaymentMethod;
  paymentRef?: string;
  billingCountry?: string;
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
let cachedStorageKey: string | undefined;
let cachedReadError: string | null = null;
let cachedSnapshot = serverSnapshot;

const STORAGE_KEY_PREFIX = "udemy-student-demo-v2";
const STORE_CHANGE_EVENT = "udemy-student-demo-change";

function getStorageKey() {
  return `${STORAGE_KEY_PREFIX}:${getCachedAuthUserId() ?? "anonymous"}`;
}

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
    typeof value.createdAt === "string" &&
    (value.status === undefined ||
      value.status === "pending" ||
      value.status === "approved" ||
      value.status === "rejected") &&
    (value.buyerName === undefined || typeof value.buyerName === "string") &&
    (value.buyerEmail === undefined || typeof value.buyerEmail === "string") &&
    (value.paymentMethod === undefined ||
      value.paymentMethod === "STRIPE" ||
      value.paymentMethod === "VNPAY" ||
      value.paymentMethod === "MOMO" ||
      value.paymentMethod === "ZALOPAY" ||
      value.paymentMethod === "BANK") &&
    (value.paymentRef === undefined || typeof value.paymentRef === "string") &&
    (value.billingCountry === undefined || typeof value.billingCountry === "string")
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
  const raw = window.localStorage.getItem(getStorageKey());
  if (raw === null) {
    return emptyStore();
  }

  return parseStudentStore(raw);
}

export function readAllStudentStores(): StudentStore[] {
  if (typeof window === "undefined") {
    return [];
  }

  const stores: StudentStore[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key || !key.startsWith(`${STORAGE_KEY_PREFIX}:`)) {
      continue;
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      continue;
    }
    try {
      stores.push(parseStudentStore(raw));
    } catch {
      // Ignore malformed store entries from unrelated sessions
    }
  }
  return stores;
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
  const storageKey = getStorageKey();
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(storageKey);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể đọc dữ liệu học tập trong trình duyệt.";
    const errorKey = `${storageKey}:${message}`;
    if (cachedReadError === errorKey) {
      return cachedSnapshot;
    }
    cachedRaw = undefined;
    cachedStorageKey = storageKey;
    cachedReadError = errorKey;
    cachedSnapshot = { store: null, error: message };
    return cachedSnapshot;
  }

  if (
    cachedReadError === null &&
    storageKey === cachedStorageKey &&
    raw === cachedRaw
  ) {
    return cachedSnapshot;
  }

  cachedReadError = null;
  cachedStorageKey = storageKey;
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
  window.addEventListener(ACCOUNT_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORE_CHANGE_EVENT, onStoreChange);
    window.removeEventListener(ACCOUNT_CHANGE_EVENT, onStoreChange);
  };
}

export function saveStudentStore(store: StudentStore): void {
  window.localStorage.setItem(getStorageKey(), JSON.stringify(store));
  window.dispatchEvent(new Event(STORE_CHANGE_EVENT));
}

export function getOrderApprovalStatus(order: StudentOrder): StudentOrderStatus {
  return order.status ?? "approved";
}

export function getCoursePurchaseStatus(
  store: StudentStore | null | undefined,
  courseId: number,
): StudentOrderStatus | "none" {
  if (!store) return "none";
  const matches = store.purchases.filter((item) => item.courseId === courseId);
  if (matches.length === 0) return "none";

  let latestStatus: StudentOrderStatus = "rejected";
  for (const purchase of matches) {
    const order = store.orders.find((o) => o.id === purchase.orderId);
    const status = order ? getOrderApprovalStatus(order) : "approved";
    if (status === "approved") return "approved";
    if (status === "pending") latestStatus = "pending";
  }
  return latestStatus;
}

export function addCourseToCart(
  courseId: number,
): "added" | "already-in-cart" | "already-owned" {
  const store = readStudentStore();
  const status = getCoursePurchaseStatus(store, courseId);

  if (status === "approved" || status === "pending") {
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
  courseIds?: number[];
  buyerName?: string;
  buyerEmail?: string;
  paymentMethod?: StudentPaymentMethod;
  paymentRef?: string;
  billingCountry?: string;
  status?: StudentOrderStatus;
}): StudentStore {
  const store = readStudentStore();
  const selectedCourseIds = input.courseIds
    ? input.courseIds
    : store.cartCourseIds;
  if (selectedCourseIds.length === 0) {
    throw new Error("Giỏ hàng đang trống.");
  }

  const orderId = `demo-${Date.now()}`;
  const createdAt = new Date().toISOString();
  const purchasedCourseIds = selectedCourseIds.filter((courseId) => {
    const currentStatus = getCoursePurchaseStatus(store, courseId);
    return currentStatus === "none" || currentStatus === "rejected";
  });
  if (purchasedCourseIds.length === 0) {
    throw new Error("Các khóa học này đã được đặt hoặc đã sở hữu.");
  }

  const order: StudentOrder = {
    id: orderId,
    courseIds: purchasedCourseIds,
    subtotal: input.subtotal,
    discount: input.discount,
    total: input.total,
    couponCode: input.couponCode,
    createdAt,
    status: input.status ?? "pending",
    buyerName: input.buyerName,
    buyerEmail: input.buyerEmail,
    paymentMethod: input.paymentMethod ?? "STRIPE",
    paymentRef: input.paymentRef,
    billingCountry: input.billingCountry ?? "Việt Nam",
  };

  const nextPurchases = [
    ...store.purchases.filter(
      (purchase) => !purchasedCourseIds.includes(purchase.courseId),
    ),
    ...purchasedCourseIds.map((courseId) => ({
      courseId,
      purchasedAt: createdAt,
      orderId,
    })),
  ];

  const nextStore: StudentStore = {
    ...store,
    cartCourseIds: store.cartCourseIds.filter(
      (courseId) => !selectedCourseIds.includes(courseId),
    ),
    orders: [...store.orders, order],
    purchases: nextPurchases,
  };
  saveStudentStore(nextStore);
  return nextStore;
}

export function setStudentOrderStatus(
  orderId: string,
  status: StudentOrderStatus,
  paymentRef?: string,
): StudentStore | null {
  if (typeof window === "undefined") {
    return null;
  }
  const store = readStudentStore();
  const exists = store.orders.some((order) => order.id === orderId);
  if (!exists) {
    return null;
  }
  const nextStore: StudentStore = {
    ...store,
    orders: store.orders.map((order) =>
      order.id === orderId
        ? {
            ...order,
            status,
            ...(paymentRef ? { paymentRef } : {}),
          }
        : order,
    ),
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
