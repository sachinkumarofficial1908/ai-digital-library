const mongoose = require('mongoose');

const storageFileSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, default: 'note' },
  sizeBytes: { type: Number, required: true, min: 0 },
  storageKey: String,
  lastSyncedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model('StorageFile', storageFileSchema);
