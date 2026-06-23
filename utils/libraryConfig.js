const SHIFT_PLANS = [
  {
    code: 'MORNING',
    name: 'Morning Focus',
    time: '6 AM to 12 Noon',
    nonFixedSeatPrice: 600,
    fixedSeatPrice: 800,
    capacity: 100,
  },
  {
    code: 'AFTERNOON',
    name: 'Afternoon Focus',
    time: '12 Noon to 6 PM',
    nonFixedSeatPrice: 600,
    fixedSeatPrice: 800,
    capacity: 100,
  },
  {
    code: 'EVENING',
    name: 'Evening Focus',
    time: '6 PM to 12 Night',
    nonFixedSeatPrice: 600,
    fixedSeatPrice: 800,
    capacity: 100,
  },
  {
    code: 'FULL_DAY',
    name: 'Full Day Scholar',
    time: '6 AM to 12 Night',
    nonFixedSeatPrice: 1600,
    fixedSeatPrice: 2200,
    capacity: 100,
  },
];

const LIBRARY_INFO = {
  name: 'AI Digital Library',
  address: 'Haulipar Mehdauri Rasoolabad, Teliyerganj, Allahabad - 211004',
  supportPhone: '0532-7968284',
  storageLimitBytes: 256 * 1024 * 1024,
};

module.exports = { SHIFT_PLANS, LIBRARY_INFO };
