// Design contest on the Build page. Opening, closing, and dates are controlled
// from the Settings tab of the Google Sheet (see apps-script/README.md).

// Set to false once the contest is over, so the Build page stops checking for it.
export const CONTEST_ENABLED = true;

export const CONTEST_TITLE = "kirametki's 2.5k design contest";

// Shown under "Contest rules" in the entry dialog. The 20-design limit
// and the bonus entries are also set in apps-script/Code.gs, so change them in both places.
export const CONTEST_RULES = [
  'Make your creature with the kirametki designer. You can enter up to 20 designs.',
  'The winning design is chosen by votes, and I make it for the winner.',
  'Your first design adds 10 entries to the giveaway, and each one after adds 1 more. To be in the giveaway, follow the steps in the Instagram post too.',
  'There are two winners: one for the contest and one for the giveaway. One person can’t win both.',
  'All countries can enter. I pay for shipping, and the winner pays any customs fees or duties.',
  'If I can’t ship to the winner’s country, I choose a new winner.',
  'Winners under 18 need a parent or guardian’s okay before sending a shipping address.',
  'Designs sent by Instagram DM count too.',
  'This contest and giveaway are not sponsored, endorsed, or administered by Instagram.',
];
