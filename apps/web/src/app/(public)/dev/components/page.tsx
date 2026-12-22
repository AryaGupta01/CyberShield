import { notFound } from 'next/navigation';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  PageHeader,
  Select,
  SeverityBadge,
  Skeleton,
  StatusBadge,
} from '@cybershield/ui';
import { webEnv } from '@/lib/env';

export default function DevComponentsPage() {
  if (!webEnv.isDev) {
    notFound();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-6 py-8">
      <PageHeader
        title="Design System Preview (Development Only)"
        description="Provisional flat light-theme primitives built with @cybershield/design-tokens. Approved Figma designs will supersede these tokens."
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Dev', href: '/dev/components' },
          { label: 'Components' },
        ]}
      />

      <section className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#0F172A]">Buttons</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" loading>
            Loading
          </Button>
        </div>
      </section>

      <section className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#0F172A]">Badges & Severity</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge>Default</Badge>
          <Badge variant="success">Success</Badge>
          <Badge variant="warning">Warning</Badge>
          <Badge variant="error">Error</Badge>
          <Badge variant="info">Info</Badge>
          <SeverityBadge severity="CRITICAL" />
          <SeverityBadge severity="HIGH" />
          <SeverityBadge severity="MEDIUM" />
          <SeverityBadge severity="LOW" />
          <SeverityBadge severity="INFO" />
          <StatusBadge status="ACTIVE" />
          <StatusBadge status="PENDING_VERIFICATION" />
          <StatusBadge status="SUSPENDED" />
        </div>
      </section>

      <section className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#0F172A]">Form Fields</h2>
        <div className="mt-3 grid max-w-xl gap-4 sm:grid-cols-2">
          <FormField label="Source Name" htmlFor="src-name" required>
            <Input id="src-name" placeholder="prod-nginx-gateway" />
          </FormField>
          <FormField label="Data Region" htmlFor="src-region">
            <Select id="src-region" defaultValue="us-east">
              <option value="us-east">US East</option>
              <option value="eu-west">EU West</option>
              <option value="ap-south">AP South</option>
            </Select>
          </FormField>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <EmptyState
          title="No alerts in queue"
          description="Connect a telemetry source and enable a detection rule pack to begin monitoring."
        />
        <ErrorState
          title="Failed to load data"
          description="The API returned an unexpected error. Retry the request using the correlation ID."
        />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <LoadingState label="Querying normalized events..." />
        <div className="flex flex-col gap-2 rounded-[8px] border border-[#E2E8F0] bg-white p-5">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </section>
    </main>
  );
}

