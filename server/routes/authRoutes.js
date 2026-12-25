const express = require("express");
const { register, login, me, logout } = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", requireAuth, me); // the guard runs before "me"

module.exports = router;