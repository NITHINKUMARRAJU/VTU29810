const crypto = require("crypto");
const { validateNotificationPayload } = require("../models/notification.model");
const { pool } = require("../db");

const fieldList = `
  id,
  user_id AS userId,
  title,
  body,
  type,
  priority,
  placement,
  source,
  metadata,
  read,
  created_at AS createdAt,
  updated_at AS updatedAt
`;

async function createNotification(payload) {
  const validPayload = validateNotificationPayload(payload);
  const id = crypto.randomUUID();
  const [result] = await pool.execute(
    `INSERT INTO notifications (id, user_id, title, body, type, priority, placement, source, metadata, read, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, NOW(), NOW())`,
    [
      id,
      validPayload.userId,
      validPayload.title,
      validPayload.body,
      validPayload.type,
      validPayload.priority,
      validPayload.placement,
      validPayload.source,
      JSON.stringify(validPayload.metadata),
    ]
  );

  return {
    id,
    userId: validPayload.userId,
    title: validPayload.title,
    body: validPayload.body,
    type: validPayload.type,
    priority: validPayload.priority,
    placement: validPayload.placement,
    source: validPayload.source,
    metadata: validPayload.metadata,
    read: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

async function listNotifications({ userId, unread, limit = 50, offset = 0, sort = "desc" }) {
  const conditions = ["user_id = ?"];
  const params = [userId];

  if (typeof unread === "boolean") {
    conditions.push("read = ?");
    params.push(unread);
  }

  const orderDirection = sort === "asc" ? "ASC" : "DESC";
  const whereClause = conditions.join(" AND ");

  const [rows] = await pool.execute(
    `SELECT ${fieldList} FROM notifications WHERE ${whereClause} ORDER BY created_at ${orderDirection} LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM notifications WHERE ${whereClause}`,
    params
  );

  return {
    total: countRows[0]?.total || 0,
    limit,
    offset,
    results: rows,
  };
}

async function getNotification(id) {
  const [rows] = await pool.execute(`SELECT ${fieldList} FROM notifications WHERE id = ?`, [id]);
  return rows[0] || null;
}

async function markRead(id) {
  const [result] = await pool.execute(
    `UPDATE notifications SET read = TRUE, updated_at = NOW() WHERE id = ?`,
    [id]
  );

  if (result.affectedRows === 0) {
    return null;
  }

  return getNotification(id);
}

async function markAllRead(userId) {
  const [result] = await pool.execute(
    `UPDATE notifications SET read = TRUE, updated_at = NOW() WHERE user_id = ? AND read = FALSE`,
    [userId]
  );

  return { updated: result.affectedRows, userId };
}

async function deleteNotification(id) {
  const [result] = await pool.execute(`DELETE FROM notifications WHERE id = ?`, [id]);
  return result.affectedRows > 0;
}

async function getUnreadCount(userId) {
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND read = FALSE`,
    [userId]
  );

  return rows[0]?.unreadCount || 0;
}

async function getTopUnread(userId, limit = 10) {
  const [rows] = await pool.execute(
    `
      SELECT ${fieldList},
        (
          CASE placement WHEN 'popup' THEN 3 WHEN 'banner' THEN 2 ELSE 1 END
          * CASE priority WHEN 'urgent' THEN 5 WHEN 'high' THEN 4 WHEN 'normal' THEN 2 ELSE 1 END
          * (1 + GREATEST(0, 86400 - TIMESTAMPDIFF(SECOND, created_at, NOW())) / 86400)
        ) AS score
      FROM notifications
      WHERE user_id = ? AND read = FALSE
      ORDER BY score DESC
      LIMIT ?
    `,
    [userId, limit]
  );

  return rows;
}

module.exports = {
  createNotification,
  listNotifications,
  getNotification,
  markRead,
  markAllRead,
  deleteNotification,
  getUnreadCount,
  getTopUnread,
};
