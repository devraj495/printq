const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const cookieOptions = {
  httpOnly: true,                                // page scripts cannot read it
  sameSite: "lax",                               // helps block requests from other sites
  secure: process.env.NODE_ENV === "production", // HTTPS only when online
};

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

async function login(req, res) {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Email and password are required" });
  }

  // 1. find the user, and ask for the hidden password hash
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");

  // 2. compare the typed password with the saved hash
  const matches = user && (await bcrypt.compare(password, user.passwordHash));
  if (!matches) {
    return res.status(401).json({ message: "Wrong email or password" });
  }

  // 3. make a signed pass that lasts 2 hours
  const token = jwt.sign(
    { id: user._id, role: user.role, shopId: user.shopId },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
  );

  // 4. put the pass in a cookie
  res.cookie("token", token, { ...cookieOptions, maxAge: 2 * 60 * 60 * 1000 });
  res.json({ id: user._id, name: user.name, role: user.role });
}

// send back the logged-in user's details
async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ message: "Please log in" });
  res.json({ id: user._id, name: user.name, role: user.role, shopId: user.shopId });
}

// remove the pass from the browser
function logout(req, res) {
  res.clearCookie("token", cookieOptions);
  res.json({ message: "Logged out" });
}

module.exports = { register, login, me, logout };