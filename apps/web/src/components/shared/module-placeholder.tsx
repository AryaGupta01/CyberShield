import Link from 'next/link';
import { Badge, PageHeader } from '@cybershield/ui';

export interface ModulePlaceholderProps {
  eyebrow: string;
  title: string;
  description: string;
  prdRef: string;
  phase: 'Phase 1' | 'Phase 2' | 'Phase 3';
  capabilities: readonly string[];
  relatedLinks?: ReadonlyArray<{ label: string; href: string }>;
}

/**
 * Honest architectural route shell for PRD-planned modules that are not yet backed
 * by live persistence/engine logic. Contains zero fake metrics or mock actions.
 */
export function ModulePlaceholder({
  eyebrow,
  title,
  description,
  prdRef,
  phase,
  capabilities,
  relatedLinks,
}: ModulePlaceholderProps) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="info">{prdRef}</Badge>
            <Badge variant="muted">{phase}</Badge>
          </div>
        }
      />

      <section className="rounded-[8px] border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-sm font-semibold text-[#0F172A]">Planned Module Capabilities</h2>
        <p className="mt-1 text-xs text-[#64748B]">
          This route is registered and permission-mapped to match the approved Figma navigation
          structure. Backend implementation is scheduled for {phase}; no mock or simulated data is
          displayed.
        </p>
        <ul className="mt-4 grid gap-2 text-xs text-[#475569] sm:grid-cols-2">
          {capabilities.map((cap) => (
            <li
              key={cap}
              className="flex items-center gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
              <span>{cap}</span>
            </li>
          ))}
        </ul>

        {relatedLinks && relatedLinks.length > 0 ? (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-4">
            <span className="text-xs font-medium text-[#64748B]">Active related modules:</span>
            {relatedLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex h-8 items-center rounded-[6px] border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF]"
              >
                {link.label}
              </Link>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
