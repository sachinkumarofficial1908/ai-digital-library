const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// Update profile
router.patch('/me', protect, async (req, res) => {
  try {
    const allowedFields = ['name', 'phone', 'examCategory', 'profilePhoto'];
    const updates = {};
    allowedFields.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ success: true, data: user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Delete account
router.delete('/me', protect, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { isActive: false });
    res.json({ success: true, message: 'Account deactivated successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Error deactivating account.' });
  }
});

module.exports = router;
