const Admin = require('../models/Admin');
const Student = require('../models/Student');
const { verifyToken } = require('../utils/tokenUtils');

const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }
  return null;
};

const protect = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.id || !decoded.role) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
      });
    }

    if (decoded.role === 'admin') {
      const admin = await Admin.findById(decoded.id).select('-password');
      if (!admin) {
        return res.status(401).json({
          success: false,
          message: 'Admin account no longer exists.',
        });
      }
      req.user = admin;
      req.userRole = 'admin';
      return next();
    }

    if (decoded.role === 'student') {
      const student = await Student.findById(decoded.id)
        .select('-password')
        .populate('assignedBusStop');
      if (!student) {
        return res.status(401).json({
          success: false,
          message: 'Student account no longer exists.',
        });
      }
      if (!student.isActive) {
        return res.status(403).json({
          success: false,
          message: 'Your student bus account is inactive. Please contact the Transport Admin.',
        });
      }
      req.user = student;
      req.userRole = 'student';
      return next();
    }

    return res.status(401).json({
      success: false,
      message: 'Unrecognized account role.',
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message:
        error.name === 'TokenExpiredError'
          ? 'Session expired. Please log in again.'
          : 'Invalid or expired authentication token.',
    });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.userRole !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Administrator privileges required.',
    });
  }
  return next();
};

const requireStudent = (req, res, next) => {
  if (req.userRole !== 'student') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Student account required.',
    });
  }
  return next();
};

module.exports = {
  protect,
  requireAdmin,
  requireStudent,
};
