"use client";

import { useSyncExternalStore } from "react";
import {
  getAdminStoreSnapshot,
  subscribeToAdminStore,
  type AdminStoreSnapshot,
} from "./admin-store";

const SERVER_SNAPSHOT: AdminStoreSnapshot = {
  store: null,
  error: null,
};

export function useAdminStore() {
  return useSyncExternalStore(
    subscribeToAdminStore,
    getAdminStoreSnapshot,
    () => SERVER_SNAPSHOT,
  );
}
