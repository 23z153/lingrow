'use strict';

const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const InterestCategory = require('../models/InterestCategory');
const {
  DEFAULT_SKIP_INTERESTS,
  sanitizeText,
  getActiveTaxonomy,
  invalidateTaxonomyCache,
  mapFreeTextToInterests,
} = require('../services/interestTaxonomyService');

/**
 * GET /api/profile/interests/taxonomy
 * Returns active data-driven reading interest realms and selection rules.
 */
router.get('/interests/taxonomy', requireAuth, async (req, res) => {
  try {
    const categories = await getActiveTaxonomy();
    res.json({
      categories,
      minSelect: 3,
      maxSelect: 5,
      defaultSkipInterests: DEFAULT_SKIP_INTERESTS,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * PUT /api/profile/interests
 * Validates selected taxonomy keys (3-5), maps/sanitizes optional free-text input,
 * or handles skip=true with sensible defaults.
 */
router.put('/interests', requireAuth, async (req, res) => {
  try {
    const taxonomy = await getActiveTaxonomy();
    const validKeys = new Set(taxonomy.map((c) => c.key));
    const { interests, freeText, skip } = req.body || {};

    if (skip === true) {
      let defaults = DEFAULT_SKIP_INTERESTS.filter((k) => validKeys.has(k));
      if (defaults.length < 3) {
        defaults = taxonomy.slice(0, 3).map((c) => c.key);
      }
      req.user.interests = defaults;
      req.user.interestsFreeText = '';
      req.user.interestsUpdatedAt = new Date();
      req.user.interestsOnboardingCompleted = true;
      await req.user.save();

      return res.json({
        ok: true,
        skipped: true,
        mappedFromFreeText: [],
        user: req.user.toSafeJSON(),
      });
    }

    if (interests !== undefined && !Array.isArray(interests)) {
      return res.status(400).json({ error: 'interests must be an array of taxonomy keys.' });
    }

    const picked = [];
    for (const rawKey of interests || []) {
      const k = String(rawKey || '').trim().toLowerCase();
      if (!k) continue;
      if (!validKeys.has(k)) {
        return res.status(400).json({
          error: `Invalid interest key "${k}".`,
          code: 'INVALID_INTEREST_KEY',
        });
      }
      if (!picked.includes(k)) picked.push(k);
    }

    if (picked.length > 5) {
      return res.status(400).json({
        error: 'Select at most 5 realms of interest.',
        code: 'TOO_MANY_INTERESTS',
      });
    }

    const cleanFreeText = sanitizeText(freeText || '', 240);
    let mappedFromFreeText = [];
    if (cleanFreeText) {
      mappedFromFreeText = await mapFreeTextToInterests(cleanFreeText, taxonomy);
      for (const mk of mappedFromFreeText) {
        if (picked.length >= 5) break;
        if (validKeys.has(mk) && !picked.includes(mk)) {
          picked.push(mk);
        }
      }
    }

    if (picked.length < 3) {
      return res.status(400).json({
        error: 'Please choose between 3 and 5 realms of interest.',
        code: 'TOO_FEW_INTERESTS',
      });
    }

    req.user.interests = picked;
    req.user.interestsFreeText = cleanFreeText;
    req.user.interestsUpdatedAt = new Date();
    req.user.interestsOnboardingCompleted = true;
    await req.user.save();

    res.json({
      ok: true,
      skipped: false,
      mappedFromFreeText,
      user: req.user.toSafeJSON(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/profile/interests/map-freetext
 * Preview helper: maps a student's free-text prompt into taxonomy keys.
 */
router.post('/interests/map-freetext', requireAuth, async (req, res) => {
  try {
    const cleanFreeText = sanitizeText(req.body?.freeText || '', 240);
    const taxonomy = await getActiveTaxonomy();
    const mappedKeys = await mapFreeTextToInterests(cleanFreeText, taxonomy);
    res.json({
      sanitizedFreeText: cleanFreeText,
      mappedKeys,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Admin/Teacher Taxonomy extension endpoints
 */
router.post('/interests/taxonomy', requireAuth, requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const rawKey = String(req.body?.key || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
    const label = sanitizeText(req.body?.label || '', 80);
    const icon = sanitizeText(req.body?.icon || '📘', 12) || '📘';
    const description = sanitizeText(req.body?.description || '', 280);
    const subtopics = Array.isArray(req.body?.subtopics)
      ? req.body.subtopics.map((s) => sanitizeText(s, 60)).filter(Boolean).slice(0, 10)
      : [];
    const keywords = Array.isArray(req.body?.keywords)
      ? req.body.keywords.map((s) => sanitizeText(s, 40).toLowerCase()).filter(Boolean).slice(0, 20)
      : [];
    const adjacentKeys = Array.isArray(req.body?.adjacentKeys)
      ? req.body.adjacentKeys.map((s) => String(s || '').trim().toLowerCase()).filter(Boolean)
      : [];

    if (!rawKey || !label) {
      return res.status(400).json({ error: 'key and label are required.' });
    }

    await getActiveTaxonomy();
    const existing = await InterestCategory.findOne({ key: rawKey });
    if (existing) {
      return res.status(409).json({ error: `Taxonomy key "${rawKey}" already exists.` });
    }

    const count = await InterestCategory.countDocuments();
    const category = await InterestCategory.create({
      key: rawKey,
      label,
      icon,
      description,
      subtopics,
      keywords,
      adjacentKeys,
      order: Number.isFinite(Number(req.body?.order)) ? Number(req.body.order) : count + 1,
      active: true,
    });

    if (typeof invalidateTaxonomyCache === 'function') invalidateTaxonomyCache();
    res.status(201).json({ category });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
