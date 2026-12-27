import mongoose from 'mongoose';

export interface ConnectDatabaseOptions {
  uri: string;
  dbName?: string;
  maxPoolSize?: number;
  minPoolSize?: number;
}

export async function connectDatabase(options: ConnectDatabaseOptions): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const isSrvUri = options.uri.startsWith('mongodb+srv://');
  mongoose.set('strictQuery', true);
  return mongoose.connect(options.uri, {
    dbName: options.dbName,
    autoIndex: process.env.NODE_ENV !== 'production',
    maxPoolSize: options.maxPoolSize ?? 20,
    minPoolSize: options.minPoolSize ?? 2,
    serverSelectionTimeoutMS: isSrvUri ? 10000 : 5000,
    socketTimeoutMS: 45000,
    retryWrites: true,
    ...(isSrvUri ? { tls: true } : {}),
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isDatabaseHealthy(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function dropDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    await mongoose.connection.db.dropDatabase();
  }
}

/**
 * Detects whether the connected MongoDB deployment supports multi-document transactions.
 * Standalone MongoDB instances cannot run replica-set transactions.
 */
export async function supportsTransactions(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    return Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    return false;
  }
}

