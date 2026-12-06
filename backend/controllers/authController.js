const jwt = require('jsonwebtoken');
const User = require('../models/User');

const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    path: '/',
  };
};

/**
 * @desc    Authenticate operator & obtain session cookie
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = async (req, res) => {
  try {
    const { badgeId, password, passcode } = req.body;
    const submittedPassword = password || passcode;

    if (!badgeId || !submittedPassword) {
      return res.status(400).json({
        success: false,
        message: 'Both Badge ID and Security Passcode are required.',
      });
    }

    const cleanBadgeId = String(badgeId).trim().toUpperCase();
    const user = await User.findOne({ badgeId: cleanBadgeId }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Badge ID or Security Passcode.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Operator account is deactivated. Contact an administrator.',
      });
    }

    const isMatch = await user.comparePassword(submittedPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Badge ID or Security Passcode.',
      });
    }

    const jwtSecret = process.env.JWT_SECRET || 'visionix_default_jwt_secret';
    const token = jwt.sign(
      {
        id: user._id,
        badgeId: user.badgeId,
        role: user.role,
      },
      jwtSecret,
      { expiresIn: '24h' }
    );

    res.cookie('token', token, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Operator authenticated successfully.',
      user: {
        id: user._id,
        badgeId: user.badgeId,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error('[Visonix Auth Controller] Login error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error during authentication.',
    });
  }
};

/**
 * @desc    Log out operator and clear session cookie
 * @route   POST /api/auth/logout
 * @access  Public
 */
const logout = async (req, res) => {
  try {
    const isProduction = process.env.NODE_ENV === 'production';
    res.clearCookie('token', {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/',
    });

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    console.error('[Visonix Auth Controller] Logout error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error during logout.',
    });
  }
};

/**
 * @desc    Verify session and get current operator details
 * @route   GET /api/auth/me
 * @access  Protected
 */
const getMe = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        badgeId: req.user.badgeId,
        role: req.user.role,
        isActive: req.user.isActive,
      },
    });
  } catch (error) {
    console.error('[Visonix Auth Controller] GetMe error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving operator information.',
    });
  }
};

module.exports = {
  login,
  logout,
  getMe,
};

