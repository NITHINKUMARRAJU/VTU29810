const mysql = require("mysql2/promise");
const { db: dbConfig } = require("./config");

const pool = mysql.createPool({
  host: dbConfig.host,
  port: dbConfig.port,
  user: dbConfig.user,
  password: dbConfig.password,
  database: dbConfig.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: "+00:00",
});

async function ensureSchema() {
  const createNotificationsTable = `
    CREATE TABLE IF NOT EXISTS notifications (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type VARCHAR(50) NOT NULL DEFAULT 'general',
      priority VARCHAR(50) NOT NULL DEFAULT 'normal',
      placement VARCHAR(50) NOT NULL DEFAULT 'feed',
      source VARCHAR(255) NOT NULL DEFAULT 'system',
      metadata JSON NOT NULL DEFAULT JSON_OBJECT(),
      read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_notifications_user_created_at (user_id, created_at DESC),
      INDEX idx_notifications_user_read_created_at (user_id, read, created_at DESC),
      INDEX idx_notifications_user_read (user_id, read)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;

  await pool.query(createNotificationsTable);
}

module.exports = {
  pool,
  ensureSchema,
};
