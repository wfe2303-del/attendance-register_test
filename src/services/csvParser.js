const fs = require('fs');
const Papa = require('papaparse');
const { normalizePaymentRow } = require('./paymentService');

function parseCsvFile(filePath, meta = {}) {
  const text = fs.readFileSync(filePath, 'utf8');
  const parsed = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false,
    transformHeader(header) {
      return String(header || '').trim();
    }
  });

  if (parsed.errors?.length) {
    const message = parsed.errors.map((error) => error.message).join(' | ');
    throw new Error(`CSV 파싱 오류: ${message}`);
  }

  return parsed.data.map((row) => normalizePaymentRow(row, meta));
}

module.exports = {
  parseCsvFile
};
