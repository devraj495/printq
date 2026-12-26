// The server may run anywhere, but days and months must follow Indian time.
const ZONE = "+05:30";

// moves a time forward by 5.5 hours, so its UTC parts read as the Indian date
const inIndia = (time) => new Date(new Date(time).getTime() + 5.5 * 60 * 60 * 1000);

module.exports = { ZONE, inIndia };
