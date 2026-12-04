"use client";

import { useSyncExternalStore } from "react";
import {
  getProfileSnapshot,
  subscribeToProfile,
  type ProfileSnapshot,
} from "./profile-store";

const SERVER_SNAPSHOT: ProfileSnapshot = {
  profile: null,
  error: null,
  ready: false,
};

export function useProfileStore() {
  return useSyncExternalStore(
    subscribeToProfile,
    getProfileSnapshot,
    () => SERVER_SNAPSHOT,
  );
}
