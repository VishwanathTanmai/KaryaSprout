import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

let loaded = false;

export function loadEnv(): void {
  if (loaded) return;
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, '.env');
    if (fs.existsSync(candidate)) {
      dotenv.config({ path: candidate });
      loaded = true;
      return;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  dotenv.config();
  loaded = true;
}

loadEnv();

export const ENV = {
  DATABASE_URL: process.env.DATABASE_URL || '',
  PGHOST: process.env.PGHOST || 'db.ysbqgfcrzujrhhqckzne.supabase.co',
  PGPORT: Number(process.env.PGPORT || 5432),
  PGDATABASE: process.env.PGDATABASE || 'postgres',
  PGUSER: process.env.PGUSER || 'postgres',
  PGPASSWORD: process.env.PGPASSWORD || '',
  PGSSL: process.env.PGSSL !== 'false',
  JWT_SECRET: process.env.JWT_SECRET || 'karyasprout-dev-jwt-secret-change-in-production-2026',
  SUPABASE_URL: process.env.SUPABASE_URL || 'https://ysbqgfcrzujrhhqckzne.supabase.co',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  API_GATEWAY_PORT: Number(process.env.API_GATEWAY_PORT || 4000),
  IDENTITY_SERVICE_PORT: Number(process.env.IDENTITY_SERVICE_PORT || 4001),
  LISTINGS_SERVICE_PORT: Number(process.env.LISTINGS_SERVICE_PORT || 4002),
  HIRING_SERVICE_PORT: Number(process.env.HIRING_SERVICE_PORT || 4003),
  MESSAGING_SERVICE_PORT: Number(process.env.MESSAGING_SERVICE_PORT || 4004),
  OPERATIONS_SERVICE_PORT: Number(process.env.OPERATIONS_SERVICE_PORT || 4005),
  IDENTITY_SERVICE_URL: process.env.IDENTITY_SERVICE_URL || 'http://localhost:4001',
  LISTINGS_SERVICE_URL: process.env.LISTINGS_SERVICE_URL || 'http://localhost:4002',
  HIRING_SERVICE_URL: process.env.HIRING_SERVICE_URL || 'http://localhost:4003',
  MESSAGING_SERVICE_URL: process.env.MESSAGING_SERVICE_URL || 'http://localhost:4004',
  OPERATIONS_SERVICE_URL: process.env.OPERATIONS_SERVICE_URL || 'http://localhost:4005',
  USER_PORTAL_URL: process.env.USER_PORTAL_URL || 'http://localhost:3000',
  ADMIN_PORTAL_URL: process.env.ADMIN_PORTAL_URL || 'http://localhost:3001',
};

