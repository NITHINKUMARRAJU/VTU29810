require("dotenv").config();

const getEnv = (name, fallback) => process.env[name] ?? fallback;

module.exports = {
  port: Number(getEnv("PORT", 3000)),
  defaultLimit: 50,
  maxLimit: 200,
  db: {
    host: getEnv("DB_HOST", "127.0.0.1"),
    port: Number(getEnv("DB_PORT", 3306)),
    user: getEnv("DB_USER", "root"),
    password: getEnv("DB_PASSWORD", "Nithin@123"),
    database: getEnv("DB_NAME", "notifications_db"),
  },
};
