'use strict';

require('dotenv').config();
const User = require('../models/User');

/**
 * Idempotent, student-only migration for Scholar's Citadel interest onboarding.
 * - Preserves `onboardingCompleted` (Dragon Egg proficiency placement) untouched.
 * - Sets `interestsOnboardingCompleted = false` on student documents where missing/null.
 * - Ensures `interests` defaults to [] when missing.
 * - Never touches teachers or admins, and never resets students who already completed interests onboarding.
 */
async function migrateInterestOnboarding() {
  const flagRes = await User.updateMany(
    {
      role: 'student',
      $or: [
        { interestsOnboardingCompleted: { $exists: false } },
        { interestsOnboardingCompleted: null },
      ],
    },
    {
      $set: { interestsOnboardingCompleted: false },
    }
  );

  const arrRes = await User.updateMany(
    {
      role: 'student',
      $or: [
        { interests: { $exists: false } },
        { interests: null },
      ],
    },
    {
      $set: { interests: [] },
    }
  );

  return {
    studentsUpdatedFlag: flagRes.modifiedCount || 0,
    studentsUpdatedArray: arrRes.modifiedCount || 0,
  };
}

if (require.main === module) {
  const connectDB = require('../config/db');
  connectDB()
    .then(() => migrateInterestOnboarding())
    .then((summary) => {
      console.log('[migrateInterestOnboarding] Done:', summary);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[migrateInterestOnboarding] Error:', err);
      process.exit(1);
    });
}

module.exports = { migrateInterestOnboarding };
