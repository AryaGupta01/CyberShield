'use client';

import { createApiClient } from '@cybershield/api-client';
import { webEnv } from '@/lib/env';
import { useAuthStore } from '@/stores/auth-store';

export const apiClient = createApiClient({
  baseUrl: webEnv.apiUrl,
  getAccessToken: () => useAuthStore.getState().accessToken,
  getCsrfToken: () => useAuthStore.getState().csrfToken,
  getActiveOrganizationId: () => useAuthStore.getState().activeOrganization?.id ?? null,
  onUnauthorized: () => {
    const state = useAuthStore.getState();
    if (state.accessToken) {
      state.markSessionExpired();
    }
  },
});

