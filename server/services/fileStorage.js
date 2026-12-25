const crypto = require("crypto");
const cloudinary = require("../config/cloudinary");

// "raw" keeps the PDF exactly as it is, "private" means no public link
const fileType = { resource_type: "raw", type: "private" };

function savePdf(buffer) {
  return new Promise((resolve, reject) => {
    const options = { ...fileType, public_id: `printq/${crypto.randomUUID()}.pdf` };
    cloudinary.uploader
      .upload_stream(options, (err, result) => (err ? reject(err) : resolve(result.public_id)))
      .end(buffer);
  });
}

function deletePdf(fileId) {
  return cloudinary.uploader.destroy(fileId, fileType);
}

module.exports = { savePdf, deletePdf };
