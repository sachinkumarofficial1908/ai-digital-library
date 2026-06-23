const mongoose = require('mongoose');

const attendanceEventSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['TIME_IN', 'BREAK_START', 'BREAK_END', 'TIME_OUT'],
    required: true,
  },
  scannedAt: { type: Date, default: Date.now },
  qrTokenId: String,
  deviceInfo: String,
  ipAddress: String,
}, { _id: false });

const attendanceSessionSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  dateKey: { type: String, required: true, index: true },
  shiftCode: {
    type: String,
    enum: ['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY'],
    default: 'MORNING',
  },
  status: {
    type: String,
    enum: ['STUDYING', 'ON_BREAK', 'CHECKED_OUT'],
    default: 'STUDYING',
    index: true,
  },
  timeIn: Date,
  timeOut: Date,
  totalBreakMinutes: { type: Number, default: 0 },
  netStudyMinutes: { type: Number, default: 0 },
  activeBreakStartedAt: Date,
  events: [attendanceEventSchema],
}, { timestamps: true });

attendanceSessionSchema.index({ studentId: 1, dateKey: 1 }, { unique: true });

const diffMinutes = (start, end) => Math.max(0, Math.round((end - start) / 60000));

attendanceSessionSchema.methods.recalculate = function () {
  const now = new Date();
  const end = this.timeOut || now;
  let breakMinutes = this.totalBreakMinutes || 0;

  if (this.activeBreakStartedAt && this.status === 'ON_BREAK') {
    breakMinutes += diffMinutes(this.activeBreakStartedAt, now);
  }

  this.netStudyMinutes = this.timeIn ? Math.max(0, diffMinutes(this.timeIn, end) - breakMinutes) : 0;
  return this;
};

module.exports = mongoose.model('AttendanceSession', attendanceSessionSchema);
