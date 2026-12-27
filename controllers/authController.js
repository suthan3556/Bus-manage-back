const Admin = require('../models/Admin');
const Student = require('../models/Student');
const { generateToken } = require('../utils/tokenUtils');

const adminLogin = async (req, res, next) => {
  try {
    const email = (req.body.email || '').toLowerCase().trim();
    const password = req.body.password || '';

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const admin = await Admin.findOne({ email }).select('+password');
    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid admin email or password.',
      });
    }

    const isMatch = await admin.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid admin email or password.',
      });
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = generateToken({ id: admin._id, role: 'admin' });

    res.json({
      success: true,
      token,
      user: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        designation: admin.designation,
        role: 'admin',
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

const studentLogin = async (req, res, next) => {
  try {
    const registerNumber = (req.body.registerNumber || '').toUpperCase().trim();
    const password = req.body.password || '';

    if (!registerNumber || !password) {
      return res.status(400).json({
        success: false,
        message: 'Register number and password are required.',
      });
    }

    const student = await Student.findOne({ registerNumber })
      .select('+password')
      .populate('assignedBusStop');

    if (!student) {
      return res.status(401).json({
        success: false,
        message: 'Invalid register number or password.',
      });
    }

    if (!student.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your bus account is currently inactive. Please contact the Transport Admin.',
      });
    }

    const isMatch = await student.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid register number or password.',
      });
    }

    student.lastLoginAt = new Date();
    await student.save();

    const token = generateToken({
      id: student._id,
      role: 'student',
      busNumber: student.busNumber,
    });

    res.json({
      success: true,
      token,
      user: {
        _id: student._id,
        registerNumber: student.registerNumber,
        name: student.name,
        department: student.department,
        year: student.year,
        phone: student.phone,
        parentContact: student.parentContact,
        email: student.email,
        address: student.address,
        busNumber: student.busNumber,
        assignedBusStop: student.assignedBusStop,
        isActive: student.isActive,
        role: 'student',
        lastLoginAt: student.lastLoginAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res) => {
  res.json({
    success: true,
    role: req.userRole,
    user: req.user,
  });
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const Model = req.userRole === 'admin' ? Admin : Student;
    const account = await Model.findById(req.user._id).select('+password');
    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Account not found.',
      });
    }

    const isMatch = await account.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    account.password = newPassword;
    await account.save();

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  adminLogin,
  studentLogin,
  getMe,
  changePassword,
};
