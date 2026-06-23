const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  seatId: { type: mongoose.Schema.Types.ObjectId, ref: 'Seat', required: true },
  plan: {
    type: String,
    enum: ['Daily', 'Monthly', 'Quarterly', 'MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY'],
    required: true,
  },
  shiftCode: {
    type: String,
    enum: ['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY'],
    default: 'MORNING',
  },
  seatType: {
    type: String,
    enum: ['FIXED', 'NON_FIXED'],
    default: 'FIXED',
  },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  amount: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['Pending', 'Active', 'Completed', 'Cancelled'],
    default: 'Pending',
    index: true,
  },
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Paid', 'Refunded'],
    default: 'Pending',
  },
  checkInTime: Date,
  checkOutTime: Date,
  cancellationReason: String,
  notes: String,
}, { timestamps: true });

const Booking = mongoose.model('Booking', bookingSchema);
module.exports = Booking;
