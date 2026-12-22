import http from 'http';
import { loadApiEnv, loadDotEnv } from '@cybershield/config';
import { connectDatabase, disconnectDatabase } from '@cybershield/database';
import { createLogger } from '@cybershield/logger';
import { createMetricsRegistry, initializeTracingHook } from '@cybershield/observability';
import {
  QUEUE_NAMES,
  createBullConnectionOptions,
  createQueue,
  createRedisClient,
  type FoundationVerificationJobPayload,
} from '@cybershield/queue';
import { createApp } from './app';
import { attachSocketGateway } from './realtime/socket';

async function bootstrap(): Promise<void> {
  loadDotEnv();
  const env = loadApiEnv();
  const logger = createLogger({
    name: 'cybershield-api',
    level: env.LOG_LEVEL,
    environment: env.NODE_ENV,
  });
  const metrics = createMetricsRegistry('cybershield-api');
  const tracing = initializeTracingHook({
    enabled: env.OTEL_ENABLED,
    serviceName: env.OTEL_SERVICE_NAME,
    otlpEndpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT,
  });

  // Connect MongoDB
  await connectDatabase({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB_NAME });
  logger.info({ dbName: env.MONGODB_DB_NAME }, 'Connected to MongoDB');

  // Connect Redis & BullMQ producer
  const redis = createRedisClient(env.REDIS_URL, env.REDIS_KEY_PREFIX);
  redis.on('error', (err) => {
    logger.warn({ err: err.message }, 'Redis connection error');
  });
  try {
    await redis.connect();
    logger.info('Connected to Redis');
  } catch (err) {
    logger.warn({ err }, 'Initial Redis connection failed; API will report degraded readiness');
  }

  const bullConnection = createBullConnectionOptions(env.REDIS_URL);
  const verificationQueue = createQueue<FoundationVerificationJobPayload>(
    QUEUE_NAMES.FOUNDATION_VERIFICATION,
    bullConnection,
  );

  let io: ReturnType<typeof attachSocketGateway> | null = null;
  const emitToOrg = (organizationId: string, event: string, payload: unknown) => {
    io?.to(`org:${organizationId}`).emit(event, payload);
  };

  const app = createApp({ env, logger, metrics, redis, verificationQueue, emitToOrg });
  const httpServer = http.createServer(app);

  io = env.FEATURE_REALTIME_EVENTS ? attachSocketGateway(httpServer, env, logger) : null;

  const listenPort = Number(process.env.PORT) || env.API_PORT;
  httpServer.listen(listenPort, env.API_HOST, () => {
    logger.info(
      { host: env.API_HOST, port: listenPort, env: env.NODE_ENV },
      'CyberShield API server listening',
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown initiated');

    httpServer.close(async () => {
      try {
        io?.close();
        await verificationQueue.close();
        await redis.quit().catch(() => redis.disconnect());
        await disconnectDatabase();
        await tracing.shutdown();
        logger.info('Graceful shutdown completed');
        process.exit(0);
      } catch (err) {
        logger.error({ err }, 'Error during graceful shutdown');
        process.exit(1);
      }
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Fatal API bootstrap error:', err);
  process.exit(1);
});

