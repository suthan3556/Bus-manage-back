const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student ID is required'],
    },
    registerNumber: {
      type: String,
      required: [true, 'Register number is required'],
      uppercase: true,
      trim: true,
    },
    busNumber: {
      type: String,
      required: true,
      default: 'E46',
      uppercase: true,
      trim: true,
    },
    busStopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusStop',
      required: [true, 'Bus stop ID is required'],
    },
    attendanceStatus: {
      type: String,
      enum: ['Present'],
      default: 'Present',
      required: true,
    },
    attendanceDate: {
      type: String,
      required: [true, 'Attendance date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Attendance date must be in YYYY-MM-DD format'],
    },
    markedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate attendance records per student per calendar date
attendanceSchema.index({ studentId: 1, attendanceDate: 1 }, { unique: true });
attendanceSchema.index({ attendanceDate: 1, busStopId: 1 });
attendanceSchema.index({ busNumber: 1, attendanceDate: 1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
