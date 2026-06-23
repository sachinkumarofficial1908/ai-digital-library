const mongoose = require('mongoose');

const seatSchema = new mongoose.Schema({
  seatNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  zone: {
    type: String,
    enum: ['Boys', 'Girls', 'Common'],
    required: true,
  },
  floor: { type: Number, default: 1 },
  isAvailable: { type: Boolean, default: true },
  isActive: { type: Boolean, default: true },
  amenities: {
    hasCharging: { type: Boolean, default: true },
    hasLocker: { type: Boolean, default: false },
    hasWindowView: { type: Boolean, default: false },
  },
  currentBooking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
  totalBookings: { type: Number, default: 0 },
  averageRating: { type: Number, default: 0, min: 0, max: 5 },
  reviews: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rating: { type: Number, min: 1, max: 5 },
    comment: String,
    createdAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

const Seat = mongoose.model('Seat', seatSchema);
module.exports = Seat;
