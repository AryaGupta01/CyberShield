'use client';

import { Button, ErrorState } from '@cybershield/ui';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-6">
      <ErrorState
        title="Something went wrong"
        description={error.message || 'An unexpected error occurred while rendering this view.'}
        action={
          <Button variant="primary" onClick={reset}>
            Try again
          </Button>
        }
      />
    </main>
  );
}

