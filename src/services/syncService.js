const cron = require('node-cron');
const { getSettings } = require('./settingsService');
const { startRun, finishRun } = require('./syncRunService');
const { downloadPaymentCsv } = require('./playwrightDownloader');
const { parseCsvFile } = require('./csvParser');
const { upsertPayments } = require('./paymentService');

let currentTask = null;
let isRunning = false;

function validateCron(expression) {
  return cron.validate(expression);
}

async function runSync(trigger = 'manual') {
  if (isRunning) {
    throw new Error('이미 동기화가 실행 중입니다. 잠시 후 다시 시도하세요.');
  }

  isRunning = true;
  const run = startRun({ trigger });

  try {
    const settings = getSettings();
    const downloadInfo = await downloadPaymentCsv(settings);
    const normalizedRows = parseCsvFile(downloadInfo.filePath, {
      sourceType: 'auto_csv',
      sourceFile: downloadInfo.fileName
    });
    const summary = upsertPayments(normalizedRows);

    finishRun(run.id, {
      status: 'success',
      downloadedFile: downloadInfo.fileName,
      importedCount: summary.insertedCount,
      updatedCount: summary.updatedCount
    });

    return {
      runId: run.id,
      downloadInfo,
      ...summary
    };
  } catch (error) {
    finishRun(run.id, {
      status: 'failed',
      errorMessage: error.message
    });
    throw error;
  } finally {
    isRunning = false;
  }
}

function startScheduler() {
  const settings = getSettings();
  const expression = settings.syncCron;

  if (!validateCron(expression)) {
    console.warn(`[scheduler] 잘못된 cron 표현식: ${expression}`);
    return null;
  }

  if (currentTask) {
    currentTask.stop();
    currentTask.destroy();
    currentTask = null;
  }

  currentTask = cron.schedule(expression, async () => {
    try {
      await runSync('cron');
      console.log('[scheduler] 자동 동기화 완료');
    } catch (error) {
      console.error('[scheduler] 자동 동기화 실패', error.message);
    }
  });

  return currentTask;
}

function restartScheduler() {
  return startScheduler();
}

function getSchedulerStatus() {
  return {
    running: Boolean(currentTask),
    isSyncing: isRunning,
    cron: getSettings().syncCron
  };
}

module.exports = {
  validateCron,
  runSync,
  startScheduler,
  restartScheduler,
  getSchedulerStatus
};
