const EARTH_RADIUS_METERS = 6371000;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Calculates great-circle distance in meters between two GPS coordinates
 * using the Haversine formula.
 */
const calculateHaversineDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const deltaPhi = toRadians(lat2 - lat1);
  const deltaLambda = toRadians(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = EARTH_RADIUS_METERS * c;

  return Math.round(distance * 100) / 100;
};

const isValidLatitude = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= -90 && value <= 90;

const isValidLongitude = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= -180 && value <= 180;

const isValidRadius = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 10 && value <= 5000;

const parseCoordinate = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
};

module.exports = {
  calculateHaversineDistanceMeters,
  isValidLatitude,
  isValidLongitude,
  isValidRadius,
  parseCoordinate,
};
