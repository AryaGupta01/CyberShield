import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { parseCorsOrigins, type ApiEnv } from '@cybershield/config';
import { MembershipModel, SessionModel } from '@cybershield/database';
import type { Logger } from '@cybershield/logger';
import { verifyAccessToken } from '../lib/jwt';

export function attachSocketGateway(
  httpServer: HttpServer,
  env: ApiEnv,
  logger: Logger,
): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: parseCorsOrigins(env.CORS_ALLOWED_ORIGINS),
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  // Authenticate every WebSocket connection strictly before entering rooms
  io.use(async (socket, next) => {
    try {
      const authToken =
        (typeof socket.handshake.auth?.token === 'string' && socket.handshake.auth.token) ||
        (socket.handshake.headers.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : '');
      if (!authToken) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      const payload = verifyAccessToken(env, authToken);
      const session = await SessionModel.findOne({
        _id: payload.sid,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).lean();
      if (!session) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      const requestedOrgId =
        typeof socket.handshake.auth?.organizationId === 'string'
          ? socket.handshake.auth.organizationId
          : session.activeOrganizationId?.toString();

      let verifiedOrgId: string | undefined;
      if (requestedOrgId) {
        const membership = await MembershipModel.findOne({
          organizationId: requestedOrgId,
          userId: payload.sub,
          status: 'ACTIVE',
        }).lean();
        if (!membership) {
          next(new Error('TENANT_ACCESS_DENIED'));
          return;
        }
        verifiedOrgId = membership.organizationId.toString();
      }

      socket.data.userId = payload.sub;
      socket.data.organizationId = verifiedOrgId;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const orgId = socket.data.organizationId as string | undefined;
    const userId = socket.data.userId as string;

    if (orgId) {
      void socket.join(`org:${orgId}`);
    }
    logger.debug({ socketId: socket.id, userId, orgId }, 'Socket.io client connected');

    // Simple authenticated dev verification event
    socket.on('system:ping', (payload: unknown, ack?: (res: unknown) => void) => {
      const response = {
        event: 'system:pong',
        organizationId: orgId ?? null,
        receivedAt: new Date().toISOString(),
        echo: payload ?? null,
      };
      if (typeof ack === 'function') {
        ack(response);
      } else {
        socket.emit('system:pong', response);
      }
    });

    socket.on('disconnect', (reason) => {
      logger.debug({ socketId: socket.id, userId, reason }, 'Socket.io client disconnected');
    });
  });

  return io;
}

