const multer = require("multer");

const upload = multer({
  storage: multer.memoryStorage(),                  // keep it in memory while we check it
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }, // one file, 10 MB
}).single("file");

function uploadPdf(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ message: "PDF must be 10 MB or smaller" });
    }
    res.status(400).json({ message: "Could not read the uploaded file" });
  });
}

module.exports = uploadPdf;
