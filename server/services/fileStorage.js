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

// Reads the private PDF from Cloudinary. The link is used only here, so it never
// reaches a browser.
async function readPdf(fileId) {
  const link = cloudinary.utils.private_download_url(fileId, "", {
    ...fileType,
    expires_at: Math.floor(Date.now() / 1000) + 60,
  });
  const res = await fetch(link, { signal: AbortSignal.timeout(20 * 1000) }); // give up after 20 seconds
  if (!res.ok) throw new Error(`Cloudinary replied ${res.status} ${res.headers.get("x-cld-error") || ""}`);
  return Buffer.from(await res.arrayBuffer());
}

module.exports = { savePdf, deletePdf, readPdf };
