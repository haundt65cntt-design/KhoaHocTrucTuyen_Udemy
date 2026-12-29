import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

const STORE_FILE_PATH = path.join(
  os.tmpdir(),
  "udemy-user-avatar-cache.json",
);

type AvatarStore = Record<string, string>;

let writeQueue: Promise<void> = Promise.resolve();

async function readAvatarStore(): Promise<AvatarStore> {
  try {
    const raw = await readFile(STORE_FILE_PATH, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as AvatarStore;
  } catch {
    return {};
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const userId = String(id || "").trim();
  if (!userId) {
    return Response.json({ avatarDataUrl: "" }, { status: 400 });
  }
  const store = await readAvatarStore();
  return Response.json(
    { avatarDataUrl: store[userId] ?? "" },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const userId = String(id || "").trim();
  if (!userId) {
    return Response.json({ message: "Missing user id" }, { status: 400 });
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
  const clear = record.clear === true;
  const avatarDataUrl =
    typeof record.avatarDataUrl === "string" ? record.avatarDataUrl.trim() : "";

  let savedValue = "";
  const task = writeQueue.then(async () => {
    const store = await readAvatarStore();
    if (clear || !avatarDataUrl) {
      delete store[userId];
      savedValue = "";
    } else if (
      (avatarDataUrl.startsWith("data:image/") ||
        /^https?:\/\/.+/i.test(avatarDataUrl)) &&
      avatarDataUrl.length <= 1_500_000
    ) {
      store[userId] = avatarDataUrl;
      savedValue = avatarDataUrl;
    }
    await mkdir(path.dirname(STORE_FILE_PATH), { recursive: true });
    await writeFile(STORE_FILE_PATH, JSON.stringify(store), "utf8");
  });

  writeQueue = task.catch(() => {});
  await task;

  return Response.json(
    { avatarDataUrl: savedValue },
    { headers: { "Cache-Control": "no-store" } },
  );
}
