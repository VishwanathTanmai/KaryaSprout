import path from 'path';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const email = (process.argv[2] || '').trim().toLowerCase();
const scope = process.argv[3] || 'super_admin';

if (!email) {
  console.error('Usage: npm run staff:grant -- <user-email> [super_admin|verification_reviewer|trust_safety|support]');
  process.exit(1);
}

const pool = new pg.Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'postgres',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD,
  ssl: process.env.PGSSL !== 'false' ? { rejectUnauthorized: false } : false,
});

async function main() {
  const userRes = await pool.query(`SELECT id, email FROM ks_profiles WHERE email = $1`, [email]);
  if (userRes.rows.length === 0) {
    throw new Error(`No Supabase profile found for ${email}. Sign in with Google or Email/Password first.`);
  }
  const uid = userRes.rows[0].id;
  await pool.query(
    `INSERT INTO ks_staff_roles (profile_id, scope, mfa_enabled, is_active)
     VALUES ($1, $2, true, true)
     ON CONFLICT (profile_id) DO UPDATE SET scope = EXCLUDED.scope, is_active = true`,
    [uid, scope]
  );
  await pool.query(`UPDATE ks_profiles SET primary_role = 'staff', updated_at = NOW() WHERE id = $1`, [uid]);
  console.log(`Granted staff role (${scope}) to ${email} in Supabase.`);
  await pool.end();
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});

