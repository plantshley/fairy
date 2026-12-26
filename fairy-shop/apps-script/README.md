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
3. Repeat step 6 above.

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

To count a design sent by DM, add a row to **Contest entries** with the person's Instagram handle. **Contest tally** updates on its own: +10 for a person's first design and +1 for each one after, up to 20 designs. Sending the same design twice counts once.

You get one summary email each morning that follows a day with new entries.

## Change where emails go

1. In the script editor, open **Project Settings > Script Properties**.
2. Edit `NOTIFY_EMAIL`.

## Move to another Google account

1. Follow the first-time setup in the new account, using **Deploy > New deployment > Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**.
2. Put the new URL in `src/customsConfig.js` and deploy the site.

Existing rows and photos stay in the old account until you move them.

## If something looks wrong

- **No setup email:** check spam, then open **Executions** in the script editor and select the latest **setup** run. If it says Completed, the email was sent: change `NOTIFY_EMAIL` to another inbox and run **setup** again. If it says Failed, the error explains why.
- **Email status** in the Customs tab shows whether each email was sent. The request is saved even when an email fails, and the next morning you get a list of any you may have missed.
- **Executions** in the script editor lists errors.
- Daily limits are at the top of `Code.gs`.
