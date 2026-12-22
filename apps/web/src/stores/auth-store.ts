'use client';

import { create } from 'zustand';

export interface ActiveOrganizationSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
  roleKeys: string[];
  permissions: string[];
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  status: string;
  isPlatformAdmin: boolean;
}

interface AuthState {
  // Access tokens are intentionally kept ONLY in memory (never localStorage).
  accessToken: string | null;
  csrfToken: string | null;
  user: SessionUser | null;
  activeOrganization: ActiveOrganizationSummary | null;
  organizations: ActiveOrganizationSummary[];
  sessionExpired: boolean;
  initialized: boolean;
  setSession: (payload: {
    accessToken: string;
    csrfToken?: string | null;
    user: SessionUser;
    activeOrganization?: ActiveOrganizationSummary | null;
    organizations?: ActiveOrganizationSummary[];
  }) => void;
  setActiveOrganization: (org: ActiveOrganizationSummary | null) => void;
  markSessionExpired: () => void;
  clearSession: () => void;
  setInitialized: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  csrfToken: null,
  user: null,
  activeOrganization: null,
  organizations: [],
  sessionExpired: false,
  initialized: false,
  setSession: (payload) =>
    set((state) => ({
      accessToken: payload.accessToken,
      csrfToken: payload.csrfToken !== undefined ? payload.csrfToken : state.csrfToken,
      user: payload.user,
      activeOrganization:
        payload.activeOrganization !== undefined
          ? payload.activeOrganization
          : state.activeOrganization,
      organizations: payload.organizations ?? state.organizations,
      sessionExpired: false,
      initialized: true,
    })),
  setActiveOrganization: (org) => set({ activeOrganization: org }),
  markSessionExpired: () =>
    set({
      accessToken: null,
      user: null,
      activeOrganization: null,
      organizations: [],
      sessionExpired: true,
      initialized: true,
    }),
  clearSession: () =>
    set({
      accessToken: null,
      csrfToken: null,
      user: null,
      activeOrganization: null,
      organizations: [],
      sessionExpired: false,
      initialized: true,
    }),
  setInitialized: (value) => set({ initialized: value }),
}));

