# Daypace

[Open Daypace](https://mwmeyers03.github.io/daypace/)

A weekly spending tool for quick decisions. Try a price before recording it to see the effect on today, tomorrow and the weekend. Set money aside for upcoming plans, mark them paid and repeat frequent purchases from the shortcuts.

## Start

Select **Set my budget** to replace the sample week. Enter a weekly discretionary amount in US dollars, what you already spent this week and how much of that was today. Saturday and Sunday can each have equal, 1.5× or double the weekday share. On a phone, add the site to your home screen for quick access.

The plan renews every Monday in local time. Daypace divides the remaining amount across the remaining days using whole cents and your weekend preference. It sets today's share before subtracting today's regular purchases. The price preview assumes you stop after that purchase. The chart assumes you use the rest of today's share. Unspent money or overspending changes the next day's share. Set-asides expire at the end of Sunday. Converting a set-aside to a paid expense preserves the daily allocation.

## Data

The app runs in your browser. It stores your log in local storage under the site's origin. Entries are never uploaded by Daypace. No bank connection, analytics or server account is involved. Other pages on the same origin can technically access the same storage, so avoid entering sensitive details. Switching browsers, removing site data or using a separate home-screen installation can leave you without your log. Use **Backup & help** to save or restore an unencrypted JSON copy.

## Development

Serve the repository as a static site. No build or dependency installation is needed. Run `node test.cjs` for deterministic allocation, paid reserve, calendar and input checks. Offline mode uses a service worker on HTTPS. Update its cache version in sw.js whenever changing a cached asset.

The illustration and icon are SVGs. Inter is bundled under the SIL Open Font License in inter-LICENSE.txt.
