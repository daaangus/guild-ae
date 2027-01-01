// The version and the patch notes on the About page (js/about.js). The first entry is the version the page says it is.
// For every release: add an entry on top, before the page goes live, with the version, the day it goes live (or leave the day out until it is known) and one short line per change.
// Everyone can read this file on GitHub, so never name a player, a guild or anything from the guild's data.
// A line that gives away the 'sleep' permission is written as { sleep: 'the line' }: only people who have that permission see it (build/sleep-access.js).
window.GUILD.notes = [
  ['1.41', '2027-01-01', ['Fixed: right after an update, the page could mix old and new files, and show an old version number or an empty page.', 'Fixed: when the page loaded slowly, your Target finder settings and the saved galaxies and player levels could be wiped. Saved data now always loads first, and an empty page can no longer be saved over it.']],
  ['1.4', '2027-01-01', ['Blobwatch, under Scout: paste a base\u2019s page, or its astro\u2019s page from the map, to see how big the blob there is and how it changed since an earlier paste.', 'Filter blobs by minimum total fleet, galaxy and guild.', 'Your own fleets count in Blobwatch only at bases with fleets from 3 or more players. Everywhere else they stay private.']],
  ['1.34', '2027-01-01', ['The version number under the name at the top left, and this About page with patch notes.']],
  ['1.33', '2027-01-01', ['A quick tour of the Target finder, the Attack planner and Execute for new members. The button on the Settings page shows it again.', 'The Paste help button at the paste box lists every game page you can paste there.', 'Your own bedtime and wake time on Events are now one small line under the list.']],
  ['1.32', '2027-01-01', ['Shorter notifications: two lines on a phone, three at most on a computer.']],
  ['1.31', '2027-01-01', ['One Settings page for alerts, time and your account.', 'Alerts are on by default. Turn each kind on or off, and get up to five alerts for it at different times.', 'On the Admin page, Categories is now called Permissions and Groups is called Data Access, and categories can be put in any order.']],
  ['1.3', '2027-01-01', ['Push notifications for timers that are about to end, on computers and phones.']],
  ['1.26', '2027-01-01', [{ sleep: 'Sleep data has its own permission. Anyone without it sees no sign of it.' }]],
  ['1.25', '2026-12-31', ['Attack history at the bottom of the Attack planner, with your profit and margin for each player.', 'Each jump gate can have a guild, and your own guild is on your account.', 'The Invasion report has boxes for your total trade routes and repair costs.', 'New attacks are named after the base\u2019s owner and coordinates.', 'The Target finder opens on the tab you used last, and Execute always opens Events.', 'Recycler fleets leaves out recyclers at your own bases.', 'Your account settings are in groups.']],
  ['1.24', '2026-12-31', ['Fixed: pasting the page of one astro hid the other bases saved in that galaxy.']],
  ['1.23', '2026-12-31', ['All your attacks in one list or timeline.', 'Categories with their own permissions, for the people who run the guild page.', 'The server buttons at the top now work for every page.', 'The Target finder is tidier: Your range is at the top, and \u201cBy profitability\u201d is now \u201cBy vulnerability\u201d.', 'Pasted reports no longer fill the top of Battle History.', 'Fixed: a refresh erased the saved Invasion report.']],
  ['1.22', '2026-12-31', ['Home shows how old the player levels and your own tech are.', 'Pick your time zone, and the ages where colors change.', 'Threats has its own heading.', 'Name changes points out players whose guild tag changed.']],
  ['1.21', '2026-12-31', ['Events shows all your recycler fleets, and the Recyclers tab is gone.', 'Today is now called Events, with less on it.', 'Set your own bedtime and wake time.', 'All times are in your local time.']],
  ['1.2', '2026-12-30', ['Groups decide who sees which server.']],
  ['1.11', '2026-12-30', ['Your account page keeps your own tech, and fills it in wherever a tool asks for it.', 'Fixed: the page could get stuck on \u201cLoading guild data\u201d.']],
  ['1.1', '2026-12-30', ['Sign in with a made-up username and password instead of an email address.']],
  ['1', '2026-12-30', ['The Tech reader is now called Battle History.', 'An Admin page with the member list and name changes.', 'Links to the game share one window.', 'The top bar keeps all its buttons in narrow windows.']],
];
