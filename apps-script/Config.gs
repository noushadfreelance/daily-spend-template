// Daily Spend - all private settings live here.
// Never write your password in this file. See AUTH_MODE below.
const CONFIG = {
  // ---- Your data ----
  // The exact Google Drive file that holds all your spends. Only this script reads it.
  // Leave '' and setupCheck creates a blank file for you and remembers it.
  // The ID is the long code in the file's link: drive.google.com/file/d/THIS_PART/view
  DATA_FILE_ID: '',
  DATA_FILE: 'DailySpend-data.json',              // used only when DATA_FILE_ID is ''
  CREATE_IF_MISSING: true,                         // true = setupCheck creates your blank file
  REQUESTS_FILE: 'DailySpend-requests.json',       // friends' requests wait here, apart from your data

  // ---- Your sign-in ----
  // 'otp'      = a 6-digit code is emailed to you
  // 'password' = you type a password. To set or change it: Project Settings > Script Properties,
  //              add a property named NEW_PASSWORD (10+ characters), save, then run setupCheck.
  //              setupCheck stores only a scrambled form and deletes what you typed.
  // Friends always use an email code.
  AUTH_MODE: 'otp',
  ALLOWED_EMAIL: '',          // the owner's email. '' = the Google account that owns this script

  // ---- Friends ----
  OWNER_NAME: 'Owner',        // the name your friends see. Give each friend access inside the app
  MAX_PENDING_PER_FRIEND: 50,
  KEEP_DECIDED_DAYS: 60,

  // ---- Limits ----
  SESSION_DAYS: 30,           // a device stays signed in this many days after it was last used
  MAX_DEVICES: 10,            // per person
  OTP_MINUTES: 10,
  OTP_MAX_TRIES: 5,
  OTP_WAIT_SECONDS: 60,
  OTP_MAX_PER_HOUR: 5,
  PASSWORD_MAX_TRIES: 5,
  LOCK_MINUTES: 15,

  // ---- App ----
  APP_NAME: 'Daily Spend',
  PWA_URL: ''                 // address of your hosted app, e.g. https://yourname.github.io/daily-spend/
};
