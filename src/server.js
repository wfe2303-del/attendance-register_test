const path = require('path');
const express = require('express');
const session = require('express-session');
const { port, sessionSecret, rootDir } = require('./config');
const authRoutes = require('./routes/authRoutes');
const apiRoutes = require('./routes/apiRoutes');
const { ensureDir } = require('./lib/fileStore');
const { downloadsDir } = require('./config');
const { startScheduler } = require('./services/syncService');

ensureDir(downloadsDir);

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax'
  }
}));

app.use('/auth', authRoutes);
app.use('/api', apiRoutes);
app.use('/assets', express.static(path.join(rootDir, 'public')));

app.get('/', (req, res) => {
  if (req.session?.authenticated) {
    return res.sendFile(path.join(rootDir, 'public', 'app.html'));
  }
  return res.sendFile(path.join(rootDir, 'public', 'login.html'));
});

app.get('/app', (req, res) => {
  if (!req.session?.authenticated) {
    return res.redirect('/');
  }
  return res.sendFile(path.join(rootDir, 'public', 'app.html'));
});

app.listen(port, () => {
  startScheduler();
  console.log(`ClassAround payment sync demo listening on http://localhost:${port}`);
});
