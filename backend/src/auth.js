const jwt = require("jsonwebtoken");

function createToken(user, { jwtSecret, jwtExpiresIn }) {
  return jwt.sign({}, jwtSecret, { subject: user.id, expiresIn: jwtExpiresIn });
}

// Puts the signed-in user's id on req.userId, or answers 401.
function requireAuth({ jwtSecret }) {
  return (req, res, next) => {
    const [scheme, token] = (req.get("authorization") || "").split(" ");
    try {
      if (scheme !== "Bearer") throw new Error("Unsupported scheme");
      req.userId = jwt.verify(token, jwtSecret, { algorithms: ["HS256"] }).sub;
    } catch {
      return res.status(401).json({ error: "Please log in." });
    }
    next();
  };
}

module.exports = { createToken, requireAuth };
