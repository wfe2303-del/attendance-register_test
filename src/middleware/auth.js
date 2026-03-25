function requireAuth(req, res, next) {
  if (req.session?.authenticated) {
    return next();
  }

  return res.status(401).json({ message: '로그인이 필요합니다.' });
}

module.exports = {
  requireAuth
};
