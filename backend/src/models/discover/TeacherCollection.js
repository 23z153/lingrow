'use strict';

const mongoose = require('mongoose');

const teacherCollectionSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', maxlength: 400 },
    targetClass: { type: String, required: true, trim: true, maxlength: 40 },
    topicSlugs: [{ type: String, lowercase: true, trim: true }],
    videoIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'DiscoverVideo' }],
    assignedVocabulary: [{ type: String, trim: true }],
    comprehensionPrompt: { type: String, default: '', maxlength: 400 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

teacherCollectionSchema.index({ targetClass: 1, isActive: 1 });

module.exports = mongoose.model('DiscoverTeacherCollection', teacherCollectionSchema);
