const express = require('express');
const router = express.Router();
const Seat = require('../models/Seat');
const { protect, restrictTo } = require('../middleware/auth');

// GET all seats (with filters)
router.get('/', protect, async (req, res) => {
  try {
    const { zone, isAvailable, floor } = req.query;
    const filter = { isActive: true };
    if (zone) filter.zone = zone;
    if (isAvailable !== undefined) filter.isAvailable = isAvailable === 'true';
    if (floor) filter.floor = floor;

    const seats = await Seat.find(filter).sort('seatNumber');
    res.json({ success: true, count: seats.length, data: seats });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching seats.' });
  }
});

// GET single seat
router.get('/:id', protect, async (req, res) => {
  try {
    const seat = await Seat.findById(req.params.id).populate('currentBooking');
    if (!seat) return res.status(404).json({ success: false, message: 'Seat not found.' });
    res.json({ success: true, data: seat });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching seat.' });
  }
});

// POST review
router.post('/:id/review', protect, restrictTo('student'), async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const seat = await Seat.findById(req.params.id);
    if (!seat) return res.status(404).json({ success: false, message: 'Seat not found.' });

    seat.reviews.push({ userId: req.user._id, rating, comment });
    seat.averageRating = seat.reviews.reduce((sum, r) => sum + r.rating, 0) / seat.reviews.length;
    await seat.save();
    res.json({ success: true, message: 'Review added.', data: seat });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error adding review.' });
  }
});

// Admin: Create seat
router.post('/', protect, restrictTo('admin'), async (req, res) => {
  try {
    const seat = await Seat.create(req.body);
    res.status(201).json({ success: true, data: seat });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Admin: Update seat
router.patch('/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const seat = await Seat.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    res.json({ success: true, data: seat });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
