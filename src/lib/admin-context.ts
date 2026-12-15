"use client";

import { createContext, useContext } from "react";

export type AdminShellContextValue = {
  backendMessage: string | null;
  adminEmail: string;
};

export const AdminShellContext = createContext<AdminShellContextValue>({
  backendMessage: null,
  adminEmail: "admin@udemy-demo.vn",
});

export function useAdminShellContext() {
  return useContext(AdminShellContext);
}
