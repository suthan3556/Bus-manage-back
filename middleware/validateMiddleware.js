const mongoose = require('mongoose');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const sanitizeString = (val) => (typeof val === 'string' ? val.trim() : '');

const parseOptionalNumber = (val) => {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : NaN;
};

module.exports = {
  isValidObjectId,
  sanitizeString,
  parseOptionalNumber,
};
