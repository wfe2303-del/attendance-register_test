const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const selectors = require('../config/selectors.json');
const { downloadsDir, headless: envHeadless } = require('../config');
const { ensureDir } = require('../lib/fileStore');

async function clickFirstVisible(page, candidates, timeout = 4000) {
  let lastError = null;

  for (const candidate of candidates) {
    try {
      const locator = page.locator(candidate).first();
      await locator.waitFor({ state: 'visible', timeout });
      await locator.click({ timeout });
      return candidate;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error(`클릭 가능한 셀렉터를 찾지 못했습니다: ${candidates.join(', ')}`);
}

async function fillFirstVisible(page, candidates, value, timeout = 4000) {
  let lastError = null;

  for (const candidate of candidates) {
    try {
      const locator = page.locator(candidate).first();
      await locator.waitFor({ state: 'visible', timeout });
      await locator.fill(value, { timeout });
      return candidate;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error(`입력 가능한 셀렉터를 찾지 못했습니다: ${candidates.join(', ')}`);
}

async function downloadPaymentCsv(settings) {
  ensureDir(downloadsDir);

  if (!settings.targetBaseUrl || !settings.targetLoginId || !settings.targetLoginPassword) {
    throw new Error('대상 사이트 URL/ID/PW 설정이 비어 있습니다. 설정 화면에서 먼저 저장하세요.');
  }

  const browser = await chromium.launch({ headless: settings.headless ?? envHeadless });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();

  try {
    await page.goto(settings.targetBaseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

    await fillFirstVisible(page, selectors.login.id, settings.targetLoginId);
    await fillFirstVisible(page, selectors.login.password, settings.targetLoginPassword);
    await clickFirstVisible(page, selectors.login.submit);

    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});

    await clickFirstVisible(page, selectors.menu.paymentGroup, 6000);
    await clickFirstVisible(page, selectors.menu.paymentHistory, 6000);

    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});

    const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
    await clickFirstVisible(page, selectors.menu.csvExport, 10000);
    const download = await downloadPromise;

    const suggestedFileName = download.suggestedFilename() || `payments-${Date.now()}.csv`;
    const finalName = `${Date.now()}-${suggestedFileName}`.replace(/[^a-zA-Z0-9._-가-힣]/g, '_');
    const finalPath = path.join(downloadsDir, finalName);

    await download.saveAs(finalPath);

    return {
      fileName: finalName,
      filePath: finalPath
    };
  } catch (error) {
    const screenshotPath = path.join(downloadsDir, `error-${Date.now()}.png`);
    await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => {});
    error.message = `${error.message} | 오류 스크린샷: ${screenshotPath}`;
    throw error;
  } finally {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
}

module.exports = {
  downloadPaymentCsv
};
