const { readJson, writeJson } = require('../lib/fileStore');
const { defaultCron } = require('../config');
const { maskSecret } = require('../lib/helpers');

const FILE_NAME = 'settings.json';

function defaultSettings() {
  return {
    targetBaseUrl: 'https://admin.classaround.kr/',
    targetLoginId: '',
    targetLoginPassword: '',
    syncCron: defaultCron,
    headless: true,
    lastUpdatedAt: null
  };
}

function getSettings() {
  return { ...defaultSettings(), ...readJson(FILE_NAME, {}) };
}

function getPublicSettings() {
  const settings = getSettings();
  return {
    ...settings,
    targetLoginPassword: maskSecret(settings.targetLoginPassword),
    hasTargetPassword: Boolean(settings.targetLoginPassword)
  };
}

function saveSettings(input) {
  const current = getSettings();
  const merged = {
    ...current,
    ...input,
    targetBaseUrl: input.targetBaseUrl ?? current.targetBaseUrl,
    targetLoginId: input.targetLoginId ?? current.targetLoginId,
    targetLoginPassword: input.targetLoginPassword === '__KEEP__'
      ? current.targetLoginPassword
      : (input.targetLoginPassword ?? current.targetLoginPassword),
    syncCron: input.syncCron ?? current.syncCron,
    headless: typeof input.headless === 'boolean' ? input.headless : current.headless,
    lastUpdatedAt: new Date().toISOString()
  };

  writeJson(FILE_NAME, merged);
  return merged;
}

module.exports = {
  getSettings,
  getPublicSettings,
  saveSettings
};
