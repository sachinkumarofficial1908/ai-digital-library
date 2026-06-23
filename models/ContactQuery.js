const mongoose = require('mongoose');

const contactQuerySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
  phone: { type: String, trim: true, maxlength: 20 },
  subject: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 1500 },
  status: { type: String, enum: ['NEW', 'IN_REVIEW', 'RESOLVED'], default: 'NEW', index: true },
  adminNote: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

module.exports = mongoose.model('ContactQuery', contactQuerySchema);
