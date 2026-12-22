import client, { Counter, Histogram, Registry } from 'prom-client';

export interface MetricsRegistry {
  registry: Registry;
  httpRequestDuration: Histogram<'method' | 'route' | 'status_code'>;
  httpRequestTotal: Counter<'method' | 'route' | 'status_code'>;
  httpErrorTotal: Counter<'method' | 'route' | 'code'>;
  workerJobsTotal: Counter<'queue' | 'status'>;
  workerJobDuration: Histogram<'queue'>;
  getMetricsText(): Promise<string>;
}

export function createMetricsRegistry(serviceName: string): MetricsRegistry {
  const registry = new Registry();
  registry.setDefaultLabels({ service: serviceName });
  client.collectDefaultMetrics({ register: registry });

  const httpRequestDuration = new Histogram({
    name: 'cybershield_http_request_duration_seconds',
    help: 'HTTP request latency in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });

  const httpRequestTotal = new Counter({
    name: 'cybershield_http_requests_total',
    help: 'Total HTTP requests processed',
    labelNames: ['method', 'route', 'status_code'],
    registers: [registry],
  });

  const httpErrorTotal = new Counter({
    name: 'cybershield_http_errors_total',
    help: 'Total HTTP error responses emitted',
    labelNames: ['method', 'route', 'code'],
    registers: [registry],
  });

  const workerJobsTotal = new Counter({
    name: 'cybershield_worker_jobs_total',
    help: 'Total background worker jobs processed by queue and status',
    labelNames: ['queue', 'status'],
    registers: [registry],
  });

  const workerJobDuration = new Histogram({
    name: 'cybershield_worker_job_duration_seconds',
    help: 'Background worker job processing duration in seconds',
    labelNames: ['queue'],
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 5, 15, 30],
    registers: [registry],
  });

  return {
    registry,
    httpRequestDuration,
    httpRequestTotal,
    httpErrorTotal,
    workerJobsTotal,
    workerJobDuration,
    async getMetricsText(): Promise<string> {
      return registry.metrics();
    },
  };
}

/**
 * OpenTelemetry tracing hook foundation.
 * Exposes a clean initialization contract so OTLP SDK exporters can be enabled
 * without modifying application modules.
 */
export interface TracingConfig {
  enabled: boolean;
  serviceName: string;
  otlpEndpoint?: string;
}

export function initializeTracingHook(config: TracingConfig): {
  active: boolean;
  shutdown: () => Promise<void>;
} {
  if (!config.enabled || !config.otlpEndpoint) {
    return {
      active: false,
      shutdown: async () => undefined,
    };
  }
  return {
    active: false,
    shutdown: async () => undefined,
  };
}

