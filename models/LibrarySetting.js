const mongoose = require('mongoose');

const librarySettingSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'main' },
  wifiName: { type: String, trim: true, default: '' },
  wifiPassword: { type: String, trim: true, default: '' },
  wifiInstructions: { type: String, trim: true, maxlength: 300, default: '' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('LibrarySetting', librarySettingSchema);
