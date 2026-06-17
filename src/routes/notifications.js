const express = require("express");
const router = express.Router();
const {
  createNotification,
  listNotifications,
  getNotification,
  markRead,
  markAllRead,
  deleteNotification,
  getUnreadCount,
  getTopUnread,
} = require("../services/notificationService");
const { broadcastNotification } = require("../lib/socket");

router.get("/", async (req, res, next) => {
  try {
    const userId = req.query.userId;
    const unread = req.query.unread === undefined ? undefined : req.query.unread === "true";
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;
    const sort = req.query.sort === "asc" ? "asc" : "desc";

    if (!userId) {
      return res.status(400).json({ error: "Missing required query parameter userId" });
    }

    const payload = await listNotifications({ userId, unread, limit, offset, sort });
    res.status(200).json(payload);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const notification = await createNotification(req.body);
    broadcastNotification(notification.userId, "notification:new", notification);
    res.status(201).json(notification);
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/read", async (req, res, next) => {
  try {
    const notification = await markRead(req.params.id);
    if (!notification) {
      return res.status(404).json({ error: "Notification not found" });
    }
    res.status(200).json(notification);
  } catch (err) {
    next(err);
  }
});

router.patch("/read-all", async (req, res, next) => {
  try {
    const userId = req.body.userId || req.query.userId;
    if (!userId) {
      return res.status(400).json({ error: "Missing required userId" });
    }

    const result = await markAllRead(userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await deleteNotification(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Notification not found" });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

router.get("/top", async (req, res, next) => {
  try {
    const userId = req.query.userId;
    const limit = Number(req.query.limit) || 10;

    if (!userId) {
      return res.status(400).json({ error: "Missing required query parameter userId" });
    }

    const topNotifications = await getTopUnread(userId, limit);
    res.status(200).json({ userId, top: topNotifications });
  } catch (err) {
    next(err);
  }
});

router.get("/count", async (req, res, next) => {
  try {
    const userId = req.query.userId;
    if (!userId) {
      return res.status(400).json({ error: "Missing required query parameter userId" });
    }

    const unreadCount = await getUnreadCount(userId);
    res.status(200).json({ userId, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const notification = await getNotification(req.params.id);
    if (!notification) {
      return res.status(404).json({ error: "Notification not found" });
    }

    res.status(200).json(notification);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
