const Attendance = require('../models/Attendance');
const BusStop = require('../models/BusStop');
const Student = require('../models/Student');
const { getTodayDateString } = require('../utils/dateUtils');

const markStudentAttendance = async ({ studentId }) => {
  const student = await Student.findById(studentId).populate('assignedBusStop');
  if (!student || !student.isActive) {
    const err = new Error('Active student record not found.');
    err.statusCode = 403;
    throw err;
  }

  const busStop = student.assignedBusStop
    ? await BusStop.findById(student.assignedBusStop._id)
    : null;

  if (!busStop || !busStop.isActive) {
    const err = new Error(
      'No active bus stop is assigned to your account. Please contact the Transport Admin.'
    );
    err.statusCode = 400;
    throw err;
  }

  const today = getTodayDateString();
  const existing = await Attendance.findOne({
    studentId: student._id,
    attendanceDate: today,
  });

  if (existing) {
    const err = new Error('Attendance has already been marked for today.');
    err.statusCode = 409;
    err.meta = {
      code: 'ALREADY_MARKED',
      attendance: existing,
    };
    throw err;
  }

  const record = await Attendance.create({
    studentId: student._id,
    registerNumber: student.registerNumber,
    busNumber: student.busNumber,
    busStopId: busStop._id,
    attendanceStatus: 'Present',
    attendanceDate: today,
    markedAt: new Date(),
  });

  const populated = await Attendance.findById(record._id)
    .populate('busStopId', 'name sequence')
    .lean();

  return populated;
};

module.exports = {
  markStudentAttendance,
};
