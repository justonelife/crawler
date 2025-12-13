/**
 * Performs the login step.
 * @param {object} page - The Puppeteer page instance.
 * @param {string} baseUrl - The base domain URL.
 * @param {string} username - User email.
 * @param {string} password - User password.
 */
async function loginStep(page, baseUrl, username, password) {
  // Define Selectors
  const LOGIN_URL = `${baseUrl}/login.php`;
  const USERNAME_SELECTOR = '#login-email';
  const PASSWORD_SELECTOR = '#login-password';
  const SUBMIT_BTN_SELECTOR = 'button[type="submit"].btn.btn-lg.btn-block.btn-primary';

  try {
    console.log('--- Starting Login Step ---');

    // 1. Navigate to Login Page
    console.log(`Navigating to ${LOGIN_URL}...`);
    await page.goto(LOGIN_URL, { waitUntil: 'networkidle2' });

    // 2. Wait for form to appear
    await page.waitForSelector(USERNAME_SELECTOR, { visible: true });

    // 3. Type Credentials
    console.log('Entering credentials...');
    await page.type(USERNAME_SELECTOR, username, { delay: 100 });
    await page.type(PASSWORD_SELECTOR, password, { delay: 100 });

    // 4. Submit and Wait for Navigation
    // We use Promise.all to ensure we catch the navigation event triggered by the click
    console.log('Submitting form...');

    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }), // Wait for the page to change
      page.click(SUBMIT_BTN_SELECTOR),                       // Trigger the change
    ]);

    console.log('Login navigation complete.');
    console.log('--- Login Step Finished ---');

  } catch (error) {
    console.error('Error during login step:', error);
    throw error; // Rethrow so the main script knows to stop
  }
}

module.exports = { loginStep }; // Optional: if using multiple files
