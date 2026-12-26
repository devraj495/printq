const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const minutes = (n) => n * 60 * 1000;
const message = { message: "Too many tries. Please wait a few minutes." };

// 10 wrong passwords for one email from one network. Counting only the network
// would block a whole campus, because students share the same Wi-Fi address.
const loginLimit = rateLimit({
  windowMs: minutes(15),
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${String(req.body?.email).trim().toLowerCase()}`,
  message,
});

const registerLimit = rateLimit({ windowMs: minutes(60), limit: 100, message });

// stops someone with a stolen login from guessing the password
const passwordLimit = rateLimit({ windowMs: minutes(15), limit: 10, keyGenerator: (req) => req.user.id, message });

// each student can try 30 uploads in 15 minutes
const uploadLimit = rateLimit({
  windowMs: minutes(15),
  limit: 30,
  keyGenerator: (req) => req.user.id,
  message,
});

module.exports = { loginLimit, registerLimit, passwordLimit, uploadLimit };
