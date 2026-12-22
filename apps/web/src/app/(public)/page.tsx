'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { LoadingState } from '@cybershield/ui';
import { apiClient } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

export default function HomeRedirectPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);

  React.useEffect(() => {
    let cancelled = false;

    if (accessToken && user) {
      router.replace('/overview');
      return;
    }

    async function checkSession() {
      try {
        const refreshed = await apiClient.post<{
          accessToken: string;
          csrfToken: string;
        }>('/auth/refresh');

        useAuthStore.setState({
          accessToken: refreshed.accessToken,
          csrfToken: refreshed.csrfToken,
        });

        const me = await apiClient.get<{
          user: {
            id: string;
            email: string;
            fullName: string;
            status: string;
            isPlatformAdmin: boolean;
          };
          activeOrganization: {
            id: string;
            name: string;
            slug: string;
            status: string;
            roleKeys: string[];
            permissions: string[];
          } | null;
          organizations: Array<{
            id: string;
            name: string;
            slug: string;
            status: string;
            roleKeys: string[];
            permissions: string[];
          }>;
        }>('/auth/me');

        if (!cancelled) {
          setSession({
            accessToken: refreshed.accessToken,
            csrfToken: refreshed.csrfToken,
            user: me.user,
            activeOrganization: me.activeOrganization,
            organizations: me.organizations,
          });
          router.replace('/overview');
        }
      } catch {
        if (!cancelled) {
          clearSession();
          router.replace('/login');
        }
      }
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, [accessToken, user, router, setSession, clearSession]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-6">
      <LoadingState label="Redirecting..." />
    </main>
  );
}
