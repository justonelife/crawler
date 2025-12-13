// fileUtils.js
const fs = require('fs');

/**
 * Checks if a directory exists, and creates it if it doesn't.
 * @param {string} dirPath - The path of the directory to create.
 */
function ensureDirectoryExists(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      console.log(`✅ Directory created: ${dirPath}`);
    } else {
      // Optional: Comment this out if you want less console noise
      console.log(`ℹ️ Directory already exists: ${dirPath}`);
    }
  } catch (err) {
    console.error(`❌ Error creating directory: ${err.message}`);
    throw err; // Re-throw to stop execution if folder creation fails
  }
}

// Export the function so other files can use it
module.exports = { ensureDirectoryExists };
