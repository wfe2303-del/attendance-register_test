const express = require('express');
const { appLoginId, appLoginPassword } = require('../config');

const router = express.Router();

router.get('/me', (req, res) => {
  res.json({
    authenticated: Boolean(req.session?.authenticated),
    userId: req.session?.userId || null
  });
});

router.post('/login', (req, res) => {
  const { id, password } = req.body || {};
  if (id === appLoginId && password === appLoginPassword) {
    req.session.authenticated = true;
    req.session.userId = id;
    return res.json({ ok: true });
  }

  return res.status(401).json({ message: '아이디 또는 비밀번호가 올바르지 않습니다.' });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

module.exports = router;
