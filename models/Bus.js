const mongoose = require('mongoose');

const busSchema = new mongoose.Schema(
  {
    busNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      default: 'E46',
    },
    collegeName: {
      type: String,
      trim: true,
      default: 'VCET College',
    },
    registrationNumber: {
      type: String,
      trim: true,
      default: '',
    },
    routeName: {
      type: String,
      trim: true,
      default: 'PARAPALAYAM - ELLAKADAI - MANKARADU - MODAKURICHI - 46-PUDUR - AANAKALPALAYAM - ERODE COLONY',
    },
    capacity: {
      type: Number,
      default: 60,
      min: 1,
      max: 200,
    },
    driverName: {
      type: String,
      trim: true,
      default: '',
    },
    driverPhone: {
      type: String,
      trim: true,
      default: '',
    },
    driverLicense: {
      type: String,
      trim: true,
      default: '',
    },
    departureTime: {
      type: String,
      trim: true,
      default: '07:30 AM',
    },
    returnTime: {
      type: String,
      trim: true,
      default: '04:45 PM',
    },
    status: {
      type: String,
      enum: ['Active', 'Maintenance', 'Inactive'],
      default: 'Active',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bus', busSchema);
