const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Student = require('../models/Student');

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error('JWT_SECRET must be configured with at least 16 characters');
  }
  return secret;
};

const generateToken = (user, role) => {
  return jwt.sign(
    {
      id: user._id.toString(),
      role,
    },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    }
  );
};

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token missing.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.',
      });
    }

    if (!decoded || !decoded.id || !decoded.role) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token payload.',
      });
    }

    if (decoded.role === 'admin') {
      const admin = await Admin.findById(decoded.id);
      if (!admin) {
        return res.status(401).json({
          success: false,
          message: 'Admin account not found or no longer active.',
        });
      }
      req.user = admin;
      req.userRole = 'admin';
      return next();
    }

    if (decoded.role === 'student') {
      const student = await Student.findById(decoded.id).populate('assignedStopId');
      if (!student) {
        return res.status(401).json({
          success: false,
          message: 'Student account not found.',
        });
      }
      req.user = student;
      req.userRole = 'student';
      return next();
    }

    return res.status(401).json({
      success: false,
      message: 'Unauthorized role.',
    });
  } catch (error) {
    return next(error);
  }
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.userRole !== 'admin' || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin privileges required.',
    });
  }
  return next();
};

const requireStudent = (req, res, next) => {
  if (!req.user || req.userRole !== 'student' || req.user.role !== 'student') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Student account required.',
    });
  }
  return next();
};

module.exports = {
  generateToken,
  protect,
  requireAdmin,
  requireStudent,
};
