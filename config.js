// Daily Spend - settings for the app on your phone.
// This file is public: anyone can read it. So it holds no email, password or data file ID.
// Your data file (DATA_FILE_ID) and sign-in settings are in Config.gs, which only you can open.
// To see the current data file: open the app > Menu > My data & access.
window.APP_CONFIG = {
  // Paste your Apps Script web app address here. It ends in /exec
  API_URL: 'PASTE_YOUR_WEB_APP_URL_HERE',

  APP_NAME: 'Daily Spend',   // also in manifest.json, which sets the name under the icon
  THEME_LIGHT: '#EEF3F1',
  THEME_DARK: '#0E1716',

  START_SCREEN: 'add',       // add, cal, fr, hist, type, dash or appr
  SYNC_SECONDS: 20,

  FIRST_MENU: 'My spends',   // used only when a brand new tracker is opened for the first time
  FIRST_CURRENCY: 'AED'
};
