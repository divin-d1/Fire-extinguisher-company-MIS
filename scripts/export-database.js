#!/usr/bin/env node
/**
 * Database export script for project handover.
 * Requires pg_dump in PATH and DATABASE_URL or defaults.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const url =
  process.env.DATABASE_URL ||
  'postgresql://tzw:tzw_secret@localhost:5432/fire_management';

const outDir = path.join(__dirname, '..', 'database', 'exports');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const outfile = path.join(outDir, `fire_management_${timestamp}.sql`);

try {
  execSync(`pg_dump "${url}" --no-owner --clean --if-exists -f "${outfile}"`, {
    stdio: 'inherit',
  });
  console.log(`Database exported to: ${outfile}`);
} catch (err) {
  console.error('Export failed. Ensure PostgreSQL client tools are installed.');
  console.error(err.message);
  process.exit(1);
}
