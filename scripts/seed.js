/**
 * Seed Script — creates admin user + sample seats
 * Run: node scripts/seed.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Seat = require('../models/Seat');

const ADMIN = {
  name: 'Library Admin',
  email: 'admin@ailibrary.com',
  password: 'Admin@123456',
  role: 'admin',
  isEmailVerified: true,
};

const SEAT_ZONES = ['Boys', 'Girls', 'Common'];
const generateSeats = () => {
  const seats = [];
  let n = 1;
  for (const zone of SEAT_ZONES) {
    const prefix = zone[0]; // B, G, C
    const count = zone === 'Common' ? 10 : 15;
    for (let i = 1; i <= count; i++) {
      seats.push({
        seatNumber: `${prefix}-${String(i).padStart(2, '0')}`,
        zone,
        floor: i <= 10 ? 1 : 2,
        isAvailable: true,
        amenities: {
          hasCharging: n % 2 === 0,
          hasLocker: n % 5 === 0,
          hasWindowView: n % 7 === 0,
        },
      });
      n++;
    }
  }
  return seats;
};

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Admin user
    const existing = await User.findOne({ email: ADMIN.email });
    if (existing) {
      console.log('ℹ️  Admin already exists:', ADMIN.email);
    } else {
      await User.create(ADMIN);
      console.log('✅ Admin user created:', ADMIN.email, '/ password:', ADMIN.password);
    }

    // Seats
    const seatCount = await Seat.countDocuments();
    if (seatCount > 0) {
      console.log(`ℹ️  ${seatCount} seats already exist, skipping seat seed.`);
    } else {
      const seats = generateSeats();
      await Seat.insertMany(seats);
      console.log(`✅ ${seats.length} seats created (Boys: 15, Girls: 15, Common: 10)`);
    }

    console.log('\n🎉 Seeding complete!');
    console.log('   Admin Login → Email:', ADMIN.email, '| Password:', ADMIN.password);
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed error:', err.message);
    process.exit(1);
  }
}

seed();
