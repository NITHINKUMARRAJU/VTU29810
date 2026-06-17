let io;

function configureSocket(server) {
  io = server;

  io.on("connection", (socket) => {
    const userId = socket.handshake.query.userId;

    if (userId) {
      socket.join(`user:${userId}`);
      socket.emit("socket.connected", { userId, message: "Subscribed to notification channel" });
    }

    socket.on("subscribe", (payload) => {
      if (payload?.userId) {
        socket.join(`user:${payload.userId}`);
      }
    });

    socket.on("disconnect", () => {
      // cleanup is automatic for socket.io rooms
    });
  });
}

function broadcastNotification(userId, event, payload) {
  if (!io || !userId) {
    return;
  }

  io.to(`user:${userId}`).emit(event, payload);
}

module.exports = {
  configureSocket,
  broadcastNotification,
};
