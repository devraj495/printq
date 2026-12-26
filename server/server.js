require("dotenv").config();
const http = require("http");
const app = require("./app");
const connectDB = require("./config/db");
const { startLive } = require("./services/live");
const { cancelUnpaidOrders } = require("./services/orderStatus");

const PORT = process.env.PORT || 4000;

// connect to the database first, then start the server
async function startServer() {
  try {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing in .env"); // logins need it
    await connectDB();
    const server = http.createServer(app); // Express and Socket.io share one server
    startLive(server);
    server.once("error", (err) => {
      console.error("Could not start server:", err.message); // for example, the port is busy
      process.exit(1);
    });
    // every minute, free the places held by unpaid orders
    const tidy = () => cancelUnpaidOrders().catch((err) => console.error("Tidy failed:", err.message));
    tidy();
    setInterval(tidy, 60 * 1000);

    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (err) {
    console.error("Could not start server:", err.message);
    process.exit(1);
  }
}

startServer();
