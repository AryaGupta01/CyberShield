import jwt, { type SignOptions } from 'jsonwebtoken';
import type { ApiEnv } from '@cybershield/config';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  sid: string;
  adm: boolean;
  typ: 'access';
}

export function signAccessToken(
  env: ApiEnv,
  payload: Omit<AccessTokenPayload, 'typ'>,
): string {
  const options: SignOptions = {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.JWT_ACCESS_TTL as SignOptions['expiresIn'],
    algorithm: 'HS256',
  };
  return jwt.sign({ ...payload, typ: 'access' }, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(env: ApiEnv, token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    algorithms: ['HS256'],
  }) as AccessTokenPayload;

  if (!decoded || decoded.typ !== 'access' || !decoded.sub || !decoded.sid) {
    throw new Error('Invalid access token claims');
  }
  return decoded;
}

