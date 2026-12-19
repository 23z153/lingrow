'use strict';

const mongoose = require('mongoose');

const interestSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9-]+$/,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    group: {
      type: String,
      required: true,
      enum: ['Technology', 'Programming', 'Science', 'Business', 'Other Interests'],
      index: true,
    },
    description: { type: String, default: '', maxlength: 240 },
    icon: { type: String, default: 'bi-stars' },
    keywords: [{ type: String, trim: true, lowercase: true }],
    isActive: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

interestSchema.index({ group: 1, isActive: 1, order: 1 });

module.exports = mongoose.model('DiscoverInterest', interestSchema);
