# Apps Script export (no Google sign-in popup)

NOT wired into the hosted public build: sheet export was removed from it
(2026-12-27) so a fresh visitor's data can never land in someone else's
sheet. This script is kept as a build-your-own reference for a personal
copy: a small Apps Script web app in your own Drive that writes the
Sessions and Body tabs of YOUR OWN sheet.

## Set it up (once, about two minutes)

1. Go to [script.google.com](https://script.google.com) and create a **New
   project**.
2. Delete the placeholder code, paste in all of [`Code.gs`](Code.gs), and save.
3. At the top of the script, change `SECRET` from `'CHANGE_ME'` to a long
   random string of your own. Set `SPREADSHEET_ID` to the id of YOUR OWN sheet (there is no default).
4. **Deploy → New deployment → Web app**, with:
   - **Execute as:** Me
   - **Who has access:** Anyone
5. Authorise the script when Google asks. This is the one and only consent
   screen; it grants the script access to your spreadsheets.
6. Copy the web app URL (it ends in `/exec`).
7. Wire it into your own copy's export code yourself; the hosted build has
   no Apps Script fields in Settings.

If you change `Code.gs` later, deploy a **new version** (Deploy → Manage
deployments → edit → New version) or the `/exec` URL keeps serving the old code.

## Security trade-off

The URL and secret are stored only in the app's local storage on your device;
they are never committed to this repo. But anyone who got hold of both could
POST rows to that one spreadsheet. They could not read your Drive, sign in as
you, or touch anything else. To rotate, change `SECRET` in the script,
redeploy a new version, and paste the new secret into Settings.

## How it talks (CORS note)

Apps Script web apps cannot answer a CORS preflight, so the app sends the JSON
payload with a `text/plain` content type, which makes it a simple request the
browser sends directly; the script parses `e.postData.contents` as JSON. The
response comes back via a redirect to `script.googleusercontent.com`, which in
practice serves CORS headers, so the app can read the `{ ok: true, ... }`
confirmation. If a response ever cannot be read, the app reports the export as
sent but unverified and keeps it in the pending list rather than claiming
success.
