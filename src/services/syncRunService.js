const { readJson, writeJson } = require('../lib/fileStore');
const { nowIso, makeHash } = require('../lib/helpers');

const FILE_NAME = 'sync-runs.json';

function getRuns() {
  const runs = readJson(FILE_NAME, []);
  return Array.isArray(runs) ? runs.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt))) : [];
}

function startRun(meta = {}) {
  const runs = getRuns();
  const run = {
    id: makeHash(`${nowIso()}-${Math.random()}`),
    startedAt: nowIso(),
    endedAt: null,
    status: 'running',
    importedCount: 0,
    updatedCount: 0,
    downloadedFile: null,
    errorMessage: null,
    trigger: meta.trigger || 'manual'
  };
  runs.unshift(run);
  writeJson(FILE_NAME, runs);
  return run;
}

function finishRun(runId, patch) {
  const runs = getRuns();
  const index = runs.findIndex((run) => run.id === runId);
  if (index < 0) return null;

  runs[index] = {
    ...runs[index],
    ...patch,
    endedAt: nowIso()
  };

  writeJson(FILE_NAME, runs);
  return runs[index];
}

module.exports = {
  getRuns,
  startRun,
  finishRun
};
