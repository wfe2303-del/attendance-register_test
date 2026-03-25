const { readJson, writeJson } = require('../lib/fileStore');
const { makeHash, normalizePhone, normalizeAmount, safeTrim, csvDateOrEmpty, nowIso } = require('../lib/helpers');

const FILE_NAME = 'payments.json';

function getPayments() {
  const rows = readJson(FILE_NAME, []);
  return Array.isArray(rows)
    ? rows.sort((a, b) => String(b.paymentDate || '').localeCompare(String(a.paymentDate || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    : [];
}

function savePayments(rows) {
  writeJson(FILE_NAME, rows);
}

function detectField(row, aliases) {
  const entries = Object.entries(row || {});
  const normalizedEntries = entries.map(([key, value]) => [String(key).replace(/\s+/g, '').toLowerCase(), value]);

  for (const alias of aliases) {
    const target = alias.replace(/\s+/g, '').toLowerCase();
    const matched = normalizedEntries.find(([key]) => key === target);
    if (matched) return matched[1];
  }

  return '';
}

function normalizePaymentRow(row, meta = {}) {
  const buyerName = safeTrim(detectField(row, ['구매자', '이름', '회원명', '수강생', '주문자']));
  const phone = normalizePhone(detectField(row, ['전화번호', '휴대폰', '휴대폰번호', '연락처', '핸드폰']));
  const lectureName = safeTrim(detectField(row, ['강의명', '상품명', '클래스명', '강좌명']));
  const paymentAmount = normalizeAmount(detectField(row, ['결제금액', '결제액', '매출액', '실결제금액', '금액']));
  const refundAmount = normalizeAmount(detectField(row, ['환불금액', '취소금액', '부분환불금액']));
  const paymentDate = csvDateOrEmpty(detectField(row, ['결제일', '결제일시', '주문일', '등록일']));
  const refundDate = csvDateOrEmpty(detectField(row, ['환불일', '환불일시', '취소일']));
  const status = safeTrim(detectField(row, ['상태', '결제상태', '수강여부', '비고'])) || (refundAmount > 0 || refundDate ? '환불자' : '수강생');
  const orderId = safeTrim(detectField(row, ['주문번호', '주문id', '주문ID', 'orderid', '결제번호', '거래번호']));
  const memo = safeTrim(detectField(row, ['비고', '메모', '참고사항']));

  const uniqueKey = orderId
    ? `order:${orderId}`
    : `hash:${makeHash([buyerName, phone, lectureName, paymentAmount, paymentDate, refundAmount, refundDate, meta.sourceType || 'auto_csv'].join('|'))}`;

  return {
    uniqueKey,
    orderId,
    buyerName,
    phone,
    lectureName,
    paymentAmount,
    refundAmount,
    paymentDate,
    refundDate,
    status,
    sourceType: meta.sourceType || 'auto_csv',
    sourceFile: meta.sourceFile || '',
    memo,
    raw: row,
    createdAt: meta.createdAt || nowIso(),
    updatedAt: nowIso()
  };
}

function upsertPayments(normalizedRows) {
  const current = getPayments();
  const byKey = new Map(current.map((item) => [item.uniqueKey, item]));

  let insertedCount = 0;
  let updatedCount = 0;

  for (const row of normalizedRows) {
    const existing = byKey.get(row.uniqueKey);
    if (!existing) {
      byKey.set(row.uniqueKey, row);
      insertedCount += 1;
      continue;
    }

    byKey.set(row.uniqueKey, {
      ...existing,
      ...row,
      createdAt: existing.createdAt,
      updatedAt: nowIso()
    });
    updatedCount += 1;
  }

  const nextRows = Array.from(byKey.values());
  savePayments(nextRows);

  return {
    insertedCount,
    updatedCount,
    totalCount: nextRows.length
  };
}

function addManualCashPayment(payload) {
  const normalized = normalizePaymentRow({
    구매자: payload.buyerName,
    전화번호: payload.phone,
    강의명: payload.lectureName,
    결제금액: payload.paymentAmount,
    결제일: payload.paymentDate,
    비고: payload.memo || '현금 수동등록',
    상태: payload.status || '수강생'
  }, {
    sourceType: 'cash_manual',
    sourceFile: 'manual-form'
  });

  return upsertPayments([normalized]);
}

module.exports = {
  getPayments,
  normalizePaymentRow,
  upsertPayments,
  addManualCashPayment
};
