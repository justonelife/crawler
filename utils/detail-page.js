const { createFolder } = require('./dashboard');

// Helper: Random Sleep
const randomSleep = (min = 1000, max = 3000) => {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min;
  return new Promise(resolve => setTimeout(resolve, delay));
};

async function crawlInnerVolumePage(page, currentVolumeDir) {
  console.log(`    ↳ [Generic] Starting standard crawl setup...`);
  await randomSleep(1000, 2000);

  try {
    const headerXpath = "//span[contains(@style, 'font-size') and contains(@style, '29px')]//strong";
    await page.waitForSelector('xpath/' + headerXpath, { timeout: 5000 });

    const element = await page.$('xpath/' + headerXpath);
    const folderName = await page.evaluate(el => el.innerText.trim(), element);

    // Create the folder
    const nestedFolder = createFolder(currentVolumeDir, folderName);
    console.log(`      📂 [Generic] Created folder: ${nestedFolder}`);

    // RETURN the path so the specific function can use it
    return nestedFolder;

  } catch (error) {
    console.error(`      ⚠️ [Generic] Error: ${error.message}`);
    return null; // Return null to signal failure
  }
}

module.exports = { crawlInnerVolumePage, randomSleep };
