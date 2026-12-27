require('dotenv').config();
const mongoose = require('mongoose');
const Admin = require('../models/Admin');
const Bus = require('../models/Bus');
const BusStop = require('../models/BusStop');
const Settings = require('../models/Settings');
const { DEFAULT_BUS_NUMBER, DEFAULT_BUS_STOPS } = require('../config/constants');

const seedDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/vcet_bus_attendance';
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB: ${mongoUri}`);

  // 1. Default Admin Account (idempotent)
  const adminEmail = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@vcet.edu').toLowerCase().trim();
  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@123';
  const adminName = process.env.DEFAULT_ADMIN_NAME || 'Transport Administrator';

  let admin = await Admin.findOne({ email: adminEmail });
  if (!admin) {
    admin = await Admin.create({
      name: adminName,
      email: adminEmail,
      password: adminPassword,
      phone: process.env.DEFAULT_ADMIN_PHONE || '',
      designation: 'Bus Transport Administrator',
    });
    console.log(`Created default admin: ${adminEmail}`);
  } else {
    console.log(`Admin already exists: ${adminEmail} (preserved)`);
  }

  // 2. Default Bus E46 (idempotent)
  let bus = await Bus.findOne({ busNumber: DEFAULT_BUS_NUMBER });
  if (!bus) {
    bus = await Bus.create({
      busNumber: DEFAULT_BUS_NUMBER,
      collegeName: 'VCET College',
      routeName: 'PARAPALAYAM - ELLAKADAI - MANKARADU - MODAKURICHI - 46-PUDUR - AANAKALPALAYAM - ERODE COLONY',
      capacity: 60,
      departureTime: '07:30 AM',
      returnTime: '04:45 PM',
      status: 'Active',
    });
    console.log(`Created default bus: ${DEFAULT_BUS_NUMBER}`);
  } else {
    console.log(`Bus ${DEFAULT_BUS_NUMBER} already exists (preserved)`);
  }

  // 3. Five Default Bus Stops
  for (const stop of DEFAULT_BUS_STOPS) {
    const existingStop = await BusStop.findOne({
      busNumber: DEFAULT_BUS_NUMBER,
      name: stop.name,
    });
    if (!existingStop) {
      await BusStop.create({
        name: stop.name,
        busNumber: DEFAULT_BUS_NUMBER,
        sequence: stop.sequence,
        isActive: true,
      });
      console.log(`Created default bus stop: ${stop.sequence}. ${stop.name}`);
    } else {
      console.log(`Bus stop already exists: ${stop.name} (preserved)`);
    }
  }

  // 4. Default Global Settings (idempotent)
  let settings = await Settings.findOne({ key: 'global' });
  if (!settings) {
    settings = await Settings.create({
      key: 'global',
      collegeName: 'VCET College',
      busNumber: DEFAULT_BUS_NUMBER,
      academicYear: '2026-2027',
      updatedBy: admin._id,
    });
    console.log('Created default global settings');
  } else {
    console.log('Global settings already exist (preserved)');
  }

  // Note: No fake students are seeded. Admin adds actual students from the portal.
  console.log('Seed completed cleanly (no sample student records created).');
  await mongoose.disconnect();
};

seedDatabase().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
