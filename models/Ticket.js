const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: {
    type: String,
    enum: ['SUPPORT', 'GRIEVANCE', 'BOOK_REQUEST', 'SEAT_CHANGE', 'FACILITY'],
    default: 'SUPPORT',
    index: true,
  },
  subject: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  status: { type: String, enum: ['OPEN', 'IN_REVIEW', 'RESOLVED'], default: 'OPEN', index: true },
  priority: { type: String, enum: ['LOW', 'NORMAL', 'HIGH'], default: 'NORMAL' },
  adminReply: String,
}, { timestamps: true });

module.exports = mongoose.model('Ticket', ticketSchema);
