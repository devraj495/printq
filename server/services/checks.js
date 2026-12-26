const isEmail = (text) => text.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

// bcrypt reads only the first 72 bytes, and letters like é or अ use more than one byte
const isPassword = (text) => text.length >= 8 && Buffer.byteLength(text) <= 72;

module.exports = { isEmail, isPassword };
