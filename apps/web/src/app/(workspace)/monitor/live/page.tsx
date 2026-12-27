'use client';

import * as React from 'react';
import Link from 'next/link';
import { io, type Socket } from 'socket.io-client';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  FilterDropdown,
  PageHeader,
  SeverityBadge,
  type DataTableColumn,
  type Severity,
} from '@cybershield/ui';
import { webEnv } from '@/lib/env';
import { useAuthStore } from '@/stores/auth-store';

interface LiveEventItem {
  id: string;
  eventId: string;
  category: string;
  action: string;
  outcome: string;
  severity: Severity;
  sourceIp: string | null;
  message: string;
  eventTime: string;
}

export default function LiveEventsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrganization = useAuthStore((s) => s.activeOrganization);

  const [connected, setConnected] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const [severityFilter, setSeverityFilter] = React.useState('');
  const [events, setEvents] = React.useState<LiveEventItem[]>([]);
  const [lastPong, setLastPong] = React.useState<string | null>(null);
  const socketRef = React.useRef<Socket | null>(null);
  const pausedRef = React.useRef(false);

  React.useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  React.useEffect(() => {
    if (!accessToken || !activeOrganization?.id) return;

    const socket = io(webEnv.wsUrl, {
      auth: {
        token: accessToken,
        organizationId: activeOrganization.id,
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));

    socket.on('security-event.received', (payload: LiveEventItem) => {
      if (pausedRef.current) return;
      setEvents((prev) => [payload, ...prev].slice(0, 100));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [accessToken, activeOrganization?.id]);

  function handlePing() {
    socketRef.current?.emit(
      'system:ping',
      { source: 'live-events-ui' },
      (ack: { receivedAt?: string }) => {
        if (ack?.receivedAt) {
          setLastPong(ack.receivedAt);
        }
      },
    );
  }

  if (!accessToken || !activeOrganization) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to open an authenticated tenant-scoped event stream."
        action={
          <Link
            href="/login"
            className="inline-flex h-[34px] items-center rounded-[6px] bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  const visibleEvents = severityFilter
    ? events.filter((e) => e.severity === severityFilter)
    : events;

  const columns: DataTableColumn<LiveEventItem>[] = [
    {
      key: 'time',
      header: 'Timestamp (UTC)',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => new Date(r.eventTime).toISOString().replace('T', ' ').slice(0, 19),
    },
    { key: 'sev', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    {
      key: 'action',
      header: 'Action',
      className: 'font-mono text-xs font-medium',
      render: (r) => r.action,
    },
    { key: 'cat', header: 'Category', render: (r) => <Badge>{r.category}</Badge> },
    {
      key: 'ip',
      header: 'Source IP',
      className: 'font-mono text-xs text-[#475569]',
      render: (r) => r.sourceIp ?? '—',
    },
    {
      key: 'msg',
      header: 'Message',
      className: 'max-w-xs truncate text-xs text-[#475569]',
      render: (r) => r.message || '—',
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
      <PageHeader
        eyebrow="MONITOR / STREAMING"
        title="Live Events"
        description={`Authenticated Socket.io tail for ${activeOrganization.name} (room org:${activeOrganization.id.slice(0, 8)}…)`}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={connected ? (paused ? 'warning' : 'success') : 'error'}>
              {connected ? (paused ? 'Paused' : 'Live') : 'Disconnected'}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => setPaused((p) => !p)}>
              {paused ? 'Resume' : 'Pause'}
            </Button>
            <Button variant="outline" size="sm" disabled={!connected} onClick={handlePing}>
              Ping
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEvents([])}>
              Clear
            </Button>
          </div>
        }
      />

      {lastPong ? (
        <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 font-mono text-xs text-[#166534]">
          Socket verified — system:pong received at {lastPong}
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <FilterDropdown
          label="Severity"
          value={severityFilter}
          options={[
            { value: 'CRITICAL', label: 'Critical' },
            { value: 'HIGH', label: 'High' },
            { value: 'MEDIUM', label: 'Medium' },
            { value: 'LOW', label: 'Low' },
            { value: 'INFO', label: 'Info' },
          ]}
          onChange={setSeverityFilter}
        />
        <span className="text-xs text-[#64748B]">
          Showing {visibleEvents.length} buffered events (max 100)
        </span>
      </div>

      <DataTable
        columns={columns}
        data={visibleEvents}
        rowKey={(r) => r.eventId}
        density="compact"
        emptyTitle="Listening for live events"
        emptyDescription="Ingest events via POST /api/v1/events/ingest with a Data Source API key to see them stream here in real time."
      />
    </div>
  );
}
