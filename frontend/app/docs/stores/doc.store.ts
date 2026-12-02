import { create } from "zustand";
import { DOC_NAV_GROUPS, DOC_VERSIONS } from "../api/docs.data";

interface PublicDocState {
  selectedVersionSlug: string;
  activeGroupSlug: string;
  activeDocSlug: string;
  expandedGroups: Record<string, boolean>;
  mobileNavOpen: boolean;
  activeHeadingId: string;
  setVersion: (slug: string) => void;
  selectGroup: (groupSlug: string) => void;
  selectDoc: (groupSlug: string, docSlug: string) => void;
  syncRouteSelection: (
    groupSlug: string,
    docSlug?: string,
    versionSlug?: string
  ) => void;
  toggleGroup: (groupSlug: string) => void;
  setMobileNavOpen: (open: boolean) => void;
  setActiveHeadingId: (id: string) => void;
}

const initialExpanded = Object.fromEntries(
  DOC_NAV_GROUPS.map((group) => [group.slug, Boolean(group.defaultExpanded)])
);

const usePublicDocStore = create<PublicDocState>((set) => ({
  selectedVersionSlug: DOC_VERSIONS[0].slug,
  activeGroupSlug: "routing",
  activeDocSlug: "introduction",
  expandedGroups: initialExpanded,
  mobileNavOpen: false,
  activeHeadingId: "introduction",
  setVersion: (slug) => set({ selectedVersionSlug: slug }),
  selectGroup: (groupSlug) =>
    set((state) => ({
      activeGroupSlug: groupSlug,
      activeDocSlug: "",
      activeHeadingId: "introduction",
      mobileNavOpen: false,
      expandedGroups: {
        ...state.expandedGroups,
        [groupSlug]: true,
      },
    })),
  selectDoc: (groupSlug, docSlug) =>
    set((state) => ({
      activeGroupSlug: groupSlug,
      activeDocSlug: docSlug,
      activeHeadingId: "introduction",
      mobileNavOpen: false,
      expandedGroups: {
        ...state.expandedGroups,
        [groupSlug]: true,
      },
    })),
  syncRouteSelection: (groupSlug, docSlug = "", versionSlug) =>
    set((state) => ({
      ...(versionSlug ? { selectedVersionSlug: versionSlug } : {}),
      activeGroupSlug: groupSlug,
      activeDocSlug: docSlug,
      expandedGroups: {
        ...state.expandedGroups,
        [groupSlug]: true,
      },
    })),
  toggleGroup: (groupSlug) =>
    set((state) => ({
      expandedGroups: {
        ...state.expandedGroups,
        [groupSlug]: !(state.expandedGroups[groupSlug] ?? false),
      },
    })),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setActiveHeadingId: (id) => set({ activeHeadingId: id }),
}));

export default usePublicDocStore;
