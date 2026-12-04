"use client";

import { useSyncExternalStore } from "react";
import {
  getStudentStoreSnapshot,
  subscribeToStudentStore,
  type StudentStoreSnapshot,
} from "./student-store";

const SERVER_SNAPSHOT: StudentStoreSnapshot = {
  store: null,
  error: null,
};

export function useStudentStore() {
  return useSyncExternalStore(
    subscribeToStudentStore,
    getStudentStoreSnapshot,
    () => SERVER_SNAPSHOT,
  );
}
