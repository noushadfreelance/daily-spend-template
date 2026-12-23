# Daily Spend: your own private spend tracker

Your spends stay in **your** Google Drive. Nobody else can see them, including the person who shared this with you.

You need a free Google account and a free GitHub account. A computer is easiest. On a phone, use Chrome and turn on **⋮ > Desktop site** for step 2.

## 1. Make your copy
1. Sign in to GitHub and open this page.
2. Tap **Use this template > Create a new repository**.
3. Name it `daily-spend`, choose **Public**, then **Create**. (It holds only app code, never your spends.)

## 2. Set up your private storage
1. Open **script.new** in another tab. Name the project `Daily Spend`.
2. In your GitHub copy, open `apps-script/Code.gs` and tap the **copy** icon. Back in the script, delete what is in `Code.gs` and paste.
3. Tap **+ > Script**, name it `Config`, and paste `apps-script/Config.gs` the same way. **Save.**
4. Choose **setupCheck** at the top, tap **Run** and allow access. If Google says the app is not verified, tap **Advanced > Go to Daily Spend**. It is your own copy.
5. The log shows your email and **YOUR DATA FILE** with its ID. That new, empty file is where your spends will live.
6. Tap **Deploy > New deployment > gear > Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Tap **Deploy** and copy the address ending in `/exec`.

"Anyone" only lets your app reach the script. Your data still needs a code sent to your email.

## 3. Connect and go online
1. In your GitHub copy, open `config.js` and tap the **pencil**.
2. Replace `PASTE_YOUR_WEB_APP_URL_HERE` with your `/exec` address. Keep the quote marks. Change `FIRST_CURRENCY` if you need to. **Commit changes.**
3. Go to **Settings > Pages**. Choose **Deploy from a branch**, **main**, **/ (root)**, then **Save**.
4. Wait up to 10 minutes and refresh. Your app address appears at the top.

## 4. Install on your phone
- **Android:** open the address in Chrome, then **⋮ > Add to Home screen**.
- **iPhone:** open it in Safari, then **Share > Add to Home Screen**.

Open it from the icon, enter your email and type the 6-digit code.

## If something goes wrong
| You see | Do this |
|---|---|
| Paste your Apps Script /exec address | Redo step 3, part 2 |
| The backend did not answer | In step 2, part 6, access must be **Anyone** |
| No code arrives | Check Spam, and use the email shown by setupCheck |
| You changed Code.gs or Config.gs | **Deploy > Manage deployments > pencil > New version > Deploy** |

**Give a friend access:** Friends > tap a name > **Give app access**. They see only their own splits with you, and what they add waits for your approval.
