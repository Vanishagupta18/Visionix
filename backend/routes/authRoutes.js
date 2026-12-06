const express = require('express');
const router = express.Router();
const { login, logout, getMe } = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

// Authentication Endpoints (No public registration)
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', authMiddleware, getMe);

module.exports = router;

