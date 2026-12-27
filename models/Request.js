const mongoose = require('mongoose');
const { REQUEST_TYPES } = require('../config/constants');

const requestSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student ID is required'],
    },
    registerNumber: {
      type: String,
      required: true,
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
    requestType: {
      type: String,
      enum: REQUEST_TYPES,
      required: [true, 'Request type is required'],
    },
    currentBusStopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusStop',
      default: null,
    },
    requestedBusStopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusStop',
      default: null,
    },
    subject: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    reason: {
      type: String,
      required: [true, 'Reason is required'],
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected'],
      default: 'Pending',
    },
    adminRemarks: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

requestSchema.index({ studentId: 1, createdAt: -1 });
requestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Request', requestSchema);
