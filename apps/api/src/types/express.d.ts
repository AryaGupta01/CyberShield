import type { AuthenticatedPrincipal, TenantContext } from '@cybershield/types';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      principal?: AuthenticatedPrincipal;
      tenant?: TenantContext;
    }
  }
}

export {};

