// No route matched the address
function notFound(req, res) {
  res.status(404).json({ message: "Not found" });
}

// Express sends every error here. The four arguments tell Express this is an error handler.
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "The JSON is not valid" });
  if (err.type === "entity.too.large") return res.status(413).json({ message: "That is too much text" });
  if (err.name === "CastError") return res.status(400).json({ message: "That ID is not valid" });
  if (err.name === "ValidationError") return res.status(400).json({ message: "Some details are not valid" });

  console.error(req.method, req.path, err); // details stay on the server
  res.status(500).json({ message: "Something went wrong. Please try again." });
}

module.exports = { notFound, errorHandler };
