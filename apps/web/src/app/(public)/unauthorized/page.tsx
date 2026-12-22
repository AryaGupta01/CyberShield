import Link from 'next/link';
import { ErrorState } from '@cybershield/ui';

export default function UnauthorizedPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-6">
      <ErrorState
        title="403 — Access denied"
        description="You do not have permission to view this resource within the active organization."
        action={
          <Link
            href="/workspace"
            className="inline-flex h-9 items-center rounded-[6px] border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Back to workspace
          </Link>
        }
      />
    </main>
  );
}

