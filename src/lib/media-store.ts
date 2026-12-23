const DB_NAME = "course-media";
const STORE_NAME = "files";
const DB_VERSION = 1;

function openMediaDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveMedia(key: string, blob: Blob): Promise<void> {
  const database = await openMediaDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(blob, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Không thể lưu video."));
    });
  } finally {
    database.close();
  }
}

export async function getMediaBlob(key: string): Promise<Blob | null> {
  const database = await openMediaDatabase();

  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => {
        const result = request.result;
        if (result instanceof Blob) {
          resolve(result);
          return;
        }

        if (
          result &&
          typeof result === "object" &&
          typeof (result as Blob).size === "number" &&
          typeof (result as Blob).slice === "function"
        ) {
          resolve(result as Blob);
          return;
        }

        resolve(null);
      };
      request.onerror = () => reject(request.error);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Không thể tải video."));
    });
  } finally {
    database.close();
  }
}

export async function deleteMedia(key: string): Promise<void> {
  const database = await openMediaDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Không thể xóa tệp đã lưu."));
    });
  } finally {
    database.close();
  }
}
