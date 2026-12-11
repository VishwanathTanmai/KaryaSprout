import path from 'path';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const pool = new pg.Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'postgres',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD,
  ssl: process.env.PGSSL !== 'false' ? { rejectUnauthorized: false } : false,
  connectionTimeoutMillis: 20000,
});

const TABLES = [
  'ks_outbox',
  'ks_campus_cohorts',
  'ks_invoices',
  'ks_subscriptions',
  'ks_audit_events',
  'ks_sanctions_appeals',
  'ks_reports',
  'ks_receipts',
  'ks_messages',
  'ks_conversation_members',
  'ks_conversations',
  'ks_private_notes',
  'ks_offers',
  'ks_interviews',
  'ks_application_events',
  'ks_applications',
  'ks_office_hour_rsvps',
  'ks_office_hours',
  'ks_saved_listings',
  'ks_verification_reviews',
  'ks_listing_skills',
  'ks_listings',
  'ks_otp_codes',
  'ks_staff_roles',
  'ks_org_invitations',
  'ks_memberships',
  'ks_organizations',
  'ks_student_profiles',
  'ks_auth_identities',
  'ks_profiles',
];

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const table of TABLES) {
      await client.query(`TRUNCATE TABLE ${table} CASCADE`);
    }
    await client.query('COMMIT');
    console.log(`Purged all mock/test rows across ${TABLES.length} Supabase tables.`);

    // Verify zero rows remain
    const check = await client.query(
      `SELECT
        (SELECT COUNT(*)::int FROM ks_profiles) AS profiles,
        (SELECT COUNT(*)::int FROM ks_organizations) AS orgs,
        (SELECT COUNT(*)::int FROM ks_listings) AS listings,
        (SELECT COUNT(*)::int FROM ks_applications) AS apps,
        (SELECT COUNT(*)::int FROM ks_messages) AS msgs`
    );
    console.log('Verified row counts:', check.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Clean failed:', err);
  process.exit(1);
});

