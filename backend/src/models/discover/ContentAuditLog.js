'use strict';

const mongoose = require('mongoose');

const contentAuditLogSchema = new mongoose.Schema(
  {
    // Null for system (automated pipeline) actions.
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorRole: { type: String, enum: ['admin', 'teacher', 'system'], required: true },
    action: {
      type: String,
      required: true,
      enum: [
        'VIDEO_CREATED',
        'VIDEO_APPROVED',
        'VIDEO_REJECTED',
        'VIDEO_NEEDS_REVIEW',
        'PERMISSION_UPDATED',
        'SOURCE_UPDATED',
        'INTEREST_CREATED',
        'INTEREST_UPDATED',
        'REPORT_RESOLVED',
        'INGESTION_RUN',
        'AUTO_PUBLISHED',
        'AUTO_APPROVED',
        'VIDEO_QUARANTINED',
        'CHANNEL_POLLED',
      ],
    },
    targetType: {
      type: String,
      required: true,
      enum: ['Video', 'VideoSource', 'Interest', 'ContentReport', 'IngestionJob'],
    },
    targetId: { type: String, required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

contentAuditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

module.exports = mongoose.model('DiscoverContentAuditLog', contentAuditLogSchema);
