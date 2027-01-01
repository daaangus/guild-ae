# guild-ae

Shared Astro Empires tools for one guild. The page is static and runs on GitHub Pages from the main branch. Logins (Discord, or a made-up username and password) and data live in Supabase.

- `db/setup.sql`: tables and access rules. Run it in Supabase's SQL Editor. It is safe to run again.
- `db/make-owner.sql`: run once, after the owner's first sign-in.
- `js/config.js`: the Supabase address and publishable key. Both are public values. Never put a secret key in this repository.
- `index.html`, `js/guild.js`: sign-in and waiting for approval.
- `db/admin-role.sql`: adds the Admin level to a database set up before it existed.
- `db/email-sign-in.sql`: adds email and password accounts to a database set up before them. Supabase also needs Email switched on with "Confirm email" off, because the page has no way to send email. Emails are therefore never proven, so approve people by asking them.
- `db/release-1.sql`: the two above in one, for the live database. All of it happens or none of it.
- `db/release-1.2.sql`: groups, and access by server, for the live database. `test/groups.sh` checks it.
- `db/release-1.1.sql`: usernames in place of emails, for the live database. It also erases the email that Discord sign-in passes along, now and after each sign-in. The page turns a username into an address ending in `@guild-ae.invalid`, which can never exist, and the database refuses any other for a new password account.
- `js/groups.js`: the Data Access tab (groups) of the Admin page, where the owner decides who sees which server. Each member's tools show only their own servers (`readGroups` in `js/store.js`). The database side is `db/release-1.2.sql`, to run before this page goes live. It copies the members and records to the `backup` schema first.
- `js/categories.js`: the Permissions tab, where the owner makes categories and ticks what each allows, and puts them in order (`pos`, set by `order_categories` in `db/release-1.31.sql`, which goes in before the page). `GUILD.can(permission)` and `GUILD.canTab(tab)` in `js/store.js` say what the member's category opens, so ask those and never the role. A new page needs `tools` unless `NEEDS` in `js/store.js` says otherwise. The database side is part 7 of `db/setup.sql`; `db/release-1.23.sql` adds it to the live database, to run before this page goes live. `test/categories.sh` and `test/categories.js` check it.
- `build/sleep-access.js`: everything about when players sleep (the `sleep` permission) is only there for categories the owner ticked it for. Without it `js/open.js` removes its page and doesn't load its scripts, and the database gives out no combat ticker items (`days`). Ask `GUILD.can('sleep')` before showing, naming or saving anything about it. A member's own bedtime and wake time are not part of this. The database side is part 8 of `db/setup.sql`; `db/release-1.26.sql` adds it to the live database, to run before this page goes live. `test/sleep-access.sh` and `test/sleep-access.js` check it.
- `js/members.js`: the member list on the Admin page. `build/guild-only.js` adds that page and the Settings page to the tools.
- `tools.html`, `js/tools/`: the tools. These are built by `build/build.js` from the source page, so change the source and build again instead of editing them.
- `build/rename.js`: names, tab order and left-out panels that only this page uses. `build/build.js` applies it after building.
- `js/store.js`: where the tools save, and which data is shared or private. `js/open.js` starts the tools once a member is approved.
- `js/account.js`: the account button at the top right, and its menu. Both pages use it.
- `js/accountpage.js`: the Settings page: one setting per line in three groups, Alerts, Time (sleep times, time zone, ages for colors) and Account (player name, guild and tech on each server), with a tab for each indented under Settings in the list of tools, which jumps to it. `test/groups-tabs.js` checks them. `GUILD.guild(server)` gives the member's guild: the tag typed there, or else the one pasted pages last showed next to their name. A tool that uses the sleep times shows them in a small, quiet line under its list with a link here (`GUILD.sleepBox`).
- `js/tech.js`: a member's own technology levels: reading the game's Technologies page or levels typed by hand, asking for it after the first visit's names, and filling it in on the tools. Private to that member.
- `js/tour.js`: a three-card tour (Target finder, Attack planner, Execute) that opens once for a new member, right after the first visit's questions. Members who gave their names before it existed never get it by themselves; the Settings page has a button for it. `build/tour.js` puts it in the tools. `test/tour.js` checks it.
- `js/paste-help.js`: the Paste help button at the paste box, which lists every game page the box reads. A new page the box learns to read (`sortOut` in `js/tools/16.js`) goes in this list too, behind the same permission. `build/paste-help.js` puts it in the tools. `test/paste-help.js` checks it, pasting one of each page.
- `js/uploads.js`: the "Last uploads" panel on Home: the age of each server's player levels and of the member's own tech. `GUILD.ages()` holds the color limits in days.
- `js/times.js`: every time is shown in the viewer's own time zone, and a line under the top bar says so. Moments are saved in milliseconds. Times from the game's reports are saved as the game wrote them, in server time (GMT+1), and changed only when shown: use `GUILD.localTime`, `GUILD.serverMs` and `GUILD.serverStamp`.
- `js/alerts.js`: push notifications for the timers on Events: the Alerts card on the Settings page, and the list of coming timers it hands to the database. `sw.js` shows what arrives and never keeps copies of the page. An alert is two lines on a phone and three at most on a computer, with the one the device adds: `brief` words the title and details, `sw.js` puts the time in front and leaves the details off on phones. `manifest.webmanifest` lets an iPhone add the page to its Home Screen, which it needs for alerts.
- `db/release-1.3.sql`, `db/guild-alerts.js`: the database side and the sender, a Supabase Edge Function named `guild-alerts` with "Verify JWT" off. Both go in before the page does. The signing keys are made on the first call and stay in the database.
- `build/no-open-base.js`: takes the "Open next base" buttons out of the Target finder. `build/build.js` applies it last.
- `build/keep-galaxy.js`: a paste that shows only part of a galaxy, such as one astro's page, is added to what is saved there and never replaces it. `build/build.js` applies it last. `test/galaxy.js` checks it.
- `build/no-top-reports.js`: takes the pasted reports off the top of Battle History, where only a side without a player name still shows. `build/build.js` applies it near the end.
- `js/nameflags.js`: guild tag changes to check, on the Name changes tab. `js/store.js` compares every shared paste with the tag each player last had (`sight`) and saves one shared `nameflag` item per player whose tag changed. Nothing is renamed until an officer says so.
- `js/zone.js`: the time zone a member can pick on the Settings page. It makes the browser's own `Date` follow that zone, so tools need nothing special. Without a pick it does nothing. `test/zone.js` compares it with real zones.
- `js/display.js`: the time zone and color age settings on the Settings page. Color anything by age with `GUILD.colorTone(kind, ms)`, never with fixed limits.
- `js/server.js`: the server buttons in the top bar are one switch for the whole page. A tool asks `GUILD.server()` and never has server buttons of its own. `build/one-server.js` puts this in the tools.
- `js/links.js`: on a computer, opens links to the game in one shared window.
- `js/import.js`: on phones, a Paste button and a Saved pages button in place of the paste box. Saved pages are web archives the member saved from Safari. `build/saved-pages.js` makes the tools count a saved page from when it was saved. `test/import.js` checks it.
- `js/attacks.js`: the front page of the Attack planner: every attack on the picked server, as a list by stage or as a timeline. `build/attack-list.js` puts it in the tools, in place of a tab for each attack. `test/attacks.js` checks it.
- `build/attack-names.js`: an attack without a typed name is called "Base owner - coordinates" (`GUILD.ownerName` in `js/store.js`), or the coordinates alone while no page has shown the owner. The name is never saved, so it follows the target until one is typed. `test/attack-names.js` checks it.
- `build/keep-tabs.js`: the Target finder opens on the tab used last (list, map or threats), kept per member as `ae-tf-view`, and Execute always opens Events, or the first Execute page the member can see. `test/keep-tabs.js` checks it.
- `js/history.js`: the attack history at the bottom of the Attack planner: profit and margin for each player the member attacked. It copies each battle from the Invasion report into a private record of its own (`hit-...`), so it outlives that report. `build/attack-history.js` puts it in the tools. `test/history.js` checks it.
- `build/invasion-costs.js`: takes the credits page screenshots out of the Invasion report and puts one box each at the top for the total trade routes and total repair costs (`css/costs.css`). They are saved in the member's own report, per server. `test/costs.js` checks it.
- `js/gates.js`: the guild box in each jump gate's row on Jump gates & wormholes, which suggests and fills in known guild tags. The pick is a shared `gateguild` item of its own, so pasting or editing a gate never loses it. `build/gate-guilds.js` puts it in the tools. `test/gates.js` checks it.
- `build/parts/recyclers.js`: the Recycler fleets panel on Events. It leaves out recyclers parked at the member's own bases, known from their Empire page or from any page that names the base's owner (`GUILD.baseOwner` in `js/store.js`), whichever is newer. `test/events.js` checks it.
- `tools.html?add`: lets an officer or admin add the data saved on the earlier page. The data file itself never goes in this repository.
- `build/preview.js`: makes a private preview with a made-up guild and a banner. It writes outside this repository and must never be published as the real page.
- `build/preview-signin.js`: the same for the sign-in page.
- `vendor/`: PDF reading and picture making libraries.
- `test/`: checks of the access rules and screens against a local Postgres database.

Shared guild intel goes in the `records` table. Attack plans, Execute items and each member's own pages go in `private_records`, which only that member can read.

Never commit guild data, a Supabase secret key or a Discord client secret.
