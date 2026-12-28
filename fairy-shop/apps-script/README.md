# Customs form and contest backend

`Code.gs` receives customs requests from `/customs` and contest entries from `/build`. It saves them to a Google Sheet and Drive, and sends the emails.

## First-time setup

1. Open your project at [script.google.com](https://script.google.com).
2. Replace everything in the editor with the contents of `Code.gs`, then save. To copy the file from PowerShell, run this from the repo root (`fairy/`):

   ```powershell
   Get-Content fairy-shop/apps-script/Code.gs -Raw | Set-Clipboard
   ```

3. Choose **setup** in the function menu at the top, then select **Run**.
4. Approve the permissions. If you see "Google hasn't verified this app", select **Advanced**, then the link to continue.
5. Check your inbox for "Customs form setup is working". It links to the new Sheet.
6. Select **Deploy > Manage deployments**, the pencil icon, **Version: New version**, then **Deploy**.

Use **Manage deployments** each time. **New deployment** creates a different URL, and the site keeps sending to the old one.

## Change the script

1. Edit `Code.gs` here.
2. Paste it into the editor and save.
3. Repeat step 6 above, signed in to the account that sends the emails.

Run **setup** again if you delete a tab, the Sheet, or the Drive folder, or if you change the setup code. It adds back what's missing and keeps the rest.

## Customize the Sheet

You can change the Sheet's title, fonts, colors, column widths, and header text. Running the script or **setup** again keeps those changes. Format whole columns so new rows match.

Keep these as they are, because the script looks them up by name or position:

- Tab names
- The order of the columns, and the header in row 1. Add your own columns to the right of the last one.
- The three values in **Settings**, cells B2 to B4
- The formulas in **Contest tally**, cells A1 and C1
- The **Customs** and **Contest** folder names in Drive

Don't fill a whole column with checkboxes. New requests would be added below the last checkbox.

## Read a request

Each request is one row, even with several creatures. Their answers are numbered inside each cell, like `1) Impy Friend` and `2) Harpy Friend`. Pictures are named to match, like `creature-2-photo-1.jpg`. The budget covers the whole request.

## Run the contest

Open the **Settings** tab in the Sheet.

| Setting | What to enter |
|---|---|
| Contest open | Yes or No |
| Opens | Optional date and time |
| Closes | Optional date and time. A date alone includes that whole day |

Changes reach the site within about a minute. People with the Build page already open need to refresh to see them.

To count a design sent by DM, add a row to **Contest entries** with the person's Instagram handle. **Contest tally** updates on its own: +10 for a person's first design and +1 for each one after, up to 20 designs. The form refuses a design that person has already entered, even after zooming, panning, or switching to another window size.

Entry numbers keep going up even if you delete rows, so a number is never used twice. To start again at #1 after testing, delete the test rows from **Contest entries**, then open **Project Settings > Script Properties** in the script editor and delete `LAST_ENTRY`.

Each person can enter 20 designs. Someone who enters 3 within 2 minutes has to wait before entering more. To change these limits, edit `MAX_DESIGNS_PER_HANDLE`, `MAX_DESIGNS_IN_BURST`, and `BURST_MINUTES` at the top of `Code.gs`, then deploy a new version.

To change the rules people see, edit `CONTEST_RULES` in `src/contestConfig.js`, then deploy the site.

You get one summary email each morning that follows a day with new entries.

## Change how emails look

Confirmations match the site theme the person was using. Your own emails use Twinkle Fairy Dream.

- **Colors, borders, and emojis:** edit `EMAIL_THEMES` in `Code.gs`, then deploy a new version. A new site theme needs an entry here with the same ID as in `src/themes.js`, and a `confirmation-<theme ID>.png` heading. Until then, its confirmations use Twinkle Fairy Dream.
- **Headings:** these are pictures in `public/email`, because Gmail doesn't show the site's fonts. To change the wording, replace the picture, deploy the site, and update the matching `alt` text in `Code.gs`.
- **Fonts:** the rest of the text uses the site's body font in apps that load web fonts, like Apple Mail. In Gmail, it uses the closest font on the reader's device.

Emails load pictures from the live site, so deploy the site before the script when you add one. Renaming or deleting a picture also removes it from emails you've already sent.

## Change where emails go

1. In the script editor, open **Project Settings > Script Properties**.
2. Edit `NOTIFY_EMAIL`.

## Move to another Google account

Emails are sent from the account that deploys the script, and that account owns the Sheet and pictures. Google doesn't let an account outside the script owner's organization deploy it, so create the script again in the new account.

1. To keep your current rows and formatting, share the Sheet with the new account. Skip this to start with an empty Sheet.
2. In the old script, open **Project Settings > Script Properties** and copy the values of `NOTIFY_EMAIL`, `SHEET_ID`, and `FOLDER_ID`.
3. Signed in to only the new account, create a project at [script.google.com](https://script.google.com). Replace everything in the editor with the contents of `Code.gs`, then save.
4. In the new project's **Project Settings**, check the time zone and add the three properties from step 2.
5. Run **setup**. If the new account doesn't own the Sheet, setup copies it.
6. Select **Deploy > New deployment > Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**.
7. Put the new URL in `src/customsConfig.js` and deploy the site.
8. When the live site works with the new URL, delete the old script project. Until then, you may get some daily emails twice.

Pictures from earlier requests stay in the old account's Drive.

## If something looks wrong

- **No setup email:** check spam, then open **Executions** in the script editor and select the latest **setup** run. If it says Completed, the email was sent: change `NOTIFY_EMAIL` to another inbox and run **setup** again. If it says Failed, the error explains why.
- **Email status** in the Customs tab shows whether each email was sent. The request is saved even when an email fails, and the next morning you get a list of any you may have missed.
- **Executions** in the script editor lists errors.
- Daily limits are at the top of `Code.gs`.
