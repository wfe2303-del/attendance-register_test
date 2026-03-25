const path = require('path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const downloadsDir = path.join(dataDir, 'downloads');

module.exports = {
  rootDir,
  dataDir,
  downloadsDir,
  port: Number(process.env.PORT || 3100),
  sessionSecret: process.env.SESSION_SECRET || 'change_me_in_env',
  appLoginId: process.env.APP_LOGIN_ID || 'admin',
  appLoginPassword: process.env.APP_LOGIN_PASSWORD || '1234',
  defaultCron: process.env.DEFAULT_CRON || '0 * * * *',
  headless: String(process.env.HEADLESS || 'true').toLowerCase() !== 'false'
};
