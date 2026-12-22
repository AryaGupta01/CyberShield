'use client';

import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { hasPermission, type Permission } from '@cybershield/permissions';
import { useAuthStore } from '@/stores/auth-store';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

/**
 * Usability-only frontend permission hook.
 * Backend independently enforces every permission and tenant boundary.
 */
export function usePermissions() {
  const activeOrganization = useAuthStore((s) => s.activeOrganization);
  const granted = activeOrganization?.permissions ?? [];

  return {
    permissions: granted,
    roleKeys: activeOrganization?.roleKeys ?? [],
    can: (permission: Permission) => hasPermission(granted, permission),
  };
}

