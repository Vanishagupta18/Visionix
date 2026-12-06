const path = require('path');
const axios = require('axios');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const getAiHeaders = (extra = {}) => {
  const apiKey = process.env.INGEST_API_KEY || '';
  return {
    ...(apiKey ? { 'x-ingest-key': apiKey } : {}),
    ...extra,
  };
};

const isSafeFilename = (filename) => {
  if (!filename || typeof filename !== 'string') return false;
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) return false;
  return path.basename(filename) === filename;
};

exports.startMonitoring = async (req, res) => {
  try {
    const { data } = await axios.post(`${AI_SERVICE_URL}/monitoring/start`, null, {
      headers: getAiHeaders(),
    });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: 'AI service unreachable', details: err.message });
  }
};

exports.stopMonitoring = async (req, res) => {
  try {
    const { data } = await axios.post(`${AI_SERVICE_URL}/monitoring/stop`, null, {
      headers: getAiHeaders(),
    });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: 'AI service unreachable', details: err.message });
  }
};

exports.getStatus = async (req, res) => {
  const fallbackCameraUrl = process.env.CAMERA_URL || '';
  try {
    const { data } = await axios.get(`${AI_SERVICE_URL}/status`, {
      timeout: 4000,
      headers: getAiHeaders(),
    });
    res.json({
      ...data,
      cameraUrl: data.cameraUrl || fallbackCameraUrl,
    });
  } catch (err) {
    // AI service being down is an expected, handleable state - not a 500.
    res.json({
      monitoringActive: false,
      cameraConnected: false,
      aiServiceReachable: false,
      cameraUrl: fallbackCameraUrl,
    });
  }
};

exports.getRecordings = async (req, res) => {
  try {
    const { data } = await axios.get(`${AI_SERVICE_URL}/recordings`, {
      timeout: 5000,
      headers: getAiHeaders(),
    });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: 'AI service unreachable', details: err.message, recordings: [] });
  }
};

exports.deleteRecording = async (req, res) => {
  try {
    const { data } = await axios.delete(
      `${AI_SERVICE_URL}/recordings/${encodeURIComponent(req.params.id)}`,
      { timeout: 5000, headers: getAiHeaders() }
    );
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: 'AI service unreachable', details: err.message, success: false });
  }
};

exports.streamRecordingVideo = async (req, res) => {
  const { filename } = req.params;
  if (!isSafeFilename(filename)) {
    return res.status(400).json({ error: 'Invalid recording filename' });
  }
  try {
    const response = await axios.get(
      `${AI_SERVICE_URL}/recordings/${encodeURIComponent(filename)}`,
      {
        responseType: 'stream',
        timeout: 15000,
        headers: getAiHeaders(req.headers.range ? { Range: req.headers.range } : {}),
        validateStatus: (status) => status < 500,
      }
    );

    res.status(response.status);
    ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control'].forEach((h) => {
      if (response.headers[h]) res.setHeader(h, response.headers[h]);
    });

    req.on('close', () => {
      if (response.data && typeof response.data.destroy === 'function') {
        response.data.destroy();
      }
    });
    response.data.on('error', () => {
      if (!res.headersSent) res.status(502).end();
    });
    response.data.pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(502).json({ error: 'AI service unreachable', details: err.message });
    }
  }
};

exports.getLiveSnapshot = async (req, res) => {
  try {
    const response = await axios.get(`${AI_SERVICE_URL}/snapshot`, {
      responseType: 'stream',
      timeout: 5000,
      headers: getAiHeaders(),
      validateStatus: (status) => status < 500,
    });
    res.status(response.status);
    if (response.headers['content-type']) {
      res.setHeader('Content-Type', response.headers['content-type']);
    }
    response.data.on('error', () => {
      if (!res.headersSent) res.status(502).end();
    });
    response.data.pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(502).json({ error: 'AI service unreachable', details: err.message });
    }
  }
};

exports.getSavedSnapshot = async (req, res) => {
  const { filename } = req.params;
  if (!isSafeFilename(filename)) {
    return res.status(400).json({ error: 'Invalid snapshot filename' });
  }
  try {
    const response = await axios.get(
      `${AI_SERVICE_URL}/snapshots/${encodeURIComponent(filename)}`,
      {
        responseType: 'stream',
        timeout: 5000,
        headers: getAiHeaders(),
        validateStatus: (status) => status < 500,
      }
    );
    res.status(response.status);
    if (response.headers['content-type']) {
      res.setHeader('Content-Type', response.headers['content-type']);
    }
    response.data.on('error', () => {
      if (!res.headersSent) res.status(502).end();
    });
    response.data.pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(502).json({ error: 'AI service unreachable', details: err.message });
    }
  }
};
