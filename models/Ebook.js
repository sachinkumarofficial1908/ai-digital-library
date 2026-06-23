const mongoose = require('mongoose');

const ebookSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  author: { type: String, default: 'AI Digital Library' },
  category: {
    type: String,
    enum: ['JEE', 'NEET', 'UPSC', 'Banking', 'Railway', 'SSC', 'Board', 'General', 'Other'],
    default: 'General',
    index: true,
  },
  description: { type: String, maxlength: 600 },
  price: { type: Number, default: 0, min: 0 },
  coverUrl: String,
  fileUrl: String,
  isActive: { type: Boolean, default: true, index: true },
  accessType: { type: String, enum: ['FREE', 'PAID'], default: 'FREE' },
}, { timestamps: true });

module.exports = mongoose.model('Ebook', ebookSchema);
