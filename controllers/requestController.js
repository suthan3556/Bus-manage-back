const Request = require('../models/Request');
const Student = require('../models/Student');
const BusStop = require('../models/BusStop');
const { isValidObjectId } = require('../middleware/validateMiddleware');
const { REQUEST_TYPES, DEFAULT_BUS_NUMBER } = require('../config/constants');

/**
 * Student endpoint: Submit a new request
 */
const createRequest = async (req, res, next) => {
  try {
    const { requestType, requestedBusStopId, subject, reason } = req.body;

    if (!requestType || !REQUEST_TYPES.includes(requestType)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid request type.',
      });
    }

    if (!reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a reason for your request.',
      });
    }

    const student = await Student.findById(req.user._id).populate('assignedBusStop');
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    let targetStop = null;
    if (requestType === 'Bus Stop Change') {
      if (!requestedBusStopId || !isValidObjectId(requestedBusStopId)) {
        return res.status(400).json({
          success: false,
          message: 'Please select the new bus stop you want to change to.',
        });
      }
      targetStop = await BusStop.findById(requestedBusStopId);
      if (!targetStop || !targetStop.isActive) {
        return res.status(404).json({
          success: false,
          message: 'Requested bus stop was not found.',
        });
      }
      if (String(targetStop._id) === String(student.assignedBusStop?._id || student.assignedBusStop)) {
        return res.status(400).json({
          success: false,
          message: 'You are already assigned to this bus stop.',
        });
      }
    } else if (requestedBusStopId && isValidObjectId(requestedBusStopId)) {
      targetStop = await BusStop.findById(requestedBusStopId);
    }

    const newRequest = await Request.create({
      studentId: student._id,
      registerNumber: student.registerNumber,
      busNumber: student.busNumber,
      requestType,
      currentBusStopId: student.assignedBusStop?._id || student.assignedBusStop || null,
      requestedBusStopId: targetStop ? targetStop._id : null,
      subject: subject ? String(subject).trim() : requestType,
      reason: String(reason).trim(),
      status: 'Pending',
    });

    const populated = await Request.findById(newRequest._id)
      .populate('currentBusStopId', 'name')
      .populate('requestedBusStopId', 'name')
      .lean();

    res.status(201).json({
      success: true,
      message: 'Your request has been submitted to the Transport Admin.',
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Student endpoint: View own request history
 */
const getMyRequests = async (req, res, next) => {
  try {
    const requests = await Request.find({ studentId: req.user._id })
      .populate('currentBusStopId', 'name')
      .populate('requestedBusStopId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin endpoint: View all requests
 */
const getAllRequests = async (req, res, next) => {
  try {
    const { status, requestType, search } = req.query;
    const filter = { busNumber: DEFAULT_BUS_NUMBER };

    if (status && status !== 'All') filter.status = status;
    if (requestType && requestType !== 'All') filter.requestType = requestType;

    let requests = await Request.find(filter)
      .populate('studentId', 'name registerNumber department year phone assignedBusStop isActive')
      .populate('currentBusStopId', 'name sequence')
      .populate('requestedBusStopId', 'name sequence')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      requests = requests.filter(
        (r) =>
          (r.registerNumber || '').toLowerCase().includes(q) ||
          (r.studentId?.name || '').toLowerCase().includes(q) ||
          (r.reason || '').toLowerCase().includes(q) ||
          (r.requestType || '').toLowerCase().includes(q)
      );
    }

    const [pendingCount, approvedCount, rejectedCount] = await Promise.all([
      Request.countDocuments({ busNumber: DEFAULT_BUS_NUMBER, status: 'Pending' }),
      Request.countDocuments({ busNumber: DEFAULT_BUS_NUMBER, status: 'Approved' }),
      Request.countDocuments({ busNumber: DEFAULT_BUS_NUMBER, status: 'Rejected' }),
    ]);

    res.json({
      success: true,
      counts: { pendingCount, approvedCount, rejectedCount },
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin endpoint: Approve or Reject a request.
 * Approving a "Bus Stop Change" request automatically updates the student's assignedBusStop.
 */
const reviewRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, adminRemarks, deactivateOnLeave } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID.' });
    }
    if (!['Approved', 'Rejected'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be either "Approved" or "Rejected".',
      });
    }

    const request = await Request.findById(id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    if (request.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: `This request has already been ${request.status.toLowerCase()}.`,
      });
    }

    let sideEffectMessage = '';

    if (action === 'Approved') {
      const student = await Student.findById(request.studentId);
      if (student) {
        if (request.requestType === 'Bus Stop Change' && request.requestedBusStopId) {
          const newStop = await BusStop.findById(request.requestedBusStopId);
          if (!newStop || !newStop.isActive) {
            return res.status(400).json({
              success: false,
              message: 'Requested bus stop is no longer active or available.',
            });
          }
          student.assignedBusStop = newStop._id;
          await student.save();
          sideEffectMessage = ` Student's assigned bus stop has been updated to ${newStop.name}.`;
        } else if (request.requestType === 'Bus Join') {
          student.isActive = true;
          if (request.requestedBusStopId) {
            const joinStop = await BusStop.findById(request.requestedBusStopId);
            if (joinStop && joinStop.isActive) {
              student.assignedBusStop = joinStop._id;
            }
          }
          await student.save();
          sideEffectMessage = ' Student bus membership is set to Active.';
        } else if (request.requestType === 'Bus Leave' && deactivateOnLeave) {
          student.isActive = false;
          await student.save();
          sideEffectMessage = ' Student account has been deactivated.';
        }
      }
    }

    request.status = action;
    request.adminRemarks = adminRemarks ? String(adminRemarks).trim() : '';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    await request.save();

    const updated = await Request.findById(request._id)
      .populate('studentId', 'name registerNumber department year assignedBusStop isActive')
      .populate('currentBusStopId', 'name')
      .populate('requestedBusStopId', 'name')
      .populate('reviewedBy', 'name email')
      .lean();

    res.json({
      success: true,
      message: `Request ${action.toLowerCase()} successfully.${sideEffectMessage}`,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRequest,
  getMyRequests,
  getAllRequests,
  reviewRequest,
};
