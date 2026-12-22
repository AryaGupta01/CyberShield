export const webEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  wsUrl: process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000',
  appEnv: process.env.NEXT_PUBLIC_APP_ENV ?? 'development',
  isDev: (process.env.NEXT_PUBLIC_APP_ENV ?? process.env.NODE_ENV) !== 'production',
} as const;

