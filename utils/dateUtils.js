const getAppTimezone = () => process.env.APP_TIMEZONE || 'Asia/Kolkata';

/**
 * Returns YYYY-MM-DD in the configured college timezone (defaults to Asia/Kolkata).
 */
const getTodayDateString = (date = new Date()) => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: getAppTimezone(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

const isValidDateString = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

module.exports = {
  getAppTimezone,
  getTodayDateString,
  isValidDateString,
};
