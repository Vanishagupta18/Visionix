import api, { API_BASE_URL } from './api';

export const cameraService = {
  async getZones() {
    const { data } = await api.get('/zones');
    return data;
  },

  async getZone(zoneId) {
    const { data } = await api.get(`/zones/${zoneId}`);
    return data;
  },

  getStreamUrl() {
    const aiServiceUrl = import.meta.env.VITE_AI_SERVICE_URL || 'http://localhost:8000';
    return `${aiServiceUrl}/stream/live`;
  },

  // The AI service's own websocket - full per-frame analytics (detections
  // with confidence, risk breakdown, inference timing) that never gets
  // pushed to Node (that path is throttled/truncated for DB persistence).
  // Browser connects directly, same reasoning as the MJPEG stream above.
  getWsUrl() {
    const aiServiceUrl = import.meta.env.VITE_AI_SERVICE_URL || 'http://localhost:8000';
    return aiServiceUrl.replace(/^http/, 'ws') + '/ws/live';
  },

  async startMonitoring() {
    const { data } = await api.post('/monitoring/start');
    return data;
  },

  async stopMonitoring() {
    const { data } = await api.post('/monitoring/stop');
    return data;
  },

  async getMonitoringStatus() {
    const { data } = await api.get('/monitoring/status');
    return data;
  },

  async getHistory(zoneId, params = {}) {
    const { data } = await api.get(`/zones/${zoneId}/history`, { params });
    return data;
  },

  async getRecordings() {
    const { data } = await api.get('/recordings');
    return data;
  },

  async deleteRecording(incidentId) {
    const encodedId = encodeURIComponent(incidentId);
    const { data } = await api.delete(`/recordings/${encodedId}`);
    if (!data || data.success === false) {
      throw new Error(data?.error || 'Failed to delete recording from storage');
    }
    return data;
  },

  getVideoUrl(relativeOrFilename) {
    if (!relativeOrFilename) return '';
    if (relativeOrFilename.startsWith('http://') || relativeOrFilename.startsWith('https://')) {
      const match = relativeOrFilename.match(/\/recordings\/(?:video\/)?([^/?#]+)$/);
      if (!match) return relativeOrFilename;
      return `${API_BASE_URL}/recordings/video/${encodeURIComponent(decodeURIComponent(match[1]))}`;
    }
    const stripped = relativeOrFilename.replace(/^\/+/, '').replace(/^recordings\/(?:video\/)?/, '');
    if (!stripped) return '';
    return `${API_BASE_URL}/recordings/video/${encodeURIComponent(stripped)}`;
  },

  getLiveSnapshotUrl() {
    return `${API_BASE_URL}/snapshot`;
  },

  getSavedSnapshotUrl(url) {
    if (!url) return null;
    if (url.startsWith('data:')) {
      return url;
    }
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const match = url.match(/\/snapshots\/([^/?#]+)(?:[?#].*)?$/);
      if (!match) return url;
      return `${API_BASE_URL}/snapshots/${encodeURIComponent(decodeURIComponent(match[1]))}`;
    }
    const stripped = url.replace(/^\/+/, '').replace(/^snapshots\//, '');
    if (!stripped) return null;
    return `${API_BASE_URL}/snapshots/${encodeURIComponent(stripped)}`;
  },
};

export { API_BASE_URL };
export default cameraService;