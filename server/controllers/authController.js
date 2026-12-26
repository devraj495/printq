const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { isEmail, isPassword } = require("../services/checks");

const cookieOptions = {
  httpOnly: true,                                // page scripts cannot read it
  sameSite: "lax",                               // helps block requests from other sites
  secure: process.env.NODE_ENV === "production", // HTTPS only when online
};

// the details a user may see about themselves, never the password hash
function publicUser(user) {
  const { _id, name, email, role, shopId, phone, college } = user;
  return { id: _id, name, email, role, shopId, phone, college };
}

async function register(req, res) {
  // take only these three fields, so "role" is ignored
  const { name, email, password } = req.body || {};

  if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Name, email and password are required" });
  }
  if (!name.trim() || name.length > 80 || !isEmail(email)) {
    return res.status(400).json({ message: "Enter a valid name and email" });
  }
  if (!isPassword(password)) {
    return res.status(400).json({ message: "Password must be 8 to 72 characters" });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role: "student" });
    res.status(201).json(publicUser(user));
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
  res.json(publicUser(user));
}

// send back the logged-in user's details
async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ message: "Please log in" });
  res.json(publicUser(user));
}

async function updateMe(req, res) {
  const { name, phone = "", college = "" } = req.body || {};
  if (![name, phone, college].every((t) => typeof t === "string") || !name.trim() || name.length > 80) {
    return res.status(400).json({ message: "Enter a valid name" });
  }
  if (phone.trim() && !/^[0-9+ -]{8,20}$/.test(phone.trim())) {
    return res.status(400).json({ message: "Enter a valid phone number" });
  }
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: { name: name.trim(), phone: phone.trim(), college: college.trim().slice(0, 100) } },
    { returnDocument: "after" }
  );
  if (!user) return res.status(401).json({ message: "Please log in" });
  res.json(publicUser(user));
}

async function changePassword(req, res) {
  const { current, next } = req.body || {};
  if (typeof current !== "string" || typeof next !== "string" || !isPassword(next)) {
    return res.status(400).json({ message: "The new password must be 8 to 72 characters" });
  }
  const user = await User.findById(req.user.id).select("+passwordHash");
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) {
    return res.status(400).json({ message: "Your current password is wrong" });
  }
  user.passwordHash = await bcrypt.hash(next, 10);
  await user.save();
  res.json({ message: "Password changed" });
}

// remove the pass from the browser
function logout(req, res) {
  res.clearCookie("token", cookieOptions);
  res.json({ message: "Logged out" });
}

module.exports = { register, login, me, updateMe, changePassword, logout };
