const Student = require('../models/Student');
const BusStop = require('../models/BusStop');
const Attendance = require('../models/Attendance');
const Request = require('../models/Request');
const { isValidObjectId } = require('../middleware/validateMiddleware');
const { DEFAULT_BUS_NUMBER } = require('../config/constants');
const { getTodayDateString } = require('../utils/dateUtils');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getStudents = async (req, res, next) => {
  try {
    const { search, department, year, busStopId, status } = req.query;
    const filter = { busNumber: DEFAULT_BUS_NUMBER };

    if (department && department !== 'All') filter.department = department;
    if (year && year !== 'All') filter.year = year;
    if (busStopId && busStopId !== 'All' && isValidObjectId(busStopId)) {
      filter.assignedBusStop = busStopId;
    }
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: rx }, { registerNumber: rx }, { phone: rx }, { email: rx }];
    }

    const students = await Student.find(filter)
      .select('-password')
      .populate('assignedBusStop', 'name sequence')
      .sort({ registerNumber: 1 })
      .lean();

    const today = getTodayDateString();
    const todayAttendance = await Attendance.find({
      busNumber: DEFAULT_BUS_NUMBER,
      attendanceDate: today,
    })
      .select('studentId markedAt')
      .lean();
    const presentSet = new Set(todayAttendance.map((a) => String(a.studentId)));

    const enriched = students.map((s) => ({
      ...s,
      todayStatus: presentSet.has(String(s._id)) ? 'Present' : 'Not Marked',
    }));

    res.json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

const getStudentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID.' });
    }

    const student = await Student.findById(id)
      .select('-password')
      .populate('assignedBusStop')
      .lean();

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const [attendanceHistory, requests] = await Promise.all([
      Attendance.find({ studentId: student._id })
        .sort({ attendanceDate: -1 })
        .limit(30)
        .populate('busStopId', 'name')
        .lean(),
      Request.find({ studentId: student._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('currentBusStopId', 'name')
        .populate('requestedBusStopId', 'name')
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        ...student,
        totalPresentDays: attendanceHistory.length,
        attendanceHistory,
        requests,
      },
    });
  } catch (error) {
    next(error);
  }
};

const createStudent = async (req, res, next) => {
  try {
    const {
      registerNumber,
      name,
      department,
      year,
      phone,
      parentContact,
      email,
      address,
      assignedBusStop,
      password,
    } = req.body;

    if (
      !registerNumber ||
      !name ||
      !department ||
      !year ||
      !phone ||
      !parentContact ||
      !assignedBusStop ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please fill in all required student fields including assigned bus stop and password.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Student password must be at least 6 characters long.',
      });
    }

    if (!isValidObjectId(assignedBusStop)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bus stop selected.',
      });
    }

    const stop = await BusStop.findById(assignedBusStop);
    if (!stop) {
      return res.status(404).json({
        success: false,
        message: 'Selected bus stop does not exist.',
      });
    }

    const student = await Student.create({
      registerNumber: String(registerNumber).toUpperCase().trim(),
      name: String(name).trim(),
      department: String(department).trim(),
      year: String(year).trim(),
      phone: String(phone).trim(),
      parentContact: String(parentContact).trim(),
      email: email ? String(email).toLowerCase().trim() : '',
      address: address ? String(address).trim() : '',
      busNumber: DEFAULT_BUS_NUMBER,
      assignedBusStop: stop._id,
      password: String(password),
      isActive: true,
    });

    const created = await Student.findById(student._id)
      .select('-password')
      .populate('assignedBusStop', 'name sequence')
      .lean();

    res.status(201).json({
      success: true,
      message: 'Student account created successfully.',
      data: created,
    });
  } catch (error) {
    next(error);
  }
};

const updateStudent = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID.' });
    }

    const student = await Student.findById(id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const {
      registerNumber,
      name,
      department,
      year,
      phone,
      parentContact,
      email,
      address,
      assignedBusStop,
      isActive,
    } = req.body;

    if (assignedBusStop !== undefined) {
      if (!isValidObjectId(assignedBusStop)) {
        return res.status(400).json({ success: false, message: 'Invalid bus stop selected.' });
      }
      const stop = await BusStop.findById(assignedBusStop);
      if (!stop) {
        return res.status(404).json({ success: false, message: 'Selected bus stop not found.' });
      }
      student.assignedBusStop = stop._id;
    }

    if (registerNumber !== undefined) student.registerNumber = String(registerNumber).toUpperCase().trim();
    if (name !== undefined) student.name = String(name).trim();
    if (department !== undefined) student.department = String(department).trim();
    if (year !== undefined) student.year = String(year).trim();
    if (phone !== undefined) student.phone = String(phone).trim();
    if (parentContact !== undefined) student.parentContact = String(parentContact).trim();
    if (email !== undefined) student.email = String(email).toLowerCase().trim();
    if (address !== undefined) student.address = String(address).trim();
    if (typeof isActive === 'boolean') student.isActive = isActive;

    await student.save();

    const updated = await Student.findById(student._id)
      .select('-password')
      .populate('assignedBusStop', 'name sequence')
      .lean();

    res.json({
      success: true,
      message: 'Student details updated successfully.',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

const resetStudentPassword = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID.' });
    }
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const student = await Student.findById(id).select('+password');
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    student.password = String(newPassword);
    await student.save();

    res.json({
      success: true,
      message: `Password reset successfully for ${student.name} (${student.registerNumber}).`,
    });
  } catch (error) {
    next(error);
  }
};

const toggleStudentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID.' });
    }

    const student = await Student.findById(id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    student.isActive =
      typeof req.body.isActive === 'boolean' ? req.body.isActive : !student.isActive;
    await student.save();

    res.json({
      success: true,
      message: student.isActive ? 'Student account reactivated.' : 'Student account deactivated.',
      data: { _id: student._id, isActive: student.isActive },
    });
  } catch (error) {
    next(error);
  }
};

const deleteStudent = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID.' });
    }

    const student = await Student.findById(id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    await Student.deleteOne({ _id: student._id });

    res.json({
      success: true,
      message: `Student ${student.name} (${student.registerNumber}) deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  resetStudentPassword,
  toggleStudentStatus,
  deleteStudent,
};
