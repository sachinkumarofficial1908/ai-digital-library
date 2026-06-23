const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const Seat = require('../models/Seat');
const { protect, restrictTo } = require('../middleware/auth');
const { SHIFT_PLANS } = require('../utils/libraryConfig');

const PLAN_PRICES = { Daily: 30, Monthly: 500, Quarterly: 1200 };
const PLAN_DAYS = { Daily: 1, Monthly: 30, Quarterly: 90 };

// Create booking
router.post('/', protect, restrictTo('student'), async (req, res) => {
  try {
    const { seatId, plan, startDate, shiftCode, seatType = 'FIXED' } = req.body;

    const existingBooking = await Booking.findOne({
      userId: req.user._id,
      status: 'Active',
      endDate: { $gte: new Date() },
    }).populate('seatId', 'seatNumber');

    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: `You already have an active booking${existingBooking.seatId?.seatNumber ? ` for seat ${existingBooking.seatId.seatNumber}` : ''}. One student account can hold only one seat at a time.`,
      });
    }

    const seat = await Seat.findById(seatId);
    if (!seat || !seat.isAvailable) {
      return res.status(400).json({ success: false, message: 'Seat is not available.' });
    }

    const portalPlan = SHIFT_PLANS.find((item) => item.code === (shiftCode || plan));
    const start = new Date(startDate || Date.now());
    const end = new Date(start);
    end.setDate(end.getDate() + (PLAN_DAYS[plan] || 30));
    const amount = portalPlan
      ? (seatType === 'FIXED' ? portalPlan.fixedSeatPrice : portalPlan.nonFixedSeatPrice)
      : PLAN_PRICES[plan];

    const booking = await Booking.create({
      userId: req.user._id,
      seatId,
      plan: portalPlan?.code || plan,
      shiftCode: portalPlan?.code || shiftCode || 'MORNING',
      seatType,
      startDate: start,
      endDate: end,
      amount,
      status: 'Active',
      paymentStatus: 'Pending',
    });

    await Seat.findByIdAndUpdate(seatId, { isAvailable: false, currentBooking: booking._id });
    res.status(201).json({ success: true, data: booking });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Get my bookings
router.get('/my', protect, restrictTo('student'), async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user._id })
      .populate('seatId', 'seatNumber zone floor')
      .sort('-createdAt');
    res.json({ success: true, data: bookings });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching bookings.' });
  }
});

// Get single booking
router.get('/:id', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('seatId userId');
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });

    if (booking.userId._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }
    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching booking.' });
  }
});

// Cancel booking
router.patch('/:id/cancel', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });

    if (booking.userId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    booking.status = 'Cancelled';
    booking.cancellationReason = req.body.reason;
    await booking.save();
    await Seat.findByIdAndUpdate(booking.seatId, { isAvailable: true, currentBooking: null });

    res.json({ success: true, message: 'Booking cancelled.', data: booking });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error cancelling booking.' });
  }
});

module.exports = router;
