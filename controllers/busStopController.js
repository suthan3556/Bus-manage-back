const BusStop = require('../models/BusStop');
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const { isValidObjectId } = require('../middleware/validateMiddleware');
const { DEFAULT_BUS_NUMBER } = require('../config/constants');
const { getTodayDateString } = require('../utils/dateUtils');

const getBusStops = async (req, res, next) => {
  try {
    const today = getTodayDateString();
    const [stops, studentAgg, todayAttendanceAgg] = await Promise.all([
      BusStop.find({ busNumber: DEFAULT_BUS_NUMBER }).sort({ sequence: 1 }).lean(),
      Student.aggregate([
        { $match: { busNumber: DEFAULT_BUS_NUMBER, isActive: true } },
        { $group: { _id: '$assignedBusStop', count: { $sum: 1 } } },
      ]),
      Attendance.aggregate([
        { $match: { busNumber: DEFAULT_BUS_NUMBER, attendanceDate: today } },
        { $group: { _id: '$busStopId', count: { $sum: 1 } } },
      ]),
    ]);

    const studentCountMap = new Map(studentAgg.map((i) => [String(i._id), i.count]));
    const presentCountMap = new Map(todayAttendanceAgg.map((i) => [String(i._id), i.count]));

    const enriched = stops.map((stop) => {
      const id = String(stop._id);
      const assignedStudentCount = studentCountMap.get(id) || 0;
      const todayPresentCount = presentCountMap.get(id) || 0;
      return {
        ...stop,
        assignedStudentCount,
        todayPresentCount,
      };
    });

    res.json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

const createBusStop = async (req, res, next) => {
  try {
    const { name, sequence, landmark, pickupTime } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Stop name is required.' });
    }

    const maxStop = await BusStop.findOne({ busNumber: DEFAULT_BUS_NUMBER })
      .sort({ sequence: -1 })
      .lean();
    const stopSequence =
      sequence !== undefined && Number(sequence) >= 1
        ? Math.floor(Number(sequence))
        : (maxStop?.sequence || 0) + 1;

    const stop = await BusStop.create({
      name: String(name).trim(),
      busNumber: DEFAULT_BUS_NUMBER,
      sequence: stopSequence,
      landmark: landmark ? String(landmark).trim() : '',
      pickupTime: pickupTime ? String(pickupTime).trim() : '',
      isActive: true,
    });

    res.status(201).json({
      success: true,
      message: 'Bus stop created successfully.',
      data: stop,
    });
  } catch (error) {
    next(error);
  }
};

const updateBusStop = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid bus stop ID.' });
    }

    const stop = await BusStop.findById(id);
    if (!stop) {
      return res.status(404).json({ success: false, message: 'Bus stop not found.' });
    }

    const { name, sequence, landmark, pickupTime, isActive } = req.body;

    if (name !== undefined && String(name).trim()) stop.name = String(name).trim();
    if (landmark !== undefined) stop.landmark = String(landmark).trim();
    if (pickupTime !== undefined) stop.pickupTime = String(pickupTime).trim();
    if (typeof isActive === 'boolean') stop.isActive = isActive;

    if (sequence !== undefined) {
      const seq = Number(sequence);
      if (!Number.isFinite(seq) || seq < 1) {
        return res.status(400).json({
          success: false,
          message: 'Stop sequence must be a positive integer.',
        });
      }
      stop.sequence = Math.floor(seq);
    }

    await stop.save();

    res.json({
      success: true,
      message: `Bus stop "${stop.name}" updated successfully.`,
      data: stop,
    });
  } catch (error) {
    next(error);
  }
};

const deleteBusStop = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid bus stop ID.' });
    }

    const assignedCount = await Student.countDocuments({ assignedBusStop: id });
    if (assignedCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete this stop because ${assignedCount} student(s) are currently assigned to it.`,
      });
    }

    const stop = await BusStop.findByIdAndDelete(id);
    if (!stop) {
      return res.status(404).json({ success: false, message: 'Bus stop not found.' });
    }

    res.json({
      success: true,
      message: `Bus stop "${stop.name}" deleted.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getBusStops,
  createBusStop,
  updateBusStop,
  deleteBusStop,
};
