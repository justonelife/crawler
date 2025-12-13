const fs = require('fs');
const path = require('path');

// 1. Clean filenames (Remove / : * ? " < > |)
function sanitizeName(name) {
  return name.replace(/[<>:"\/\\|?*]+/g, '-').trim();
}

// 2. Create directory if it doesn't exist
function createFolder(baseDir, folderName) {
  const cleanName = sanitizeName(folderName);
  const fullPath = path.join(baseDir, cleanName);

  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
  return fullPath; // Return the path so we can save files into it
}

// 3. Save text file
function saveText(folderPath, filename, content) {
  fs.writeFileSync(path.join(folderPath, filename), content);
}

// 4. Download Image (Using Puppeteer page to preserve cookies/session)
async function saveImage(page, imageUrl, folderPath) {
  try {
    // Get the view source of the image
    const viewSource = await page.goto(imageUrl);
    const buffer = await viewSource.buffer();

    // Extract filename from URL (e.g., "Vol7Thumb.jpg")
    const fileName = path.basename(imageUrl);

    fs.writeFileSync(path.join(folderPath, fileName), buffer);
    console.log(`✅ Image saved: ${fileName}`);
  } catch (err) {
    console.error(`❌ Failed to save image: ${err.message}`);
  }
}

async function getDashboardTD(page, volume) {
  // Construct the exact href value we are looking for
  // Note: We keep the double backslash \\ to represent a single literal \ in the string
  const hrefTarget = `subscriptionpage.php?pageid=V${volume}\\index.html`;

  // New Syntax: Prepend 'xpath/' to your selector
  // We use page.$ (singular) which returns the first match directly, so no need for [0] or destructuring
  const selector = `xpath///td[a[@href='${hrefTarget}']]`;

  const tdElement = await page.$(selector);

  return tdElement || null;
}

async function processVolumeData(browser, tdElement, baseDir) {
  console.log('Found TD. Extracting data...');

  // 1. Extract Data (Added 'link' to the return object)
  const data = await tdElement.evaluate(el => {
    const anchor = el.querySelector('a');
    const small = el.querySelector('small');
    const img = el.querySelector('img');

    return {
      title: anchor ? anchor.innerText.trim() : 'Unknown_Title',
      subtitle: small ? small.innerText.trim() : '',
      imgSrc: img ? img.src : null,
      link: anchor ? anchor.href : null // Get absolute URL of the deep page
    };
  });

  console.log(`📄 Extracted Title: ${data.title}`);

  // 2. Create Content Folder
  const contentFolder = createFolder(baseDir, data.title);

  // 3. Save Subtitle
  if (data.subtitle) {
    saveText(contentFolder, 'subtitle.txt', data.subtitle);
  }

  // 4. Save Image (Standard thumbnail logic)
  if (data.imgSrc) {
    const imagePage = await browser.newPage();
    try {
      await saveImage(imagePage, data.imgSrc, contentFolder);
    } catch (e) { console.error('Image save failed', e); }
    finally { await imagePage.close(); }
  }

  // Return the necessary info for the next step
  return {
    folderPath: contentFolder,
    deepLink: data.link
  };
}

module.exports = { sanitizeName, createFolder, saveText, saveImage, getDashboardTD, processVolumeData };
