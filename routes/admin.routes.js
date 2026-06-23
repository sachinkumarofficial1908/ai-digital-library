const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Seat = require('../models/Seat');
const Booking = require('../models/Booking');
const AttendanceSession = require('../models/AttendanceSession');
const Ebook = require('../models/Ebook');
const Offer = require('../models/Offer');
const Ticket = require('../models/Ticket');
const ContactQuery = require('../models/ContactQuery');
const LibrarySetting = require('../models/LibrarySetting');
const { protect, restrictTo } = require('../middleware/auth');
const { SHIFT_PLANS } = require('../utils/libraryConfig');
const { decryptSecret, encryptSecret } = require('../utils/secretBox');

router.use(protect, restrictTo('admin'));

router.get('/wifi', async (req, res) => {
  const settings = await LibrarySetting.findOne({ key: 'main' }).lean();
  if (settings?.wifiPassword) settings.wifiPassword = decryptSecret(settings.wifiPassword);
  res.json({ success: true, data: settings || { wifiName: '', wifiPassword: '', wifiInstructions: '' } });
});

router.put('/wifi', async (req, res) => {
  try {
    const { wifiName = '', wifiPassword = '', wifiInstructions = '' } = req.body;
    if (!wifiName.trim() || !wifiPassword.trim()) {
      return res.status(400).json({ success: false, message: 'Wi-Fi name and password are required.' });
    }
    const settings = await LibrarySetting.findOneAndUpdate(
      { key: 'main' },
      { wifiName, wifiPassword: encryptSecret(wifiPassword), wifiInstructions, updatedBy: req.user._id },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    const response = settings.toObject();
    response.wifiPassword = wifiPassword;
    res.json({ success: true, message: 'Wi-Fi details updated.', data: response });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Unable to update Wi-Fi details.' });
  }
});

router.get('/contact-queries', async (req, res) => {
  const queries = await ContactQuery.find().sort('-createdAt').limit(200);
  res.json({ success: true, data: queries });
});

router.patch('/contact-queries/:id', async (req, res) => {
  try {
    const query = await ContactQuery.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status, adminNote: req.body.adminNote },
      { new: true, runValidators: true }
    );
    if (!query) return res.status(404).json({ success: false, message: 'Query not found.' });
    res.json({ success: true, data: query });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ─── Dashboard summary ────────────────────────────────────────────────────────
router.get('/dashboard', async (req, res) => {
  try {
    const todayKey = new Date().toISOString().slice(0, 10);
    const [
      totalUsers,
      totalSeats,
      availableSeats,
      totalBookings,
      activeBookings,
      presentToday,
      onBreak,
      openTickets,
      totalEbooks,
      expiredAttending,
    ] = await Promise.all([
      User.countDocuments({ isActive: true }),
      Seat.countDocuments({ isActive: true }),
      Seat.countDocuments({ isAvailable: true }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'Active' }),
      AttendanceSession.countDocuments({ dateKey: todayKey }),
      AttendanceSession.countDocuments({ dateKey: todayKey, status: 'ON_BREAK' }),
      Ticket.countDocuments({ status: { $ne: 'RESOLVED' } }),
      Ebook.countDocuments({ isActive: true }),
      AttendanceSession.aggregate([
        { $match: { dateKey: todayKey } },
        {
          $lookup: {
            from: 'bookings',
            let: { sid: '$studentId' },
            pipeline: [
              { $match: { $expr: { $eq: ['$userId', '$$sid'] }, status: 'Active', endDate: { $lt: new Date() } } },
            ],
            as: 'expiredBookings',
          },
        },
        { $match: { expiredBookings: { $ne: [] } } },
        { $count: 'total' },
      ]),
    ]);

    const revenue = await Booking.aggregate([
      { $match: { paymentStatus: 'Paid' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);

    res.json({
      success: true,
      data: {
        totalUsers,
        totalSeats,
        availableSeats,
        occupiedSeats: totalSeats - availableSeats,
        totalBookings,
        activeBookings,
        presentToday,
        onBreak,
        openTickets,
        totalEbooks,
        expiredAttending: expiredAttending[0]?.total || 0,
        totalRevenue: revenue[0]?.total || 0,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching dashboard.' });
  }
});

router.get('/seat-map', async (req, res) => {
  try {
    const seats = await Seat.find({ isActive: true }).sort('seatNumber').lean();
    const activeBookings = await Booking.find({ status: 'Active' }).populate('seatId', 'seatNumber').lean();
    const fixedSeatCodes = new Set(activeBookings.filter((b) => b.seatType !== 'NON_FIXED').map((b) => b.seatId?.seatNumber));
    const rows = Array.from({ length: 4 }, (_, rowIndex) => ({
      row: rowIndex + 1,
      seats: Array.from({ length: 25 }, (_, seatIndex) => {
        const code = `R${rowIndex + 1}S${seatIndex + 1}`;
        const existing = seats.find((seat) => seat.seatNumber === code);
        const isFixed = fixedSeatCodes.has(code);
        return {
          code,
          id: existing?._id,
          status: !existing ? 'AVAILABLE' : isFixed ? 'FIXED_OCCUPIED' : existing.isAvailable ? 'AVAILABLE' : 'OCCUPIED',
        };
      }),
    }));

    const shiftOccupancy = SHIFT_PLANS.map((plan) => {
      const registered = activeBookings.filter((booking) =>
        booking.shiftCode === plan.code || booking.shiftCode === 'FULL_DAY' || plan.code === 'FULL_DAY'
      );
      const fixed = registered.filter((booking) => booking.seatType === 'FIXED');
      return {
        ...plan,
        registered: registered.length,
        fixed: fixed.length,
        left: Math.max(0, plan.capacity - registered.length),
      };
    });

    res.json({ success: true, data: { rows, shiftOccupancy } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching seat map.' });
  }
});

router.get('/attendance/live', async (req, res) => {
  try {
    const todayKey = new Date().toISOString().slice(0, 10);
    const sessions = await AttendanceSession.find({ dateKey: todayKey })
      .populate('studentId', 'name email phone')
      .sort('-updatedAt');
    res.json({ success: true, data: sessions.map((session) => session.recalculate()) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching live attendance.' });
  }
});

router.get('/ebooks', async (req, res) => {
  const ebooks = await Ebook.find().sort('-createdAt');
  res.json({ success: true, data: ebooks });
});

router.post('/ebooks', async (req, res) => {
  try {
    const ebook = await Ebook.create(req.body);
    res.status(201).json({ success: true, data: ebook });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.patch('/ebooks/:id', async (req, res) => {
  try {
    const ebook = await Ebook.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    res.json({ success: true, data: ebook });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/offers', async (req, res) => {
  const offers = await Offer.find().sort('-createdAt');
  res.json({ success: true, data: offers });
});

router.post('/offers', async (req, res) => {
  try {
    const offer = await Offer.create(req.body);
    res.status(201).json({ success: true, data: offer });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/tickets', async (req, res) => {
  const tickets = await Ticket.find().populate('studentId', 'name email phone').sort('-createdAt');
  res.json({ success: true, data: tickets });
});

router.patch('/tickets/:id', async (req, res) => {
  try {
    const ticket = await Ticket.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    res.json({ success: true, data: ticket });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ─── All users (paginated) ────────────────────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const users = await User.find()
      .skip((page - 1) * limit)
      .limit(limit)
      .sort('-createdAt');
    const total = await User.countDocuments();
    res.json({ success: true, total, page, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching users.' });
  }
});

// ─── All bookings (paginated) ─────────────────────────────────────────────────
router.get('/bookings', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const bookings = await Booking.find()
      .populate('userId', 'name email')
      .populate('seatId', 'seatNumber zone')
      .skip((page - 1) * limit)
      .limit(limit)
      .sort('-createdAt');
    const total = await Booking.countDocuments();
    res.json({ success: true, total, page, data: bookings });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching bookings.' });
  }
});

// ─── Toggle user active/inactive ──────────────────────────────────────────────
router.patch('/users/:id/toggle', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === 'admin') return res.status(400).json({ success: false, message: 'Cannot deactivate admin.' });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully.` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error toggling user status.' });
  }
});

// ─── Revenue analytics ────────────────────────────────────────────────────────
router.get('/revenue', async (req, res) => {
  try {
    const monthly = await Booking.aggregate([
      { $match: { paymentStatus: 'Paid' } },
      {
        $group: {
          _id: { month: { $month: '$createdAt' }, year: { $year: '$createdAt' } },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);
    res.json({ success: true, data: monthly });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error fetching revenue.' });
  }
});

module.exports = router;
