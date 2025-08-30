const jwt = require("jsonwebtoken");

module.exports = function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ ok:false, message: "No auth token" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "dev_secret");
    req.user = payload.user || payload;  // <— normalize so req.user._id exists
    next();
  } catch (e) {
    return res.status(401).json({ ok:false, message: "Invalid/expired token" });
  }
};
