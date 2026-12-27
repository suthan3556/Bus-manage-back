const mongoose = require('mongoose');

const busStopSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Bus stop name is required'],
      trim: true,
      maxlength: 100,
    },
    busNumber: {
      type: String,
      required: true,
      default: 'E46',
      uppercase: true,
      trim: true,
    },
    sequence: {
      type: Number,
      required: [true, 'Stop sequence is required'],
      min: 1,
    },
    landmark: {
      type: String,
      trim: true,
      default: '',
    },
    pickupTime: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

busStopSchema.index({ busNumber: 1, name: 1 }, { unique: true });
busStopSchema.index({ busNumber: 1, sequence: 1 });

module.exports = mongoose.model('BusStop', busStopSchema);
