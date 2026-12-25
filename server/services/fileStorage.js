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
  return cloudinary.uploader.destroy(fileId, { ...fileType, invalidate: true }); // also clear cached copies
}

// Reads the private PDF from Cloudinary. The signed link is used only here, so it
// never reaches a browser. (Cloudinary's "download" link took over 12 seconds.)
async function readPdf(fileId) {
  const link = cloudinary.url(fileId, { ...fileType, sign_url: true, secure: true });
  const res = await fetch(link, { signal: AbortSignal.timeout(20 * 1000) }); // give up after 20 seconds
  if (!res.ok) throw new Error(`Cloudinary replied ${res.status} ${res.headers.get("x-cld-error") || ""}`);
  return Buffer.from(await res.arrayBuffer());
}

module.exports = { savePdf, deletePdf, readPdf };
