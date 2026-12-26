const express = require("express");
const { register, login, me, updateMe, changePassword, logout } = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");
const { loginLimit, registerLimit, passwordLimit } = require("../middleware/rateLimit");

const router = express.Router();
router.post("/register", registerLimit, register);
router.post("/login", loginLimit, login);
router.post("/logout", logout);
router.get("/me", requireAuth, me); // the guard runs before "me"

router.patch("/me", requireAuth, updateMe);
router.post("/password", requireAuth, passwordLimit, changePassword);

module.exports = router;
