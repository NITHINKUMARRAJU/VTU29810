const http = require("http");
const app = require("./app");
const { configureSocket } = require("./lib/socket");
const { port } = require("./config");
const { ensureSchema } = require("./db");

const server = http.createServer(app);
const io = require("socket.io")(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PATCH", "DELETE"],
  },
});

configureSocket(io);

async function startServer() {
  await ensureSchema();
  server.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Notification API listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start notification API:", error);
  process.exit(1);
});
