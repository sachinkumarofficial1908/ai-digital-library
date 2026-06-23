const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  audience: { type: String, enum: ['PUBLIC', 'STUDENT_RENEWAL'], default: 'PUBLIC', index: true },
  discountLabel: { type: String, default: 'Limited time' },
  startsAt: Date,
  endsAt: Date,
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

module.exports = mongoose.model('Offer', offerSchema);
