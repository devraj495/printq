const { Server } = require("socket.io");
const { parseCookie } = require("cookie");
const jwt = require("jsonwebtoken");

let io; // stays empty in scripts and tests that do not start live updates

function startLive(httpServer) {
  io = new Server(httpServer);

  // the same check as requireAuth, but for the live connection
  io.use((socket, next) => {
    try {
      const { token } = parseCookie(socket.handshake.headers.cookie || "");
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error("Please log in"));
    }
  });

  // A room is a group of connections. The server picks the room from the login,
  // so nobody can ask to join someone else's.
  io.on("connection", (socket) => {
    const { id, role, shopId } = socket.user;
    socket.join(role === "shopkeeper" ? `shop:${shopId}` : `user:${id}`);
  });
}

// a new order: tell only that shop
function sendNewOrder(order) {
  io?.to(`shop:${order.shopId}`).emit("order:new", { token: order.token });
}

// a status change: tell that student and that shop
function sendStatus(order) {
  const { token, status, reason } = order;
  io?.to(`user:${order.studentId}`).to(`shop:${order.shopId}`).emit("order:status", { token, status, reason });
}

// a queue count, price or open/closed change: everyone sees shops
function sendShopChanged() {
  io?.emit("shop:changed");
}

module.exports = { startLive, sendNewOrder, sendStatus, sendShopChanged };
