const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  let message = err.message || 'Internal Server Error';

  // Mongoose invalid ObjectId
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 400;
    message = 'Invalid record identifier provided.';
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    if (fields.includes('studentId') && fields.includes('attendanceDate')) {
      message = 'Attendance has already been marked for today.';
    } else if (fields.includes('registerNumber')) {
      message = 'A student with this register number already exists.';
    } else if (fields.includes('email')) {
      message = 'An account with this email address already exists.';
    } else if (fields.includes('name')) {
      message = 'A bus stop with this name already exists for this bus.';
    } else {
      message = 'Duplicate record already exists.';
    }
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join('. ');
  }

  if (process.env.NODE_ENV !== 'production' && statusCode >= 500) {
    console.error('[API Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};

module.exports = {
  notFound,
  errorHandler,
};
