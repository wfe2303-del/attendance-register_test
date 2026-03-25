const fs = require('fs');
const path = require('path');
const { dataDir } = require('../config');

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function getFilePath(fileName) {
  ensureDir(dataDir);
  return path.join(dataDir, fileName);
}

function readJson(fileName, fallback) {
  const filePath = getFilePath(fileName);
  if (!fs.existsSync(filePath)) {
    return fallback;
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    console.error(`[fileStore] JSON 읽기 실패: ${fileName}`, error);
    return fallback;
  }
}

function writeJson(fileName, data) {
  const filePath = getFilePath(fileName);
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);
}

module.exports = {
  ensureDir,
  getFilePath,
  readJson,
  writeJson
};
