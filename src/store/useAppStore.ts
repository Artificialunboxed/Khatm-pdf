import { create } from "zustand";
import type { Document, Stamp } from "@/db/queries";
type State = {
  ai: boolean;
  toggle: () => void;
  pro: boolean;
  team: boolean;
  workspace?: string;
  docs: Document[];
  assets: Stamp[];
};
export const useAppStore = create<State>((set) => ({
  ai: false,
  toggle: () => set((v) => ({ ai: v.pro && !v.ai })),
  pro: false,
  team: false,
  docs: [],
  assets: [],
}));
