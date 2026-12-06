import api from './api';

export const analyticsService = {
  /**
   * Fetch unified real analytics data from the backend.
   * @param {Object} options
   * @param {string} [options.range='7d'] - 'today' | '24h' | '7d' | '30d' | 'all' | 'custom'
   * @param {string} [options.startDate] - ISO date string
   * @param {string} [options.endDate] - ISO date string
   * @param {string} [options.zone] - Zone name or ID
   * @returns {Promise<Object>}
   */
  async getAnalytics({ range = '7d', startDate, endDate, zone } = {}) {
    const params = {};
    if (range) params.range = range;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (zone && zone !== 'All Venue Zones' && zone !== 'all') params.zone = zone;

    const { data } = await api.get('/analytics', { params });
    return data;
  },
};

export default analyticsService;
