export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'CyberShield API',
    version: '0.1.0',
    description:
      'Enterprise Security Intelligence Platform — Phase 0 Foundation API (multi-tenant auth, organizations, RBAC, audit, health).',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    parameters: {
      OrganizationIdHeader: {
        name: 'x-organization-id',
        in: 'header',
        required: false,
        schema: { type: 'string' },
        description: 'Active organization ID (verified against active membership server-side)',
      },
    },
  },
  paths: {
    '/system/version': {
      get: {
        summary: 'Get API version metadata',
        tags: ['System'],
        responses: { '200': { description: 'Version metadata' } },
      },
    },
    '/system/queue-ping': {
      post: {
        summary: 'Enqueue a Phase 0 verification job',
        tags: ['System'],
        security: [{ bearerAuth: [] }],
        responses: {
          '202': { description: 'Verification job accepted' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register a new user account',
        tags: ['Auth'],
        responses: {
          '201': { description: 'User created' },
          '409': { description: 'Email exists' },
        },
      },
    },
    '/auth/verify-email': {
      post: {
        summary: 'Verify email address using single-use token',
        tags: ['Auth'],
        responses: { '200': { description: 'Email verified' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate user and issue access token + HttpOnly refresh cookie',
        tags: ['Auth'],
        responses: {
          '200': { description: 'Authenticated' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate refresh token and issue new access token',
        tags: ['Auth'],
        responses: {
          '200': { description: 'Tokens rotated' },
          '401': { description: 'Reuse or invalid token' },
        },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Revoke current session and clear cookies',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        summary: 'Request password reset instructions',
        tags: ['Auth'],
        responses: { '200': { description: 'Generic confirmation returned' } },
      },
    },
    '/auth/reset-password': {
      post: {
        summary: 'Reset password using single-use token',
        tags: ['Auth'],
        responses: { '200': { description: 'Password updated and sessions revoked' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get authenticated user profile and organizations',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Current user' } },
      },
    },
    '/auth/sessions': {
      get: {
        summary: 'List active sessions for current user',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Active sessions' } },
      },
    },
    '/auth/sessions/{sessionId}': {
      delete: {
        summary: 'Revoke a specific session',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Session revoked' } },
      },
    },
    '/auth/select-organization': {
      post: {
        summary: 'Select active organization for current session',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Active organization updated' } },
      },
    },
    '/organizations': {
      get: {
        summary: 'List organizations the current user belongs to',
        tags: ['Organizations'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Organizations list' } },
      },
      post: {
        summary: 'Create a new organization',
        tags: ['Organizations'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Organization created' } },
      },
    },
    '/organizations/{organizationId}': {
      get: {
        summary: 'Get organization details (tenant-isolated)',
        tags: ['Organizations'],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'organizationId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Organization' },
          '403': { description: 'Cross-tenant denied' },
        },
      },
      patch: {
        summary: 'Update organization settings',
        tags: ['Organizations'],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'organizationId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Updated' } },
      },
    },
    '/organizations/{organizationId}/members': {
      get: {
        summary: 'List organization members',
        tags: ['Organizations'],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'organizationId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Members' } },
      },
    },
    '/organizations/{organizationId}/invitations': {
      post: {
        summary: 'Create an organization invitation',
        tags: ['Organizations'],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'organizationId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '201': { description: 'Invitation created' } },
      },
    },
    '/audit': {
      get: {
        summary: 'List tenant-scoped audit log entries',
        tags: ['Audit'],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: '#/components/parameters/OrganizationIdHeader' }],
        responses: { '200': { description: 'Paginated audit events' } },
      },
    },
    '/replay-lab/runs': {
      get: {
        summary: 'List sandbox replay runs for active organization',
        tags: ['Replay Lab'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Replay run history' } },
      },
      post: {
        summary: 'Execute an isolated sandbox detection replay against historical events',
        tags: ['Replay Lab'],
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Replay completed (no live alerts created)' },
          '403': { description: 'Insufficient permissions or cross-tenant denied' },
        },
      },
    },
    '/replay-lab/debt-radar': {
      get: {
        summary: 'Compute transparent heuristic Detection Debt Radar scores for all org rules',
        tags: ['Replay Lab'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Debt radar summary and scored rules' } },
      },
    },
  },
} as const;
