const escapeCsvValue = (value) => {
  if (value === null || value === undefined) return '';
  const str = String(value);
  // Prevent CSV formula injection
  const safeStr = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safeStr)) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
};

const buildCsv = (headers, rows) => {
  const headerLine = headers.map((h) => escapeCsvValue(h.label)).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvValue(typeof h.accessor === 'function' ? h.accessor(row) : row[h.key])).join(',')
  );
  return [headerLine, ...dataLines].join('\r\n');
};

module.exports = {
  escapeCsvValue,
  buildCsv,
};
