const crypto = require('crypto');

function nowIso() {
  return new Date().toISOString();
}

function safeTrim(value) {
  return String(value ?? '').trim();
}

function normalizePhone(value) {
  return safeTrim(value).replace(/[^0-9]/g, '');
}

function maskSecret(value) {
  if (!value) return '';
  if (String(value).length <= 2) return '*'.repeat(String(value).length);
  return `${String(value).slice(0, 2)}${'*'.repeat(Math.max(2, String(value).length - 2))}`;
}

function makeHash(input) {
  return crypto.createHash('sha256').update(String(input)).digest('hex');
}

function normalizeAmount(value) {
  const cleaned = safeTrim(value).replace(/[^0-9.-]/g, '');
  return cleaned === '' ? 0 : Number(cleaned);
}

function csvDateOrEmpty(value) {
  return safeTrim(value);
}

module.exports = {
  nowIso,
  safeTrim,
  normalizePhone,
  maskSecret,
  makeHash,
  normalizeAmount,
  csvDateOrEmpty
};
