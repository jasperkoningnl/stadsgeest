'use strict';

const statements = [
  `CREATE TABLE IF NOT EXISTS mcp_oauth_grants (
    id INTEGER PRIMARY KEY,
    code_hash TEXT UNIQUE,
    pkce TEXT,
    access_hash TEXT UNIQUE,
    access_vervalt INTEGER,
    refresh_hash TEXT UNIQUE,
    vervalt INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_mcp_oauth_vervalt ON mcp_oauth_grants(vervalt)',
];

module.exports = { statements };

if (require.main === module) {
  const { createClient } = require('@libsql/client');
  (async () => {
    const { TURSO_URL, TURSO_AUTH_TOKEN } = process.env;
    if (!TURSO_URL || !TURSO_AUTH_TOKEN) throw new Error('Turso-verbinding ontbreekt');
    const db = createClient({ url: TURSO_URL, authToken: TURSO_AUTH_TOKEN });
    try {
      await db.batch(statements, 'write');
      const controle = await db.execute("SELECT name FROM sqlite_schema WHERE name IN ('mcp_oauth_grants','idx_mcp_oauth_vervalt')");
      if (controle.rows.length !== 2) throw new Error('Schema is onvolledig');
      console.log('Stadsgeest MCP-autorisatietabel en index staan klaar.');
    } finally {
      db.close();
    }
  })().catch(() => {
    console.error('MCP-migratie mislukt. Controleer de Turso-verbinding en schema-rechten.');
    process.exitCode = 1;
  });
}
