"use client";
import { createContext, useContext } from "react";
import type { SessionContext } from "@/lib/supabase/session-context";
import { contextIsCurrent } from "./session-fence";
import { notifyDataChanged } from "./data-invalidation";

export const ConcealSignedInContent = createContext<() => void>(() => {});
export const PrefetchSignedInDestinations = createContext(false);
export const SignedInOwner = createContext<{
  ownerId: string;
  context: SessionContext;
} | null>(null);

// A completed write may outlive its editor, but never notify a later sign-in.
export function useNotifyDataChanged() {
  const owner = useContext(SignedInOwner);
  return () => {
    if (!owner || contextIsCurrent(owner.context)) notifyDataChanged();
  };
}
