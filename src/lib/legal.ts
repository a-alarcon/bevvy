// Terms and Privacy texts for the Help page.
// shortcut: plain-language drafts written for review, not by a lawyer. Fill in CONTACT_EMAIL and have them checked before launch.

/** Where people write about their data or these terms. */
export const CONTACT_EMAIL = '[your contact email]';
export const LEGAL_UPDATED = '4 December 2026';

export type DocSection = { heading: string; body: string };

export const TERMS: DocSection[] = [
  {
    heading: 'Using Bevvy',
    body: 'Bevvy is an app for logging the drinks you try, finding cafes and sharing with friends. By making an account you agree to these terms. You need to be at least 13 years old to use Bevvy.',
  },
  {
    heading: 'Your account',
    body: 'Keep your sign-in email to yourself. You are responsible for what is posted from your account. Pick a username that is not someone else’s name or brand.',
  },
  {
    heading: 'What you post',
    body: 'Your sips, photos, comments, lists and reviews stay yours. By posting them you let Bevvy store and show them to the people your visibility setting allows (Public, Mutuals or Only me). Only post photos you took or have the right to share.',
  },
  {
    heading: 'Be kind',
    body: 'No harassment, hate, spam, fake reviews, or posts about a cafe you never visited. Don’t post other people’s private details. You can report, mute or block anyone, and we may remove posts or accounts that break these rules.',
  },
  {
    heading: 'Cafes and maps',
    body: 'Cafe details, hours and ratings come from Bevvy members and map services such as OpenStreetMap. They can be out of date, so check before you travel. Bevvy is not linked to the cafes listed in it.',
  },
  {
    heading: 'No guarantees',
    body: 'Bevvy is provided as it is. We do our best to keep it running and your data safe, but we can’t promise it will always be available or free of mistakes.',
  },
  {
    heading: 'Leaving',
    body: 'You can delete your account at any time from Account settings. That removes your profile and everything you posted.',
  },
  { heading: 'Changes', body: 'If these terms change in an important way, we’ll tell you in the app first.' },
  { heading: 'Contact', body: `Questions? Write to ${CONTACT_EMAIL}.` },
];

export const PRIVACY: DocSection[] = [
  {
    heading: 'What we keep',
    body: 'Your sign-in email; your profile (name, username, bio, home city, Instagram handle and photo); what you log (drinks, ratings, notes, prices, photos and the spot); and what you do in the app: follows, likes, comments, lists, bookmarks, favorites, events you’re going to, mutes, blocks, reports and suggestions. Bug reports include your phone model and app version if you leave that box ticked.',
  },
  {
    heading: 'Your location',
    body: 'Location is only used on your phone, when you ask for it: to center the map, for “Near you” and for “Nearby”. We don’t save where you are. The only places saved are the spots you log sips at and any pin you drop when suggesting a new spot.',
  },
  {
    heading: 'Who sees what',
    body: 'Public sips are visible to everyone on Bevvy, Mutuals sips only to people you follow who follow you back, and Only me sips just to you. Your profile name, username, bio and photo are visible to other members. You can hide sections of your profile and your sips map in Account settings.',
  },
  {
    heading: 'Where it’s stored',
    body: 'Your data is stored with our database and hosting provider, Supabase. Spot searches go to Komoot’s Photon search (OpenStreetMap data); they include what you type, not who you are. Some settings are kept only on your phone.',
  },
  { heading: 'What we don’t do', body: 'We don’t sell your data, show ads, or use tracking or advertising tools.' },
  {
    heading: 'Your choices',
    body: 'You can change or remove your profile details and photo at any time, download everything you’ve put into Bevvy from Account settings › Download my data, and delete your account there too, which removes your data from Bevvy.',
  },
  {
    heading: 'Your rights',
    body: `Under the Philippine Data Privacy Act of 2012 you can ask to see, correct or delete your personal data, and object to how it is used. Write to ${CONTACT_EMAIL} and we’ll reply within 30 days.`,
  },
  { heading: 'Changes', body: 'If this policy changes in an important way, we’ll tell you in the app first.' },
];
