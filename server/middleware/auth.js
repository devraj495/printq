const jwt = require("jsonwebtoken");

// Guard 1: is this person logged in?
function requireAuth(req, res, next) {
  try {
    req.user = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
    next(); // the pass is real, so continue
  } catch {
    res.status(401).json({ message: "Please log in" });
  }
}

// Guard 2: does this person have the right role?
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You are not allowed to do this" });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };