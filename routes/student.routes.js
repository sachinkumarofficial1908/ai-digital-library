const express = require('express');
const rateLimit = require('express-rate-limit');
const AttendanceSession = require('../models/AttendanceSession');
const Booking = require('../models/Booking');
const Ebook = require('../models/Ebook');
const Offer = require('../models/Offer');
const StorageFile = require('../models/StorageFile');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const LibrarySetting = require('../models/LibrarySetting');
const { protect, restrictTo } = require('../middleware/auth');
const { LIBRARY_INFO } = require('../utils/libraryConfig');
const { decryptSecret } = require('../utils/secretBox');

const router = express.Router();

router.use(protect, restrictTo('student'));

const dateKey = (date = new Date()) => date.toISOString().slice(0, 10);
const getIp = (req) => req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress;
const wifiRevealLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many Wi-Fi verification attempts. Please wait 15 minutes.' },
});

router.get('/dashboard', async (req, res) => {
  const todayKey = dateKey();
  const [activeBooking, todaySession, recentSessions, offers, storageFiles, tickets, ebooks] = await Promise.all([
    Booking.findOne({ userId: req.user._id, status: 'Active' }).populate('seatId', 'seatNumber zone floor').sort('-createdAt'),
    AttendanceSession.findOne({ studentId: req.user._id, dateKey: todayKey }),
    AttendanceSession.find({ studentId: req.user._id }).sort('-dateKey').limit(7),
    Offer.find({ audience: 'STUDENT_RENEWAL', isActive: true }).sort('-createdAt').limit(2),
    StorageFile.find({ studentId: req.user._id }).sort('-updatedAt').limit(5),
    Ticket.find({ studentId: req.user._id }).sort('-createdAt').limit(5),
    Ebook.find({ isActive: true }).sort('-createdAt').limit(4),
  ]);

  const attendance = todaySession ? todaySession.recalculate() : null;
  const weeklyMinutes = recentSessions.reduce((sum, session) => sum + (session.recalculate().netStudyMinutes || 0), 0);
  const storageUsedBytes = storageFiles.reduce((sum, file) => sum + file.sizeBytes, 0);

  res.json({
    success: true,
    data: {
      activeSubscription: activeBooking,
      attendance,
      weeklyMinutes,
      storage: {
        usedBytes: storageUsedBytes,
        limitBytes: LIBRARY_INFO.storageLimitBytes,
        files: storageFiles,
      },
      offers,
      tickets,
      ebooks,
    },
  });
});

router.post('/wifi/reveal', wifiRevealLimiter, async (req, res) => {
  try {
    if (!req.body.password) {
      return res.status(400).json({ success: false, message: 'Enter your account password.' });
    }

    const [student, activeSubscription, settings] = await Promise.all([
      User.findById(req.user._id).select('+password'),
      Booking.findOne({ userId: req.user._id, status: 'Active', endDate: { $gte: new Date() } }),
      LibrarySetting.findOne({ key: 'main' }),
    ]);

    if (!activeSubscription) {
      return res.status(403).json({ success: false, message: 'Wi-Fi access is available only with an active subscription.' });
    }
    if (!student || !(await student.correctPassword(req.body.password))) {
      return res.status(401).json({ success: false, message: 'Your account password is incorrect.' });
    }
    if (!settings?.wifiPassword) {
      return res.status(404).json({ success: false, message: 'Wi-Fi details have not been published yet.' });
    }

    res.json({
      success: true,
      data: {
        wifiName: settings.wifiName,
        wifiPassword: decryptSecret(settings.wifiPassword),
        instructions: settings.wifiInstructions,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Unable to verify Wi-Fi access.' });
  }
});

router.post('/attendance/scan', async (req, res) => {
  const { action, shiftCode = 'MORNING', qrTokenId = 'office-qr' } = req.body;
  const allowed = ['TIME_IN', 'BREAK_START', 'BREAK_END', 'TIME_OUT'];
  if (!allowed.includes(action)) {
    return res.status(400).json({ success: false, message: 'Invalid attendance action.' });
  }

  const now = new Date();
  let session = await AttendanceSession.findOne({ studentId: req.user._id, dateKey: dateKey(now) });

  if (!session) {
    if (action !== 'TIME_IN') {
      return res.status(400).json({ success: false, message: 'Please scan Time In before breaks or checkout.' });
    }
    session = await AttendanceSession.create({
      studentId: req.user._id,
      dateKey: dateKey(now),
      shiftCode,
      timeIn: now,
      status: 'STUDYING',
      events: [{ type: action, scannedAt: now, qrTokenId, deviceInfo: req.headers['user-agent'], ipAddress: getIp(req) }],
    });
    return res.status(201).json({ success: true, data: session.recalculate() });
  }

  if (action === 'TIME_IN') {
    return res.status(400).json({ success: false, message: 'You are already checked in today.' });
  }
  if (action === 'BREAK_START' && session.status !== 'STUDYING') {
    return res.status(400).json({ success: false, message: 'Break can start only while studying.' });
  }
  if (action === 'BREAK_END' && session.status !== 'ON_BREAK') {
    return res.status(400).json({ success: false, message: 'No active break found.' });
  }
  if (action === 'TIME_OUT' && session.status === 'CHECKED_OUT') {
    return res.status(400).json({ success: false, message: 'You are already checked out.' });
  }

  if (action === 'BREAK_START') {
    session.status = 'ON_BREAK';
    session.activeBreakStartedAt = now;
  }

  if (action === 'BREAK_END') {
    session.totalBreakMinutes += Math.max(0, Math.round((now - session.activeBreakStartedAt) / 60000));
    session.activeBreakStartedAt = undefined;
    session.status = 'STUDYING';
  }

  if (action === 'TIME_OUT') {
    if (session.status === 'ON_BREAK' && session.activeBreakStartedAt) {
      session.totalBreakMinutes += Math.max(0, Math.round((now - session.activeBreakStartedAt) / 60000));
      session.activeBreakStartedAt = undefined;
    }
    session.status = 'CHECKED_OUT';
    session.timeOut = now;
  }

  session.events.push({ type: action, scannedAt: now, qrTokenId, deviceInfo: req.headers['user-agent'], ipAddress: getIp(req) });
  await session.recalculate().save();
  res.json({ success: true, data: session });
});

router.get('/ebooks', async (req, res) => {
  const ebooks = await Ebook.find({ isActive: true }).sort('-createdAt');
  res.json({ success: true, data: ebooks });
});

router.get('/storage', async (req, res) => {
  const files = await StorageFile.find({ studentId: req.user._id }).sort('-updatedAt');
  const usedBytes = files.reduce((sum, file) => sum + file.sizeBytes, 0);
  res.json({ success: true, data: { usedBytes, limitBytes: LIBRARY_INFO.storageLimitBytes, files } });
});

router.post('/storage/sync', async (req, res) => {
  const { name, type = 'note', sizeBytes = 0, storageKey } = req.body;
  const files = await StorageFile.find({ studentId: req.user._id });
  const usedBytes = files.reduce((sum, file) => sum + file.sizeBytes, 0);

  if (usedBytes + Number(sizeBytes) > LIBRARY_INFO.storageLimitBytes) {
    return res.status(400).json({ success: false, message: '256 MB backup quota exceeded.' });
  }

  const file = await StorageFile.create({ studentId: req.user._id, name, type, sizeBytes, storageKey });
  res.status(201).json({ success: true, data: file });
});

router.get('/tickets', async (req, res) => {
  const tickets = await Ticket.find({ studentId: req.user._id }).sort('-createdAt');
  res.json({ success: true, data: tickets });
});

router.post('/tickets', async (req, res) => {
  const { type, subject, message, priority } = req.body;
  if (!subject || !message) {
    return res.status(400).json({ success: false, message: 'Subject and message are required.' });
  }
  const ticket = await Ticket.create({ studentId: req.user._id, type, subject, message, priority });
  res.status(201).json({ success: true, data: ticket });
});

module.exports = router;
