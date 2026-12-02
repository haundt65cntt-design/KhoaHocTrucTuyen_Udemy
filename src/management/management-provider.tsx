"use client";

import {
  createContext,
  ReactNode,
  SetStateAction,
  Dispatch,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  initialManagementData,
  ManagementData,
} from "./management-data";

type ManagementContextValue = {
  data: ManagementData;
  setData: Dispatch<SetStateAction<ManagementData>>;
};

const ManagementContext = createContext<ManagementContextValue | null>(null);

export function ManagementProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(initialManagementData);

  const value = useMemo(
    () => ({ data, setData }),
    [data],
  );

  return (
    <ManagementContext.Provider value={value}>
      {children}
    </ManagementContext.Provider>
  );
}

export function useManagementData() {
  const context = useContext(ManagementContext);
  if (!context) {
    throw new Error("useManagementData must be used within ManagementProvider");
  }
  return context;
}
