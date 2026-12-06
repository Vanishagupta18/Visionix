const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authMiddleware = async (req, res, next) => {
  try {
    let token = null;

    // Check HTTP-only cookie first
    if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      // Fallback: Authorization Bearer header
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. No active session or token provided.',
      });
    }

    const jwtSecret = process.env.JWT_SECRET || 'visionix_default_jwt_secret';
    let decoded;

    try {
      decoded = jwt.verify(token, jwtSecret);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session token. Please log in again.',
      });
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'User account is deactivated. Contact an administrator.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('[Visonix Auth Middleware] Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error verifying authentication.',
    });
  }
};

module.exports = authMiddleware;

