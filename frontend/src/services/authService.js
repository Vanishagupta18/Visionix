import api from './api';

export const authService = {
  /**
   * Authenticate operator with Badge ID and security passcode.
   * On success, backend sets an HTTP-only JWT cookie.
   */
  async login(badgeId, passcode) {
    const { data } = await api.post('/auth/login', { badgeId, passcode });
    return data;
  },

  /**
   * Terminate operator session and clear HTTP-only cookie.
   */
  async logout() {
    const { data } = await api.post('/auth/logout');
    return data;
  },

  /**
   * Validate current session cookie and retrieve operator info.
   */
  async getMe() {
    const { data } = await api.get('/auth/me');
    return data;
  },
};

export default authService;
