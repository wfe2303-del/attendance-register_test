const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { requireAuth } = require('../middleware/auth');
const { getPublicSettings, saveSettings } = require('../services/settingsService');
const { getPayments, addManualCashPayment, upsertPayments } = require('../services/paymentService');
const { getRuns } = require('../services/syncRunService');
const { parseCsvFile } = require('../services/csvParser');
const { runSync, restartScheduler, getSchedulerStatus, validateCron } = require('../services/syncService');
const { downloadsDir } = require('../config');
const { ensureDir } = require('../lib/fileStore');

const uploadDir = path.join(downloadsDir, 'uploads');
ensureDir(uploadDir);

const router = express.Router();
const upload = multer({ dest: uploadDir });

router.use(requireAuth);

router.get('/settings', (req, res) => {
  res.json(getPublicSettings());
});

router.post('/settings', (req, res) => {
  const payload = { ...req.body };

  if (payload.syncCron && !validateCron(payload.syncCron)) {
    return res.status(400).json({ message: 'Cron 표현식이 올바르지 않습니다.' });
  }

  const saved = saveSettings(payload);
  restartScheduler();
  res.json({ ok: true, settings: saved });
});

router.get('/scheduler', (req, res) => {
  res.json(getSchedulerStatus());
});

router.post('/sync/now', async (req, res) => {
  try {
    const result = await runSync('manual');
    res.json({ ok: true, result });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/payments', (req, res) => {
  const { q = '', sourceType = '' } = req.query;
  const keyword = String(q).trim().toLowerCase();
  const items = getPayments().filter((item) => {
    const matchesKeyword = !keyword
      || [item.buyerName, item.phone, item.lectureName, item.memo, item.status]
        .some((value) => String(value || '').toLowerCase().includes(keyword));

    const matchesSourceType = !sourceType || item.sourceType === sourceType;
    return matchesKeyword && matchesSourceType;
  });

  res.json({ items, count: items.length });
});

router.get('/runs', (req, res) => {
  res.json({ items: getRuns() });
});

router.post('/cash/manual', (req, res) => {
  try {
    const summary = addManualCashPayment(req.body || {});
    res.json({ ok: true, summary });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.post('/cash/csv', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: '업로드된 파일이 없습니다.' });
    }

    const rows = parseCsvFile(req.file.path, {
      sourceType: 'cash_manual',
      sourceFile: req.file.originalname || req.file.filename
    });
    const summary = upsertPayments(rows);

    return res.json({ ok: true, summary });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  } finally {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
  }
});

router.get('/export/payments.csv', (req, res) => {
  const items = getPayments();
  const headers = ['buyerName', 'phone', 'lectureName', 'paymentAmount', 'refundAmount', 'paymentDate', 'refundDate', 'status', 'sourceType', 'memo'];
  const rows = [headers.join(',')];

  for (const item of items) {
    rows.push(headers.map((key) => {
      const value = item[key] ?? '';
      const escaped = String(value).replace(/"/g, '""');
      return `"${escaped}"`;
    }).join(','));
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="payments-export.csv"');
  res.send(`\uFEFF${rows.join('\n')}`);
});

module.exports = router;
