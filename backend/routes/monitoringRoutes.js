const express = require('express');
const router = express.Router();
const {
  startMonitoring,
  stopMonitoring,
  getStatus,
  getRecordings,
  deleteRecording,
  streamRecordingVideo,
  getLiveSnapshot,
  getSavedSnapshot,
} = require('../controllers/monitoringController');

const requireOperatorRole = (req, res, next) => {
  const allowedRoles = ['admin', 'operator', 'supervisor'];
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Forbidden: insufficient privileges.' });
  }
  next();
};

router.post('/monitoring/start', requireOperatorRole, startMonitoring);
router.post('/monitoring/stop', requireOperatorRole, stopMonitoring);
router.get('/monitoring/status', requireOperatorRole, getStatus);
router.get('/recordings', requireOperatorRole, getRecordings);
router.get('/recordings/video/:filename', requireOperatorRole, streamRecordingVideo);
router.delete('/recordings/:id', requireOperatorRole, deleteRecording);
router.get('/snapshot', requireOperatorRole, getLiveSnapshot);
router.get('/snapshots/:filename', requireOperatorRole, getSavedSnapshot);

module.exports = router;