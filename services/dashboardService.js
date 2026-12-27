const Student = require('../models/Student');
const BusStop = require('../models/BusStop');
const Attendance = require('../models/Attendance');
const Request = require('../models/Request');
const Bus = require('../models/Bus');
const { getTodayDateString } = require('../utils/dateUtils');
const { DEFAULT_BUS_NUMBER } = require('../config/constants');

const getAdminDashboardData = async (dateInput) => {
  const date = dateInput || getTodayDateString();
  const busNumber = DEFAULT_BUS_NUMBER;

  const [bus, totalStudents, activeStudents, stops, todayAttendance, pendingRequestsCount, recentAttendance, recentRequests] =
    await Promise.all([
      Bus.findOne({ busNumber }).lean(),
      Student.countDocuments({ busNumber }),
      Student.countDocuments({ busNumber, isActive: true }),
      BusStop.find({ busNumber }).sort({ sequence: 1 }).lean(),
      Attendance.find({ busNumber, attendanceDate: date }).lean(),
      Request.countDocuments({ busNumber, status: 'Pending' }),
      Attendance.find({ busNumber })
        .sort({ markedAt: -1 })
        .limit(8)
        .populate('studentId', 'name registerNumber department year')
        .populate('busStopId', 'name sequence')
        .lean(),
      Request.find({ busNumber })
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('studentId', 'name registerNumber department year')
        .populate('currentBusStopId', 'name')
        .populate('requestedBusStopId', 'name')
        .lean(),
    ]);

  // Student counts grouped by stop (active students)
  const studentCountsAgg = await Student.aggregate([
    { $match: { busNumber, isActive: true } },
    { $group: { _id: '$assignedBusStop', count: { $sum: 1 } } },
  ]);
  const studentCountMap = new Map(
    studentCountsAgg.map((item) => [String(item._id), item.count])
  );

  // Attendance counts grouped by stop for the selected date
  const presentMap = new Map();
  const presentStudentIds = new Set();
  for (const record of todayAttendance) {
    const sid = String(record.studentId);
    presentStudentIds.add(sid);
    const stopKey = String(record.busStopId);
    presentMap.set(stopKey, (presentMap.get(stopKey) || 0) + 1);
  }

  const todayPresent = presentStudentIds.size;
  const notMarked = Math.max(activeStudents - todayPresent, 0);
  const attendancePercentage =
    activeStudents > 0 ? Math.round((todayPresent / activeStudents) * 1000) / 10 : 0;

  const stopWise = stops.map((stop) => {
    const stopId = String(stop._id);
    const studentCount = studentCountMap.get(stopId) || 0;
    const presentCount = presentMap.get(stopId) || 0;
    const notMarkedCount = Math.max(studentCount - presentCount, 0);
    const percentage =
      studentCount > 0 ? Math.round((presentCount / studentCount) * 1000) / 10 : 0;
    return {
      _id: stop._id,
      name: stop.name,
      sequence: stop.sequence,
      studentCount,
      presentCount,
      notMarkedCount,
      percentage,
    };
  });

  return {
    date,
    busNumber,
    bus,
    stats: {
      totalStudents,
      activeStudents,
      todayPresent,
      notMarked,
      attendancePercentage,
      pendingRequestsCount,
    },
    stopWise,
    recentAttendance,
    recentRequests,
  };
};

const getStudentDashboardData = async (studentId) => {
  const today = getTodayDateString();
  const student = await Student.findById(studentId)
    .select('-password')
    .populate('assignedBusStop')
    .lean();

  if (!student) {
    const err = new Error('Student record not found.');
    err.statusCode = 404;
    throw err;
  }

  const [bus, todayRecord, totalPresentDays, busDistinctDays, recentHistory, pendingRequests] =
    await Promise.all([
      Bus.findOne({ busNumber: student.busNumber }).lean(),
      Attendance.findOne({ studentId: student._id, attendanceDate: today })
        .populate('busStopId', 'name sequence')
        .lean(),
      Attendance.countDocuments({ studentId: student._id, attendanceStatus: 'Present' }),
      Attendance.distinct('attendanceDate', { busNumber: student.busNumber }),
      Attendance.find({ studentId: student._id })
        .sort({ attendanceDate: -1, markedAt: -1 })
        .limit(10)
        .populate('busStopId', 'name sequence')
        .lean(),
      Request.countDocuments({ studentId: student._id, status: 'Pending' }),
    ]);

  // Calculate attendance percentage against total operational bus days recorded on this bus (min 1 if student has marked)
  const totalOperationalDays = Math.max(busDistinctDays.length, totalPresentDays);
  const attendancePercentage =
    totalOperationalDays > 0
      ? Math.round((totalPresentDays / totalOperationalDays) * 1000) / 10
      : 0;

  return {
    today,
    student,
    bus,
    todayStatus: todayRecord ? 'Present' : 'Not Marked',
    todayAttendance: todayRecord,
    stats: {
      totalPresentDays,
      totalOperationalDays,
      attendancePercentage,
      pendingRequests,
    },
    recentHistory,
  };
};

module.exports = {
  getAdminDashboardData,
  getStudentDashboardData,
};
