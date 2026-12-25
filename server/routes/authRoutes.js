const express = require("express");
const { register, login, me, logout } = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");
const { loginLimit, registerLimit } = require("../middleware/rateLimit");

const router = express.Router();
router.post("/register", registerLimit, register);
router.post("/login", loginLimit, login);
router.post("/logout", logout);
router.get("/me", requireAuth, me); // the guard runs before "me"

module.exports = router;