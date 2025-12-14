require('dotenv').config();
const { loginStep } = require('./login');
const puppeteer = require('puppeteer');
const { ensureDirectoryExists } = require('./helper');
const { getDashboardTD, processVolumeData } = require('./utils/dashboard');
const { crawlInnerVolumePage } = require('./utils/detail-page');
const { crawlVolumePatternSeven } = require('./volume-patterns/seven');

// If you moved the function above to a separate file, require it here.
// Otherwise, paste the 'loginStep' function definition here.

const CONFIG = {
  URL: process.env.URL,
  USERNAME: process.env.USERNAME,
  PASSWORD: process.env.PASSWORD,
};

(async () => {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: ['--start-maximized']
  });

  const page = await browser.newPage();

  // 1. Setup paths
  const baseDir = 'crawled_data';

  // 2. Call your helper function BEFORE running puppeteer
  ensureDirectoryExists(baseDir);

  try {
    // Execute the Login Step
    await loginStep(page, CONFIG.URL, CONFIG.USERNAME, CONFIG.PASSWORD);

    // --- Verify Success (Optional but Recommended) ---
    // Check for an element that only exists inside the dashboard
    // await page.waitForSelector('.dashboard-container', { timeout: 5000 });
    console.log('Successfully inside. Proceeding to scraping tasks...');

    // --- Perform your next scraping tasks here ---
    const volumesToCrawl = ['7', '8'];

    for (const volumeID of volumesToCrawl) {
      console.log(`\n=== Processing Volume ${volumeID} ===`);

      // 1. Find the TD on the Dashboard
      const tdElement = await getDashboardTD(page, volumeID);

      if (tdElement) {
        // 2. Process Dashboard Data & Get Info for Next Step
        const { folderPath, deepLink } = await processVolumeData(browser, tdElement, baseDir);

        // 3. Go Deep (if link exists)
        if (deepLink) {
          console.log(`   ↳ Navigating to: ${deepLink}`);

          // Open a NEW tab so we don't lose our place on the dashboard
          const detailPage = await browser.newPage();

          try {
            await detailPage.goto(deepLink, { waitUntil: 'networkidle2' });

            if (['7', '8'].includes(volumeID)) {
              await crawlVolumePatternSeven(detailPage, folderPath);
            }

          } catch (error) {
            console.error(`   ❌ Error crawling inner page for V${volumeID}:`, error.message);
          } finally {
            await detailPage.close(); // Always close the tab
          }
        } else {
          console.log('   ⚠️ No link found to dive deeper.');
        }

      } else {
        console.log(`❌ TD element not found for Volume ${volumeID}`);
      }
    }

    console.log('✅ All volumes processed.');

  } catch (error) {
    console.error('Workflow failed:', error);
  } finally {
    await browser.close();
  }
})();
