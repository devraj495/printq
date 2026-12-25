const bcrypt = require("bcryptjs");
const User = require("../models/User");

async function register(req, res) {
  // take only these three fields, so "role" is ignored
  const { name, email, password } = req.body || {};

  if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Name, email and password are required" });
  }
  if (!name.trim() || !email.includes("@")) {
    return res.status(400).json({ message: "Enter a valid name and email" });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ message: "Password must be 8 to 72 characters" });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role: "student" });
    res.status(201).json({ id: user._id, name: user.name, email: user.email, role: user.role });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "This email is already registered" });
    }
    throw err;
  }
}

module.exports = { register };