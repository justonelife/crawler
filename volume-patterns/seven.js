const { crawlInnerVolumePage, randomSleep } = require('../utils/detail-page');
const { createFolder } = require('../utils/dashboard');
const fs = require('fs');
const path = require('path');
const https = require('https'); // Use 'http' if the site is not SSL
const { URL } = require('url');

// ==========================================
// 1. DATA EXTRACTION
// ==========================================
/**
 * Scrapes the page for "wb_Text" blocks and extracts structure.
 * Returns: Array of objects [{ title: 'Artifacts', links: [...] }, ...]
 */
async function scrapeSectionsData(page) {
  return await page.$$eval('div[id^="wb_Text"]', (elements) => {
    return elements.map(el => {
      // Get Title from the first DIV inside
      const firstDiv = el.querySelector('div');
      if (!firstDiv || !firstDiv.innerText.trim()) return null;

      // Get all Links inside the block
      const linkNodes = Array.from(el.querySelectorAll('a'));

      return {
        title: firstDiv.innerText.trim(),
        links: linkNodes.map(link => ({
          text: link.innerText.trim(),
          url: link.href
        }))
      };
    }).filter(item => item !== null);
  });
}

// ==========================================
// 2. LINK PROCESSING (Lowest Level)
// ==========================================
/**
 * Creates the link folder, opens a tab, and runs deep crawl logic.
 */
async function processLink(browser, parentPath, linkData) {
  const safeLinkTitle = linkData.text.replace(/[<>:"/\\|?*]/g, '');

  // 1. Create Level 3 Folder (e.g., ".../Artifacts/Skin Preparation")
  const linkFolderPath = createFolder(parentPath, safeLinkTitle);
  console.log(`      📂 [Topic] Created: "${safeLinkTitle}"`);

  // 2. Open new tab for isolation
  const topicPage = await browser.newPage();

  try {
    console.log(`      🚀 Navigating to: ${linkData.text}...`);
    await topicPage.goto(linkData.url, { waitUntil: 'networkidle2' });

    // 3. Execute Deep Crawl (The final "stuff")
    await crawlDeepLinkContent(topicPage, linkFolderPath);

  } catch (err) {
    console.error(`      ❌ Error processing "${linkData.text}": ${err.message}`);
  } finally {
    await topicPage.close();
  }
}

async function getVideoUrl(page) {
  console.log('         ⏳ Waiting for video to load...');

  // 1. HARD SLEEP: Wait for the player JS to finish initializing
  await randomSleep(5000, 8000);

  try {
    // 2. Get the handle for the <video> tag directly
    // This finds the first <video> element on the page
    const videoHandle = await page.$('video');

    // OR if you specifically want the ID: 
    // const videoHandle = await page.$('#video');

    if (!videoHandle) {
      console.log('         ⚠️ No <video> element found.');
      return null;
    }

    // 3. Extract the Source
    // We access the property directly from the handle
    const src = await videoHandle.evaluate(el => el.currentSrc || el.src);

    if (!src) {
      console.log('         ⚠️ <video> tag found, but src is empty.');
      return null;
    }

    return src;

  } catch (err) {
    console.log(`         ❌ Error extracting video: ${err.message}`);
    return null;
  }
}

async function crawlDeepLinkContent(page, saveDir) {
  console.log(`          ↳ [Action] Scraping content in: ${page.url()}`);

  try {
    const videoUrl = await getVideoUrl(page);

    // URL might come back as ".../Axillary%20V01.mp4"
    let filename = 'video.mp4';
    try {
      const urlObj = new URL(videoUrl);
      const vidParam = urlObj.searchParams.get('vid'); // "V8/Axillary V01.mp4"

      if (vidParam) {
        // Remove directory parts and decode special chars (like %20)
        const rawName = vidParam.split('/').pop();
        filename = decodeURIComponent(rawName); // Becomes "Axillary V01.mp4"
      }
    } catch (e) {
      console.log('          ↳ [Info] Could not parse filename, using default.');
    }

    const filePath = path.join(saveDir, filename);

    // Get Session Data
    const cookies = await page.cookies();
    const cookieString = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    const userAgent = await page.browser().userAgent();

    console.log(`          ↳ [Download] Found: ${filename} with URL: ${videoUrl}`);

    await downloadFile(videoUrl, filePath, cookieString, userAgent);
    console.log(`          ↳ [Success] Saved to: ${filePath}`);

  } catch (error) {
    console.error(`          ↳ [Error] ${error.message}`);
  }

  await randomSleep(5000, 10000);
}

// --- Helper Functions ---

function downloadFile(url, dest, cookieString, userAgent) {
  return new Promise((resolve, reject) => {
    // 2. CHECK: If file exists, skip
    if (fs.existsSync(dest)) {
      console.log(`         ⏭️  File already exists: "${dest}". Skipping.`);
      resolve(dest); // Return success immediately
      return;
    }

    // Ensure the stream handles spaces in the destination path correctly
    const file = fs.createWriteStream(dest);

    const options = {
      headers: {
        'Cookie': cookieString,
        'User-Agent': userAgent,
      }
    };

    https.get(url, options, (response) => {
      if (response.statusCode !== 200) {
        // If we get a 302 Redirect (common in PHP downloaders), follow it
        if (response.statusCode === 302 && response.headers.location) {
          return downloadFile(response.headers.location, dest, cookieString, userAgent)
            .then(resolve).catch(reject);
        }
        return reject(new Error(`Status Code: ${response.statusCode}`));
      }
      response.pipe(file);
      file.on('finish', () => file.close(resolve));
    }).on('error', (err) => {
      fs.unlink(dest, () => { });
      reject(err);
    });
  });
}

// ==========================================
// 3. SECTION PROCESSING (Middle Level)
// ==========================================
/**
 * Creates the section folder and iterates over its links.
 */
async function processSection(browser, parentPath, sectionData) {
  const safeSectionTitle = sectionData.title.replace(/[<>:"/\\|?*]/g, '');

  // 1. Create Level 2 Folder (e.g., ".../Artifacts")
  const sectionPath = createFolder(parentPath, safeSectionTitle);
  console.log(`    📂 [Section] Created: "${safeSectionTitle}"`);

  // 2. Process all links in this section
  if (sectionData.links.length === 0) {
    console.log(`       ⚠️ No links found in this section.`);
    return;
  }

  for (const link of sectionData.links) {
    await processLink(browser, sectionPath, link);
  }
}

// ==========================================
// 4. MAIN CONTROLLER (Top Level)
// ==========================================
async function crawlVolumePatternSeven(page, parentFolder) {
  console.log('  🔷 [Vol 7] Starting Controller...');

  // A. Generic Setup (Level 1 Folder)
  const currentDir = await crawlInnerVolumePage(page, parentFolder);
  if (!currentDir) return;

  // B. Extract Data
  console.log('  🔷 [Vol 7] Scanning page structure...');
  const sections = await scrapeSectionsData(page);
  console.log(`  🔷 [Vol 7] Found ${sections.length} sections.`);

  // C. Iterate Sections
  const browser = page.browser(); // Get browser instance for new tabs

  for (const section of sections) {
    await processSection(browser, currentDir, section);
  }

  console.log('  ✅ [Vol 7] Complete.');
}

async function crawlVolumePatternDefault(page, parentFolder) {
  console.log('  🔶 Executing Default Pattern...');
  await crawlInnerVolumePage(page, parentFolder);
}

module.exports = {
  crawlVolumePatternSeven,
  crawlVolumePatternDefault
};
