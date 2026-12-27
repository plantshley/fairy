/**
 * Backend for the customs form (/customs) and the design contest (/build).
 * Runs in Google Apps Script as a web app: Execute as "Me", access "Anyone".
 * This file is the source of truth. Paste it into the script editor after
 * changing it, then deploy a new version. See README.md in this folder.
 *
 * The web app URL is public, so nothing sent to doPost can be trusted: every
 * value is validated here even though the site validates it first.
 */

// ---------------------------------------------------------------
//  Limits
// ---------------------------------------------------------------
const DAILY_CUSTOMS_LIMIT = 40;
const DAILY_CONTEST_LIMIT = 300;
const DAILY_CONFIRMATION_LIMIT = 25;
// Google allows 100 email recipients a day on consumer accounts. Confirmations
// stop at this many remaining so owner notifications still get through.
const RESERVED_EMAILS = 20;
const MIN_ELAPSED_MS = 3000;

const MAX_CREATURES = 5;
// Across all creatures in a request.
const MAX_PHOTOS = 12;
// The site caps photos at 15 MB. The small allowance covers rounding.
const MAX_TOTAL_BYTES = 15.5 * 1024 * 1024;
// The site sends contest designs at 1600px, well under this. With the daily
// limit, it stops anyone from quickly filling the owner's Drive.
const MAX_CONTEST_BYTES = 5 * 1024 * 1024;

const MAX_DESIGNS_PER_HANDLE = 20;
// Stops rapid-fire entries: this many designs per person in this many minutes.
const MAX_DESIGNS_IN_BURST = 3;
const BURST_MINUTES = 2;
const FIRST_DESIGN_BONUS = 10;
const EXTRA_DESIGN_BONUS = 1;

// The site sends a 24 x 24 grid of average colors (4 bytes each) for every design.
const SIGNATURE_BYTES = 24 * 24 * 4;
// Two designs are the same if no part of the grid differs by more than this, out
// of 255. A different window size shifts the values slightly.
const SAME_DESIGN_TOLERANCE = 16;

// ---------------------------------------------------------------
//  Allowed answers. Keep in sync with src/customsConfig.js.
// ---------------------------------------------------------------
const BODY_SHAPES = [
  'Impy Friend', 'Lovely Friend', 'Harpy Friend', 'Griffon Friend', 'Tenshi Friend',
  'Kirarin Friend', 'Sylph Friend', 'Toodie Frootie Friend', 'Kirapillar Friend', 'Other',
];
const SIZES = ['Small', 'Small with Keychain', 'Medium', 'Large', 'Any size'];
const PAYMENT_METHODS = ['PayPal', 'Venmo', 'Ko-Fi Shop Listing'];

// key, sheet/email label, max length, required, allowed values (optional).
// perCreature: asked once for each creature in the request.
// The Sheet's columns follow this order, and setup() doesn't change a tab that
// already exists, so adding, removing, or moving a field means editing the Sheet too.
const CUSTOMS_FIELDS = [
  { key: 'name', label: 'Name', max: 100, required: true },
  { key: 'contact', label: 'Email or Instagram', max: 200, required: true },
  { key: 'bodyShape', label: 'Base body shape', max: 50, required: true, options: BODY_SHAPES, perCreature: true },
  { key: 'bodyOther', label: 'Body description', max: 500, perCreature: true },
  { key: 'theme', label: 'Theme', max: 300, perCreature: true },
  { key: 'colors', label: 'Colors', max: 600, perCreature: true },
  { key: 'size', label: 'Size', max: 50, required: true, options: SIZES, perCreature: true },
  { key: 'budget', label: 'Approx. budget ($)', max: 20, required: true },
  { key: 'payment', label: 'Payment method', max: 50, required: true, options: PAYMENT_METHODS },
  { key: 'country', label: 'Country', max: 100, required: true },
  { key: 'allergies', label: 'Material allergies', max: 300 },
  { key: 'notes', label: 'Notes', max: 5000, perCreature: true },
  { key: 'suggestions', label: 'Wants design suggestions', max: 3, options: ['Yes', 'No'] },
];

const SHARED_FIELDS = CUSTOMS_FIELDS.filter((f) => !f.perCreature);
const CREATURE_FIELDS = CUSTOMS_FIELDS.filter((f) => f.perCreature);

const CUSTOMS_SHEET = 'Customs';
const ENTRIES_SHEET = 'Contest entries';
const TALLY_SHEET = 'Contest tally';
const SETTINGS_SHEET = 'Settings';

const CUSTOMS_HEADERS = ['Submitted']
  .concat(CUSTOMS_FIELDS.map((f) => f.label))
  .concat(['Confirmation email', 'Photos', 'Photo count', 'Email status', 'Submission ID']);
const ENTRIES_HEADERS = ['Entry', 'Submitted', 'Instagram handle', 'Design name', 'Image', 'Fingerprint', 'Submission ID'];
const HANDLE_COLUMN = 3;
const FINGERPRINT_COLUMN = 6;

const EMAIL_PATTERN = /^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"()]{2,}$/;

// An expected problem whose message is safe to show the visitor.
class RequestError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// ---------------------------------------------------------------
//  Web app entry points
// ---------------------------------------------------------------

/** Contest status for the Build page. Returns nothing private. */
function doGet() {
  try {
    const cache = CacheService.getScriptCache();
    let body = cache.get('contestStatus');
    if (!body) {
      const status = contestStatus_(new Date());
      body = JSON.stringify({
        ok: true,
        contest: { open: status.open, closes: status.closes ? status.closes.toISOString() : null },
      });
      cache.put('contestStatus', body, 60);
    }
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    console.error(err);
    return json_({ ok: false, code: 'server' });
  }
}

function doPost(e) {
  try {
    let data;
    try {
      data = JSON.parse(e.postData.contents);
    } catch {
      throw new RequestError('invalid', 'The form data could not be read.');
    }
    if (!data || typeof data !== 'object') throw new RequestError('invalid', 'The form data could not be read.');

    // Hidden field that people never see. Report success so bots move on.
    if (data.trap) return json_({ ok: true });

    if (!(Number(data.elapsedMs) >= MIN_ELAPSED_MS)) {
      throw new RequestError('too_fast', 'That was sent too quickly. Wait a few seconds, then try again.');
    }
    if (typeof data.submissionId !== 'string' || !/^[A-Za-z0-9-]{16,64}$/.test(data.submissionId)) {
      throw new RequestError('invalid', 'The form data could not be read.');
    }

    if (data.type === 'customs') return json_(handleCustoms_(data));
    if (data.type === 'contest') return json_(handleContest_(data));
    throw new RequestError('invalid', 'The form data could not be read.');
  } catch (err) {
    if (err instanceof RequestError) return json_({ ok: false, code: err.code, message: err.message });
    console.error(err);
    return json_({ ok: false, code: 'server', message: 'Something went wrong while saving.' });
  }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------
//  Customs requests
// ---------------------------------------------------------------

function handleCustoms_(data) {
  const request = validateCustoms_(data);
  const confirmTo = text_(data.confirmEmail);
  if (confirmTo && (confirmTo.length > 200 || !EMAIL_PATTERN.test(confirmTo))) {
    throw new RequestError('invalid', 'The confirmation email address is not valid.');
  }
  const images = decodeCustomsImages_(data.creatures);

  const saved = withLock_(() => {
    const sheet = sheet_(CUSTOMS_SHEET);
    if (findRow_(sheet, CUSTOMS_HEADERS.length, data.submissionId)) return null;
    checkDailyLimit_('customs', DAILY_CUSTOMS_LIMIT);

    const now = new Date();
    let folder = null;
    try {
      let folderUrl = '';
      if (images.length) {
        const day = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        folder = subfolder_('Customs').createFolder(`${day} ${request.shared.name} - ${summary_(request)}`);
        images.forEach((image) => folder.createFile(image));
        folderUrl = folder.getUrl();
      }
      sheet.appendRow([now]
        .concat(CUSTOMS_FIELDS.map((f) => safeCell_(cellText_(request, f))))
        .concat([safeCell_(confirmTo), folderUrl, images.length, 'Pending', data.submissionId]));
    } catch (err) {
      // No row was written, so the visitor will retry. Don't leave a stray folder.
      if (folder) folder.setTrashed(true);
      throw err;
    }
    try {
      countOne_('customs');
    } catch (err) {
      // The request is saved. Failing here would skip its emails.
      console.error(err);
    }
    return { folderUrl: folder ? folder.getUrl() : '' };
  });

  // Already saved by an earlier attempt whose reply never arrived.
  if (!saved) return { ok: true };

  // The request is safely stored, so email problems are logged, not returned.
  const statuses = [attempt_('Notification', () => sendCustomsEmail_(request, images, saved.folderUrl))];
  if (confirmTo) statuses.push(attempt_('Confirmation', () => sendConfirmation_(confirmTo)));
  try {
    const sheet = sheet_(CUSTOMS_SHEET);
    const row = findRow_(sheet, CUSTOMS_HEADERS.length, data.submissionId);
    if (row) sheet.getRange(row, CUSTOMS_HEADERS.indexOf('Email status') + 1).setValue(statuses.join('; '));
  } catch (err) {
    console.error(err);
  }
  return { ok: true };
}

/** Returns { shared, creatures }: answers for the whole request, and for each creature. */
function validateCustoms_(data) {
  const shared = validateFields_(data.fields, SHARED_FIELDS);
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(shared.budget)) {
    throw new RequestError('invalid', 'Budget must be a number.');
  }
  if (!Array.isArray(data.creatures) || !data.creatures.length) {
    throw new RequestError('invalid', 'The form data could not be read.');
  }
  if (data.creatures.length > MAX_CREATURES) {
    throw new RequestError('invalid', `Request up to ${MAX_CREATURES} creatures at a time.`);
  }
  const creatures = data.creatures.map((creature) => {
    const values = validateFields_(creature, CREATURE_FIELDS);
    if (values.bodyShape === 'Other' && !values.bodyOther) {
      throw new RequestError('invalid', 'Body description is required.');
    }
    return values;
  });
  return { shared, creatures };
}

function validateFields_(input, fields) {
  const source = input && typeof input === 'object' ? input : {};
  const values = {};
  fields.forEach((field) => {
    const value = text_(source[field.key]);
    if (!value && field.required) throw new RequestError('invalid', `${field.label} is required.`);
    if (value.length > field.max) throw new RequestError('invalid', `${field.label} is too long.`);
    if (value && field.options && field.options.indexOf(value) === -1) {
      throw new RequestError('invalid', `${field.label} is not one of the choices.`);
    }
    values[field.key] = value;
  });
  return values;
}

/** One request is one row, so answers for several creatures share a cell as a numbered list. */
function cellText_(request, field) {
  if (!field.perCreature) return request.shared[field.key];
  const answers = request.creatures.map((creature) => creature[field.key]);
  if (answers.length === 1 || !answers.some(Boolean)) return answers[0];
  return answers.map((answer, i) => `${i + 1}) ${answer || '-'}`).join('\n');
}

function summary_(request) {
  return request.creatures.length > 1 ? `${request.creatures.length} creatures` : request.creatures[0].bodyShape;
}

function decodeCustomsImages_(creatures) {
  const sources = [];
  let photoCount = 0;
  creatures.forEach((creature, i) => {
    const prefix = creatures.length > 1 ? `creature-${i + 1}-` : '';
    const photos = creature.photos == null ? [] : creature.photos;
    if (!Array.isArray(photos)) throw new RequestError('invalid', 'The photos could not be read.');
    photoCount += photos.length;
    if (creature.design) sources.push({ data: creature.design, name: `${prefix || 'creature-'}design` });
    photos.forEach((photo, n) => sources.push({ data: photo, name: `${prefix}photo-${n + 1}` }));
  });
  if (photoCount > MAX_PHOTOS) throw new RequestError('invalid', `Add up to ${MAX_PHOTOS} photos.`);

  // Base64 is 4 characters per 3 bytes. Checked before decoding anything.
  const totalBytes = sources.reduce((sum, s) => sum + (typeof s.data === 'string' ? s.data.length * 0.75 : 0), 0);
  if (totalBytes > MAX_TOTAL_BYTES) throw new RequestError('too_large', 'The photos are too large to send together.');
  return sources.map((s) => decodeImage_(s.data, s.name));
}

/** Decodes base64 and confirms from the leading bytes that it is a JPEG or PNG. */
function decodeImage_(base64, name) {
  let bytes = [];
  if (typeof base64 === 'string') {
    try {
      bytes = Utilities.base64Decode(base64);
    } catch {
      bytes = [];
    }
  }
  // Apps Script bytes are signed.
  const head = Array.prototype.slice.call(bytes, 0, 4).map((b) => b & 0xff);
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    return Utilities.newBlob(bytes, 'image/jpeg', `${name}.jpg`);
  }
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) {
    return Utilities.newBlob(bytes, 'image/png', `${name}.png`);
  }
  throw new RequestError('invalid', 'One of the images could not be read.');
}

function sendCustomsEmail_(request, images, folderUrl) {
  const sections = [{ title: '', values: request.shared, fields: SHARED_FIELDS }].concat(
    request.creatures.map((creature, i) => ({
      title: request.creatures.length > 1 ? `Creature ${i + 1}` : '',
      values: creature,
      fields: CREATURE_FIELDS,
    })));
  const answered = (section) => section.fields.filter((f) => section.values[f.key]);

  const cell = (field, value) => {
    const safe = escapeHtml_(value);
    if (field.key !== 'colors') return safe;
    return safe.replace(/#[0-9a-f]{6}\b/gi, (hex) =>
      `<span style="display:inline-block;width:14px;height:14px;border:1px solid #999;border-radius:7px;vertical-align:middle;background:${hex}"></span> ${hex}`);
  };
  const html = sections.map((section) =>
    (section.title ? `<h3 style="margin:18px 0 4px;color:#d946a6">♡ ${section.title}</h3>` : '')
    + '<table style="font-size:14px;border-collapse:collapse">'
    + answered(section).map((f) =>
      `<tr><td style="padding:6px 12px 6px 0;vertical-align:top;color:#8b4f8a"><b>${escapeHtml_(f.label)}</b></td>`
      + `<td style="padding:6px 0;white-space:pre-wrap">${cell(f, section.values[f.key])}</td></tr>`).join('')
    + '</table>').join('');
  const text = sections.map((section) =>
    (section.title ? [`\n${section.title}`] : [])
      .concat(answered(section).map((f) => `${f.label}: ${section.values[f.key]}`)).join('\n'));
  const links = [
    folderUrl ? `<a href="${escapeHtml_(folderUrl)}">Photos in Drive</a>` : '',
    `<a href="${escapeHtml_(spreadsheet_().getUrl())}">All requests</a>`,
  ].filter(Boolean).join(' | ');

  const message = {
    to: notifyEmail_(),
    subject: `Customs request: ${request.shared.name} (${summary_(request)})`.replace(/[\r\n]+/g, ' '),
    body: text.concat(folderUrl ? [`\nPhotos: ${folderUrl}`] : []).join('\n'),
    htmlBody: `<div style="font-family:sans-serif">${html}<p>${links}</p></div>`,
    attachments: images,
    name: 'Customs form',
  };
  if (EMAIL_PATTERN.test(request.shared.contact)) message.replyTo = request.shared.contact;
  MailApp.sendEmail(message);
}

/**
 * Fixed wording only. Anyone can type any address into the form, so including
 * their text would let the form send a stranger's message to someone else.
 */
function sendConfirmation_(to) {
  withLock_(() => {
    checkDailyLimit_('confirmations', DAILY_CONFIRMATION_LIMIT);
    if (MailApp.getRemainingDailyQuota() <= RESERVED_EMAILS) throw new Error('daily email limit is almost used up');
    countOne_('confirmations');
  });
  const review = 'After I review and accept your submission, I will contact you with design sketches and a price estimate (^_^)';
  const lookOut = 'Look out for a DM from @kirametki on Instagram or an email from me ~ 💕';
  const noReply = "♡ Please don't reply to this email ♡";
  const ignore = "If you didn't send a request, you can ignore this email :3";
  // Email apps ignore most CSS, so this uses a table and inline styles. The
  // bgcolor values show in apps that drop gradients.
  MailApp.sendEmail({
    to,
    name: 'kirametki',
    subject: 'Thank you for your custom plush request 💖',
    body: [review, '', lookOut, '', noReply, ignore].join('\n'),
    htmlBody: `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffe3f1" style="background:linear-gradient(135deg,#ffc4e1,#e3c8fa,#c9deff)">
<tr><td align="center" style="padding:32px 14px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:480px;border:3px dashed #ffb3dc;border-radius:28px">
  <tr><td align="center" style="padding:30px 26px;font-family:'Trebuchet MS',Verdana,sans-serif;font-size:15px;line-height:1.7;color:#7a3f79">
    <div style="font-size:30px;line-height:1.3">🌸🧶🦋</div>
    <div style="padding:8px 0 2px;font-size:22px;font-weight:bold;color:#d13c9b">I got your request!</div>
    <div style="color:#b58ae8">˚ ༘♡ ⋆｡˚ ✧˖° ♡ °˖✧ ˚｡⋆ ♡ ༘ ˚</div>
    <p style="margin:18px 0">${review}</p>
    <p style="margin:18px 0;padding:14px 16px;background-color:#fff0f8;border-radius:18px">${lookOut}</p>
    <div style="color:#b58ae8">⋆˚✿˖° ♡ °˖✿˚⋆</div>
    <p style="margin:16px 0 0;font-size:12px;color:#96689a">${noReply}<br>${ignore}</p>
  </td></tr>
  </table>
</td></tr>
</table>`,
  });
}

function attempt_(label, send) {
  try {
    send();
    return `${label} sent`;
  } catch (err) {
    console.error(err);
    return `${label} failed: ${err.message}`;
  }
}

// ---------------------------------------------------------------
//  Design contest
// ---------------------------------------------------------------

function handleContest_(data) {
  const handle = normalizeHandle_(text_(data.handle));
  if (!/^[a-z0-9._]{0,29}[a-z0-9_]$/.test(handle) || handle === 'instagram.com') throw new RequestError('invalid', 'Enter a valid Instagram handle.');
  const designName = text_(data.designName);
  if (designName.length > 80) throw new RequestError('invalid', 'The design name is too long.');
  if (data.agreed !== true) throw new RequestError('invalid', 'Agree to the rules to enter.');
  if (typeof data.design !== 'string' || data.design.length * 0.75 > MAX_CONTEST_BYTES) {
    throw new RequestError('invalid', 'The design image could not be read.');
  }
  const image = decodeImage_(data.design, 'design');
  const signature = text_(data.signature);
  const colors = decodeSignature_(signature);
  if (!colors) throw new RequestError('invalid', 'The design could not be read. Refresh the page, then try again.');

  return withLock_(() => {
    const sheet = sheet_(ENTRIES_SHEET);
    const existing = findRow_(sheet, ENTRIES_HEADERS.length, data.submissionId);
    if (existing) {
      const total = countDesigns_(sheet, handle);
      return { ok: true, entry: sheet.getRange(existing, 1).getValue(), designs: total, bonus: bonusFor_(total) };
    }

    if (!contestStatus_(new Date()).open) throw new RequestError('closed', 'The contest is closed.');
    const designs = countDesigns_(sheet, handle);
    if (designs >= MAX_DESIGNS_PER_HANDLE) {
      throw new RequestError('limit', `You've entered ${MAX_DESIGNS_PER_HANDLE} designs, which is the most each person can enter.`);
    }
    // The same picture twice would earn bonus entries without a new design.
    if (hasDesign_(sheet, handle, colors)) {
      throw new RequestError('duplicate', "You've already entered this design. Change it or make a new one to enter again.");
    }
    if (countRecentDesigns_(sheet, handle, new Date()) >= MAX_DESIGNS_IN_BURST) {
      throw new RequestError('too_fast', `You're entering designs very quickly. Wait ${BURST_MINUTES} minutes, then try again.`);
    }
    checkDailyLimit_('contest', DAILY_CONTEST_LIMIT);

    const entry = nextEntryNumber_(sheet);
    const extension = image.getContentType() === 'image/png' ? 'png' : 'jpg';
    image.setName(`${String(entry).padStart(3, '0')} ${handle}.${extension}`);
    const file = subfolder_('Contest').createFile(image);
    try {
      sheet.appendRow([entry, new Date(), safeCell_(handle), safeCell_(designName), file.getUrl(), safeCell_(signature), data.submissionId]);
    } catch (err) {
      file.setTrashed(true);
      throw err;
    }
    countOne_('contest');
    return { ok: true, entry, designs: designs + 1, bonus: bonusFor_(designs + 1) };
  });
}

/** "@Name", "name", and a pasted profile link all become "name". */
function normalizeHandle_(value) {
  return String(value == null ? '' : value)
    .trim()
    .toLowerCase()
    .replace(/^(https?:\/\/)?(www\.)?(instagram\.com\/)?@?/, '')
    .replace(/[/?#].*$/, '')
    .trim();
}

function countDesigns_(sheet, handle) {
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return 0;
  return sheet.getRange(2, HANDLE_COLUMN, rows, 1).getValues()
    .filter((row) => normalizeHandle_(row[0]) === handle).length;
}

/** Designs this person entered in the last few minutes. */
function countRecentDesigns_(sheet, handle, now) {
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return 0;
  const since = now.getTime() - BURST_MINUTES * 60 * 1000;
  return sheet.getRange(2, 1, rows, HANDLE_COLUMN).getValues()
    .filter((row) => normalizeHandle_(row[HANDLE_COLUMN - 1]) === handle && row[1] instanceof Date && row[1].getTime() > since).length;
}

function hasDesign_(sheet, handle, colors) {
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return false;
  return sheet.getRange(2, 1, rows, FINGERPRINT_COLUMN).getValues()
    .filter((row) => normalizeHandle_(row[HANDLE_COLUMN - 1]) === handle)
    .some((row) => {
      const other = decodeSignature_(String(row[FINGERPRINT_COLUMN - 1]));
      return !!other && other.every((value, i) => Math.abs(value - colors[i]) <= SAME_DESIGN_TOLERANCE);
    });
}

/** The grid as numbers from 0 to 255, or null if it isn't one. */
function decodeSignature_(signature) {
  if (signature.length !== (SIGNATURE_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+$/.test(signature)) return null;
  // Apps Script bytes are signed.
  return Array.prototype.map.call(Utilities.base64Decode(signature), (b) => b & 0xff);
}

function bonusFor_(designs) {
  if (designs < 1) return 0;
  return FIRST_DESIGN_BONUS + (Math.min(designs, MAX_DESIGNS_PER_HANDLE) - 1) * EXTRA_DESIGN_BONUS;
}

function nextEntryNumber_(sheet) {
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return 1;
  const numbers = sheet.getRange(2, 1, rows, 1).getValues()
    .map((row) => Number(row[0])).filter(Number.isInteger);
  return numbers.reduce((max, n) => Math.max(max, n), 0) + 1;
}

/** Reads the Settings tab. Dates are in the spreadsheet's time zone. */
function contestStatus_(now) {
  const rows = sheet_(SETTINGS_SHEET).getRange(2, 2, 3, 1).getValues();
  const opens = settingDate_(rows[1][0], 'Opens');
  let closes = settingDate_(rows[2][0], 'Closes');
  // A date with no time means midnight at its start. People mean the whole day.
  if (closes && Utilities.formatDate(closes, Session.getScriptTimeZone(), 'HH:mm') === '00:00') {
    closes = new Date(closes.getTime() + 24 * 60 * 60 * 1000 - 60 * 1000);
  }
  const on = rows[0][0] === true || /^(yes|y|true|on)$/i.test(String(rows[0][0]).trim());
  return { open: on && (!opens || now >= opens) && (!closes || now < closes), opens, closes };
}

function settingDate_(value, label) {
  if (value instanceof Date) return value;
  if (value == null || String(value).trim() === '') return null;
  // Failing keeps the contest closed, which is safer than ignoring a deadline.
  throw new Error(`Settings: "${label}" is not a date Google Sheets recognizes: ${value}`);
}

/** Runs once a day from a trigger. One job failing doesn't stop the other. */
function dailyCheck() {
  // Left over from an account the script has moved away from.
  if (Session.getEffectiveUser().getEmail() !== requiredProperty_('RUN_AS')) return;
  attempt_('Unsent requests', sendMissedRequests_);
  attempt_('Contest summary', sendContestSummary_);
}

/**
 * Lists requests whose notification never went out: the email failed, or the
 * script stopped between saving the row and sending.
 */
function sendMissedRequests_() {
  const sheet = sheet_(CUSTOMS_SHEET);
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return;
  const statusColumn = CUSTOMS_HEADERS.indexOf('Email status') + 1;
  const idColumn = CUSTOMS_HEADERS.length;
  // Newer rows may still be sending.
  const cutoff = new Date(Date.now() - 15 * 60 * 1000);
  const missed = sheet.getRange(2, 1, rows, idColumn).getValues()
    .filter((row) => /^(Pending|Notification failed)/.test(row[statusColumn - 1]) && !(row[0] > cutoff));
  if (!missed.length) return;

  const url = spreadsheet_().getUrl();
  const names = missed.map((row) => `- ${row[1]} (${row[2]})`).join('\n');
  MailApp.sendEmail({
    to: notifyEmail_(),
    name: 'Customs form',
    subject: `${missed.length} customs ${missed.length === 1 ? 'request' : 'requests'} you may have missed`,
    body: `The email for these requests didn't send. Their answers and photos are in the Sheet:\n\n${names}\n\n${url}`,
  });
  missed.forEach((row) => {
    const current = findRow_(sheet, idColumn, String(row[idColumn - 1]));
    if (current) sheet.getRange(current, statusColumn).setValue('Included in missed requests email');
  });
}

/** Sends nothing when there are no new entries. */
function sendContestSummary_() {
  const props = PropertiesService.getScriptProperties();
  const since = new Date(props.getProperty('LAST_SUMMARY_AT') || 0);
  // Locked so no entry can be dated before `until` but saved after this read.
  const { until, all } = withLock_(() => {
    const sheet = sheet_(ENTRIES_SHEET);
    const rows = sheet.getLastRow() - 1;
    const values = rows < 1 ? [] : sheet.getRange(2, 1, rows, ENTRIES_HEADERS.length).getValues();
    return { until: new Date(), all: values.filter((row) => normalizeHandle_(row[HANDLE_COLUMN - 1])) };
  });
  const fresh = all.filter((row) => row[1] instanceof Date && row[1] > since && row[1] <= until);
  if (!fresh.length) return;

  const items = fresh.slice(0, 100).map((row) =>
    `<li>#${escapeHtml_(row[0])} @${escapeHtml_(row[2])}${row[3] ? `: ${escapeHtml_(row[3])}` : ''}`
    + `${/^https:\/\//.test(row[4]) ? ` (<a href="${escapeHtml_(row[4])}">image</a>)` : ''}</li>`).join('');
  const count = `${fresh.length} new contest ${fresh.length === 1 ? 'entry' : 'entries'}`;
  const url = spreadsheet_().getUrl();
  MailApp.sendEmail({
    to: notifyEmail_(),
    name: 'Design contest',
    subject: `${count} (${all.length} total)`,
    body: `${count}, ${all.length} total.\n${url}`,
    htmlBody: `<div style="font-family:sans-serif;font-size:14px"><p>${count}, ${all.length} total.</p><ul>${items}</ul>`
      + `<p><a href="${escapeHtml_(url)}">Open the entries sheet</a></p></div>`,
  });
  props.setProperty('LAST_SUMMARY_AT', until.toISOString());
}

// ---------------------------------------------------------------
//  Shared helpers
// ---------------------------------------------------------------

function withLock_(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new RequestError('busy', 'A lot of people are sending right now. Try again in a minute.');
  try {
    const result = work();
    // Writes are buffered. Flush so the next request sees this row.
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function dailyCount_(name) {
  const [day, count] = (PropertiesService.getScriptProperties().getProperty(`COUNT_${name}`) || '').split(':');
  return day === today_() ? Number(count) || 0 : 0;
}

function checkDailyLimit_(name, limit) {
  if (dailyCount_(name) >= limit) {
    throw new RequestError('daily_limit', 'The form has reached its limit for today. Try again tomorrow.');
  }
}

function countOne_(name) {
  PropertiesService.getScriptProperties().setProperty(`COUNT_${name}`, `${today_()}:${dailyCount_(name) + 1}`);
}

function today_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

/** Trimmed text, or empty. Anything that isn't text wasn't sent by the site. */
function text_(value) {
  if (value == null) return '';
  if (typeof value !== 'string') throw new RequestError('invalid', 'The form data could not be read.');
  return value.trim();
}

/**
 * The leading apostrophe makes Sheets store the value as plain text. Without it,
 * "=..." would run as a formula, and "1/2" would turn into a date.
 */
function safeCell_(value) {
  const text = String(value == null ? '' : value);
  return text ? `'${text}` : '';
}

function escapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Row number holding this submission ID, or 0. */
function findRow_(sheet, idColumn, submissionId) {
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return 0;
  const index = sheet.getRange(2, idColumn, rows, 1).getValues().findIndex((row) => String(row[0]) === submissionId);
  return index === -1 ? 0 : index + 2;
}

function requiredProperty_(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error(`Script property ${name} is missing. Run setup() first.`);
  return value;
}

function notifyEmail_() {
  return requiredProperty_('NOTIFY_EMAIL');
}

function spreadsheet_() {
  return SpreadsheetApp.openById(requiredProperty_('SHEET_ID'));
}

function sheet_(name) {
  const sheet = spreadsheet_().getSheetByName(name);
  if (!sheet) throw new Error(`The "${name}" tab is missing. Run setup() to add it back.`);
  return sheet;
}

function subfolder_(name) {
  const root = DriveApp.getFolderById(requiredProperty_('FOLDER_ID'));
  const found = root.getFoldersByName(name);
  while (found.hasNext()) {
    const folder = found.next();
    if (!folder.isTrashed()) return folder;
  }
  return root.createFolder(name);
}

// ---------------------------------------------------------------
//  Setup. Run once from the editor, signed in to the account that sends the
//  emails and owns the Sheet. Safe to run again.
// ---------------------------------------------------------------

function setup() {
  const props = PropertiesService.getScriptProperties();
  const me = Session.getEffectiveUser().getEmail();
  // The script can belong to one account and run as another. Running this from
  // the wrong one would point the live form at a Sheet it can't open.
  const runAs = props.getProperty('RUN_AS');
  if (runAs && runAs !== me) {
    throw new Error(`Setup has to run as ${runAs}, but you're signed in as ${me}. To move to this account, delete the RUN_AS script property first.`);
  }
  props.setProperty('RUN_AS', me);
  if (!props.getProperty('NOTIFY_EMAIL')) props.setProperty('NOTIFY_EMAIL', me);

  // Starts fresh if the folder or Sheet was deleted or belongs to another account.
  const folder = openFile_(props.getProperty('FOLDER_ID'), (id) => DriveApp.getFolderById(id));
  if (!folder || !isOwnedBy_(folder, me)) {
    props.setProperty('FOLDER_ID', DriveApp.createFolder('Kirametki submissions').getId());
  }
  const file = openFile_(props.getProperty('SHEET_ID'), (id) => DriveApp.getFileById(id));
  if (!file || !isOwnedBy_(file, me)) {
    const home = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
    if (file) {
      // Shared from the account the script used before. Keep its rows and formatting.
      props.setProperty('SHEET_ID', file.makeCopy(file.getName(), home).getId());
    } else {
      const created = SpreadsheetApp.create('Kirametki submissions');
      props.setProperty('SHEET_ID', created.getId());
      DriveApp.getFileById(created.getId()).moveTo(home);
    }
  }

  const book = spreadsheet_();
  book.setSpreadsheetTimeZone(Session.getScriptTimeZone());
  addTab_(book, CUSTOMS_SHEET, CUSTOMS_HEADERS);

  const entries = addTab_(book, ENTRIES_SHEET, ENTRIES_HEADERS);
  // Plain text, so a handle like "1.10" isn't turned into a number.
  entries.getRange(2, HANDLE_COLUMN, entries.getMaxRows() - 1, 1).setNumberFormat('@');

  if (!book.getSheetByName(SETTINGS_SHEET)) {
    const settings = addTab_(book, SETTINGS_SHEET, ['Setting', 'Value', 'Notes']);
    settings.getRange(2, 1, 3, 3).setValues([
      ['Contest open', 'No', 'Yes or No'],
      ['Opens', '', 'Optional. Example: 2027-02-01 9:00 AM'],
      ['Closes', '', 'Optional. Example: 2027-02-21 11:59 PM. A date alone includes that whole day.'],
    ]);
    settings.getRange(2, 2).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).build());
    settings.getRange(3, 2, 2, 1).setNumberFormat('yyyy-mm-dd h:mm am/pm');
    settings.getRange(6, 1).setValue(`Dates use this time zone: ${Session.getScriptTimeZone()}`);
    settings.autoResizeColumns(1, 3);
  }

  if (!book.getSheetByName(TALLY_SHEET)) {
    const tally = book.insertSheet(TALLY_SHEET);
    tally.getRange('A1').setFormula(tallyFormula_());
    tally.getRange('C1').setFormula(
      `=ARRAYFORMULA(IF(ROW(B1:B)=1,"Bonus entries",IF(B1:B="","",${FIRST_DESIGN_BONUS}`
      + `+(IF(B1:B>${MAX_DESIGNS_PER_HANDLE},${MAX_DESIGNS_PER_HANDLE},B1:B)-1)*${EXTRA_DESIGN_BONUS})))`);
    tally.setFrozenRows(1);
  }

  const blank = book.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0) book.deleteSheet(blank);

  subfolder_('Customs');
  subfolder_('Contest');

  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'dailyCheck')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('dailyCheck').timeBased().everyDays(1).atHour(8).create();

  MailApp.sendEmail({
    to: notifyEmail_(),
    subject: 'Customs form setup is working',
    body: `Requests and contest entries are saved here:\n${book.getUrl()}`,
  });
  console.log(`Setup finished. Sheet: ${book.getUrl()}`);
}

/** The file or folder, or null if it's missing, in the trash, or not shared with this account. */
function openFile_(id, open) {
  if (!id) return null;
  try {
    const file = open(id);
    return file.isTrashed() ? null : file;
  } catch {
    return null;
  }
}

function isOwnedBy_(file, email) {
  const owner = file.getOwner();
  return !!owner && owner.getEmail() === email;
}

/** Groups handles the same way normalizeHandle_ does, including rows typed by hand. */
function tallyFormula_() {
  const cleaned = `TRIM(REGEXREPLACE(TRIM(LOWER('${ENTRIES_SHEET}'!C2:C)),`
    + `"^(https?://)?(www\\.)?(instagram\\.com/)?@?([^/?#]*).*$","$4"))`;
  return `=QUERY(ARRAYFORMULA(${cleaned}),"select Col1, count(Col1) where Col1 <> '' group by Col1 `
    + `order by count(Col1) desc label Col1 'Instagram handle', count(Col1) 'Designs'",0)`;
}

function addTab_(book, name, headers) {
  const existing = book.getSheetByName(name);
  if (existing) return existing;
  const sheet = book.insertSheet(name);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  return sheet;
}
