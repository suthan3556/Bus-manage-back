const DEFAULT_BUS_NUMBER = process.env.BUS_NUMBER || 'E46';

const DEFAULT_BUS_STOPS = [
  { name: 'PARAPALAYAM', sequence: 1 },
  { name: 'ELLAKADAI', sequence: 2 },
  { name: 'MANKARADU', sequence: 3 },
  { name: 'MODAKURICHI', sequence: 4 },
  { name: '46-PUDUR', sequence: 5 },
  { name: 'AANAKALPALAYAM', sequence: 6 },
  { name: 'ERODE COLONY', sequence: 7 },
];

const ATTENDANCE_STATUS = {
  PRESENT: 'Present',
  NOT_MARKED: 'Not Marked',
};

const REQUEST_TYPES = [
  'Bus Stop Change',
  'Bus Join',
  'Bus Leave',
  'Other',
];

const REQUEST_STATUS = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

const DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT', 'AI&DS', 'MBA', 'MCA', 'Other'];
const YEARS = ['I Year', 'II Year', 'III Year', 'IV Year'];

module.exports = {
  DEFAULT_BUS_NUMBER,
  DEFAULT_BUS_STOPS,
  ATTENDANCE_STATUS,
  REQUEST_TYPES,
  REQUEST_STATUS,
  DEPARTMENTS,
  YEARS,
};
