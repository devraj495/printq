require("dotenv").config();
const http = require("http");
const app = require("./app");
const connectDB = require("./config/db");
const { startLive } = require("./services/live");

const PORT = process.env.PORT || 4000;

// connect to the database first, then start the server
async function startServer() {
  try {
    await connectDB();
    const server = http.createServer(app); // Express and Socket.io share one server
    startLive(server);
    server.once("error", (err) => {
      console.error("Could not start server:", err.message); // for example, the port is busy
      process.exit(1);
    });
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (err) {
    console.error("Could not start server:", err.message);
    process.exit(1);
  }
}

startServer();
