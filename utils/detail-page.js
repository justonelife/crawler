const { createFolder } = require('./dashboard');

// 1. Helper function: Random Sleep
// This prevents the server from detecting a perfectly timed robotic pattern.
const randomSleep = (min = 1000, max = 3000) => {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min;
  return new Promise(resolve => setTimeout(resolve, delay));
};

async function crawlInnerVolumePage(page, currentVolumeDir) {
  console.log(`   ↳ Entering deep crawl...`);

  // --- ANTI-BLOCK SLEEP ---
  // Wait for 1 to 3 seconds before starting interactions on this new page
  console.log(`     💤 Sleeping briefly to mimic human behavior...`);
  await randomSleep(1000, 3000);

  try {
    const headerXpath = "//span[contains(@style, 'font-size') and contains(@style, '29px')]//strong";

    await page.waitForSelector('xpath/' + headerXpath, { timeout: 5000 });
    const element = await page.$('xpath/' + headerXpath);
    const folderName = await page.evaluate(el => el.innerText.trim(), element);
    console.log(`     Found Header: "${folderName}"`);

    // 3. Create the Nested Folder
    // Note: We create it INSIDE the current volume directory
    // (Corrected the variable usage here: ensure 'nestedFolder' is defined correctly)
    console.log(`     📂 Creating nested folder inside: ${currentVolumeDir}`);

    // Assuming createFolder returns the path to the new folder
    const nestedFolder = createFolder(currentVolumeDir, folderName);
    console.log(`     📂 Created nested folder: ${nestedFolder}`);

    // --- You can now save files into 'nestedFolder' ---
    // Example: saveText(nestedFolder, 'info.txt', 'Scraped from inner page');

  } catch (error) {
    console.log(`     ⚠️ Could not find the specific header (font-size:29px). Skipping nested folder creation.`);
    console.log(error); // Optional: Uncomment to see full error logs
  }

  // --- OPTIONAL EXIT SLEEP ---
  // A small pause before leaving the page is also helpful
  await randomSleep(500, 1000);

  console.log('   ↳ Deep crawl tasks completed.');
}

module.exports = { crawlInnerVolumePage };
