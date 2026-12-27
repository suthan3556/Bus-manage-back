const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'global',
    },
    collegeName: {
      type: String,
      trim: true,
      default: 'VCET College',
    },
    busNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'E46',
    },
    academicYear: {
      type: String,
      trim: true,
      default: '2026-2027',
    },
    attendanceWindowStart: {
      type: String,
      default: '00:00',
    },
    attendanceWindowEnd: {
      type: String,
      default: '23:59',
    },
    notifications: {
      emailAlerts: { type: Boolean, default: true },
      newRequestAlert: { type: Boolean, default: true },
      attendanceSummaryAlert: { type: Boolean, default: false },
      stopChangeAlert: { type: Boolean, default: true },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
