'use strict';

const mongoose = require('mongoose');

const videoPermissionSchema = new mongoose.Schema(
  {
    video: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiscoverVideo',
      required: true,
      unique: true,
    },
    sourceType: {
      type: String,
      required: true,
      enum: ['youtube', 'creator', 'licensed', 'lingrow', 'institution'],
    },
    permissionVerified: { type: Boolean, required: true, default: false },
    embedAllowed: { type: Boolean, required: true, default: false },
    shortFormVerified: { type: Boolean, required: true, default: false },
    shortFormVerificationMethod: {
      type: String,
      required: true,
      enum: [
        'youtube_shorts_probe_and_dimensions',
        'youtube_data_api_duration_embed',
        'youtube_data_api_trusted_channel_vertical_duration',
        'creator_submission_vertical_declaration',
        'lingrow_studio_vertical_asset',
        'institution_uploaded_vertical_asset',
        'licensed_partner_short_form_feed',
        'unverified',
      ],
      default: 'unverified',
    },
    evidence: { type: mongoose.Schema.Types.Mixed, default: {} },
    licenseType: {
      type: String,
      enum: ['youtube_standard_embed', 'creator_grant', 'partner_license', 'lingrow_owned', 'institution_owned'],
      required: true,
    },
    licenseExpiresAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: Date.now },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DiscoverVideoPermission', videoPermissionSchema);
