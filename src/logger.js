const axios = require("axios");

const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJNYXBDbGFpbXMiOnsiYXVkIjoiaHR0cDovLzIwLjI0NC41Ni4xNDQvZXZhbHVhdGlvbi1zZXJ2aWNlIiwiZW1haWwiOiJ2dHUyOTgxMEB2ZWx0ZWNoLmVkdS5pbiIsImV4cCI6MTc4MTY3OTgwMCwiaWF0IjoxNzgxNjc4OTAwLCJpc3MiOiJBZmZvcmQgTWVkaWNhbCBUZWNobm9sb2dpZXMgUHJpdmF0ZSBMaW1pdGVkIiwianRpIjoiNDQ2ODA3MzAtMzlhMi00NmI4LWI2NDMtN2NjYjUyZjQ5ZDUwIiwibG9jYWxlIjoiZW4tSU4iLCJuYW1lIjoibWFsYXJhanUgbml0aGluIGt1bWFyIHJhanUiLCJzdWIiOiJmMTdlMWQ5MS1hMzUyLTRhZDQtODlmYy01NjRlZGJjNzM3MzEifSwiZW1haWwiOiJ2dHUyOTgxMEB2ZWx0ZWNoLmVkdS5pbiIsIm5hbWUiOiJtYWxhcmFqdSBuaXRoaW4ga3VtYXIgcmFqdSIsInJvbGxObyI6InZ0dTI5ODEwIiwiYWNjZXNzQ29kZSI6Imp1RnBodiIsImNsaWVudElEIjoiZjE3ZTFkOTEtYTM1Mi00YWQ0LTg5ZmMtNTY0ZWRiYzczNzMxIiwiY2xpZW50U2VjcmV0IjoiRmZNemRrdEhkbW1rdkp5YyJ9.BWzK8xU3-4x0NClVP9TbCdTaSzZ-g_UQh9IJCoH72-Y";

async function Log(stack, level, pkg, message) {
  try {
    const response = await axios.post(
      "http://4.224.186.213/evaluation-service/logs",
      {
        stack,
        level,
        package: pkg,
        message,
      },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
      }
    );

    console.log(response.data);
  } catch (err) {
    console.log(err.response?.data || err.message);
  }
}

module.exports = Log;
