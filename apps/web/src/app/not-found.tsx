import Link from 'next/link';
import { EmptyState } from '@cybershield/ui';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-6">
      <EmptyState
        title="404 — Page not found"
        description="The requested page does not exist or has been moved."
        action={
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-[6px] border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Return home
          </Link>
        }
      />
    </main>
  );
}

