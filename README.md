# Daypace

[Open Daypace](https://mwmeyers03.github.io/daypace/)

A weekly spending tool for quick decisions. Try a price before recording it to see the effect on today, tomorrow and the weekend. Set money aside for upcoming plans, mark them paid and repeat frequent purchases from the shortcuts.

## Start

Select **Set my budget** to replace the sample week. Enter a weekly discretionary amount in US dollars, what you already spent this week and how much of that was today. Saturday and Sunday can each have equal, 1.5× or double the weekday share. On a phone, add the site to your home screen for quick access.

The plan renews every Monday in local time. Daypace divides the remaining amount across the remaining days using whole cents and your weekend preference. It sets today's share before subtracting today's regular purchases. The price preview assumes you stop after that purchase. The chart assumes you use the rest of today's share. Unspent money or overspending changes the next day's share. Set-asides expire at the end of Sunday. Converting a set-aside to a paid expense preserves the daily allocation.

## Automatic bank sync

The Windows edition can fetch purchases from selected US accounts. The public website only imports files. The two editions keep separate logs. Use Backup & help to migrate your plan before connecting. Use one edition for ongoing tracking.

1. [Download the Windows source bundle](https://github.com/mwmeyers03/daypace/archive/refs/heads/main.zip), extract it, and open **Start Daypace.cmd**. It requires Windows and [Node.js 20 or newer](https://nodejs.org/). Keep the local window open while using Daypace. It serves the app on 127.0.0.1 port 47381.
2. Restore an existing backup or set your weekly amount. Skip opening spend for purchases that you will import.
3. Check [Plaid Trial eligibility](https://support.plaid.com/hc/en-us/articles/39994173227159-What-is-the-Plaid-Trial-plan). Eligible developers can [apply for a free Trial](https://dashboard.plaid.com/signup) with identity verification. Check the dashboard shows **Trial** before proceeding. The app cannot verify billing status. Do not upgrade or use paid credentials if you want to avoid fees. [Plaid limits the free plan to 10 production Items](https://support.plaid.com/hc/en-us/articles/16194695660311-Can-I-use-Plaid-for-free). Repeated connections can consume that limit. Institutions and accounts may vary.
4. In the **local Windows app** choose **Bank sync** and save your own Trial client ID and production secret from Plaid. Never paste these in chat, a public website or your repository. Select **Connect a bank**, then **Continue to Plaid**. Only enter bank details in Plaid or your bank's authorized sign-in flow.
5. Return to Daypace, choose **Finish linking**, check the spending accounts and set the first date to include. Choose **Save accounts and sync**. Use Reconnect for login issues with an existing account. If the bank is still preparing its data, try Sync now later.

The private app requests the Transactions product. It checks on launch and approximately every four hours while the page is active. A suspended or closed page catches up next time it opens. It reads up to 35 days back and uses the purchase date when available. Bank updates can be delayed. The app adds new posted USD charges. It skips pending transactions, credits, refunds, likely card payments, and transfers. It does not automatically change old entries after reversals or corrections. Review misclassified purchases, bills, set-asides and refunds manually. If a purchase used reserved money, release the matching set-aside after it imports.

Transaction IDs are hashed to avoid repeat imports. A match by date and amount against a manual or CSV entry is held for review. Edited entries retain their identity and deleted imports stay excluded. Disconnect revokes the linked Item through Plaid. Pause stops Daypace's checks. Disconnect before deleting the app or clearing keys. The connector saves keys and account selections in a [Windows user-protected file](https://learn.microsoft.com/en-us/dotnet/standard/security/how-to-use-data-protection) under %LOCALAPPDATA%/Daypace. Protect your Windows login and use a trusted browser profile.

## Import a bank CSV

Use **Import** (the bank icon on a phone) after saving a plan. Choose an English-language Discover Card, Chase card or Chase checking activity CSV. The app recognizes common US date, Description and Amount fields. Confirm whether purchases are positive or negative, review the selected charges and add them as one batch. CSV files stay local. To avoid duplicate spending, leave any opening totals or overlapping purchases unchecked. CSV matching uses date, amount, description and the occurrence number within each file. Identical charges across two different accounts can require a manual correction. Follow the same workflow for later exports.

## Data

The log uses browser local storage. The Windows connector communicates directly with Plaid. It never sends bank credentials or transactions to GitHub Pages. Other pages on the same origin can access the same storage. Switching browsers, removing site data or using a separate home-screen installation can leave you without your log. Use **Backup & help** to save or restore an unencrypted JSON copy. It excludes connection keys.

## Development

Serve the repository as a static site for file import or launch desktop.cjs for the private edition. No build or package installation is needed. Run `node test.cjs` for budget checks and `node bank-test.cjs` for offline tests with generated data. The Windows connector uses [Hosted Link](https://plaid.com/docs/link/hosted-link/) and [Transactions](https://plaid.com/docs/api/products/transactions/). Offline mode uses a service worker on HTTPS. Update its cache version in sw.js whenever changing a cached asset.

The illustration and icon are SVGs. Inter is bundled under the SIL Open Font License in inter-LICENSE.txt.
