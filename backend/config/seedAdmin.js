const User = require('../models/User');

/**
 * Ensures an initial administrator / operator exists in the system.
 * Reads ADMIN_BADGE_ID and ADMIN_PASSWORD from process.env.
 * Creates the user only if it does not already exist.
 */
const seedAdminUser = async () => {
  try {
    const rawBadgeId = process.env.ADMIN_BADGE_ID;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!rawBadgeId || !adminPassword) {
      console.warn('[Visonix Auth] ADMIN_BADGE_ID or ADMIN_PASSWORD not set in environment; skipping initial admin seed.');
      return;
    }

    const adminBadgeId = String(rawBadgeId).trim().toUpperCase();

    const existingUser = await User.findOne({ badgeId: adminBadgeId });

    if (!existingUser) {
      const admin = new User({
        badgeId: adminBadgeId,
        password: adminPassword,
        role: 'admin',
        isActive: true,
      });

      await admin.save();
      console.log(`[Visonix Auth] Initial admin account initialized successfully: ${adminBadgeId}`);
    } else {
      console.log(`[Visonix Auth] Admin account verified: ${adminBadgeId}`);
    }
  } catch (error) {
    console.error('[Visonix Auth] Error during initial admin seed:', error.message);
  }
};

module.exports = seedAdminUser;

