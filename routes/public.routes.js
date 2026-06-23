const express = require('express');
const Offer = require('../models/Offer');
const Ebook = require('../models/Ebook');
const ContactQuery = require('../models/ContactQuery');
const { SHIFT_PLANS, LIBRARY_INFO } = require('../utils/libraryConfig');

const router = express.Router();

router.get('/portal', async (req, res) => {
  const now = new Date();
  const [offers, ebooks] = await Promise.all([
    Offer.find({
      audience: 'PUBLIC',
      isActive: true,
      $or: [{ endsAt: { $exists: false } }, { endsAt: null }, { endsAt: { $gte: now } }],
    }).sort('-createdAt').limit(3),
    Ebook.find({ isActive: true }).sort('-createdAt').limit(4).select('title category price accessType coverUrl'),
  ]);

  res.json({
    success: true,
    data: {
      library: LIBRARY_INFO,
      plans: SHIFT_PLANS,
      offers,
      ebooks,
      features: [
        'Air-conditioned silent study halls',
        'Soundproof, well-lit focus environment',
        'High-speed Wi-Fi and digital study material',
        'QR attendance with break tracking',
        'Fixed and non-fixed seat subscriptions',
      ],
    },
  });
});

router.post('/contact-queries', async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;
    if (!name || !email || !subject || !message) {
      return res.status(400).json({ success: false, message: 'Name, email, subject, and message are required.' });
    }
    const query = await ContactQuery.create({ name, email, phone, subject, message });
    res.status(201).json({ success: true, message: 'Your query has been sent. We will contact you shortly.', data: { id: query._id } });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Unable to send your query.' });
  }
});

module.exports = router;
