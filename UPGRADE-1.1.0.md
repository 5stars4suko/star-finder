# Upgrade Star Finder to v1.1.0

The update adds server booster rewards, exclusive promotional channels, a separate partnership request panel, and a private partnership ticket workflow. Existing v1.0 registrations, invites, advertising ranks, tickets and partnerships are preserved when the same persistent volume is used.

## Step 1 — Check your current Railway service

1. Open https://railway.com/dashboard and click your existing Star Finder project, then the bot service.
2. Open Variables and make sure DISCORD_TOKEN and GUILD_ID are still set. Do **not** put either a real token or a filled-in .env file on GitHub.
3. Check that your existing persistent data volume is attached to the same service, normally at /app/data. Keep that volume (make a backup beforehand if your Railway plan supports it). Do not delete, wipe, or replace it. Keep any existing DATA_DIR setting unchanged if it points to your volume.
4. If your original bot is already in use but has **no** persistent volume, back up and migrate its current data before deploying. A redeploy could otherwise lose registrations and invite counts; attaching an empty volume does not recover old ephemeral data.

## Step 2 — Upload the update to the same GitHub repository

1. Extract the v1.1.0 ZIP on your PC.
2. Go to https://github.com and open the repository that Railway already uses for Star Finder.
3. Open the repository's main branch (or whichever branch your Railway service is configured to deploy). Click Add file → Upload files.
4. Drag the extracted **contents**, including src/ and test/, into the upload area. Do not upload the ZIP itself or create an extra nested folder.
5. Confirm package.json and Dockerfile are still at the repository root. The src and test folders should retain their filenames and structure.
6. Use commit message “Star Finder v1.1.0 - boosters and partnership tickets” and commit the changes. Existing files with the same paths are updated.

The root should contain src/, test/, Dockerfile, package.json, railway.json, README.md, UPGRADE-1.1.0.md, .env.example, .gitignore and .dockerignore. The real .env file and the data directory must stay private and outside GitHub.

## Step 3 — Deploy on Railway

1. Return to the **same Railway service**. GitHub-linked services normally start a new deployment after you commit to the configured branch.
2. Open Deployments, check the new commit, and wait for the build to succeed. If autodeploy is off, enable it or use Railway's **Deploy Latest Commit** command from the command palette. A plain redeploy of an old deployment can use old code instead.
3. Open its live logs. Look for “Star Finder v1.1.0 online in [your server]” and the guild command registration message.
4. Confirm the bot appears online in Discord. No new Discord application, token or public domain is necessary.

If you have not deployed v1.0 at all yet, instead follow the first-time Discord application and Railway steps in README.md using this updated ZIP.

## Step 4 — Run setup again

1. In Discord, open Server Settings → Roles. Ensure the bot's own role sits **above** the roles it manages.
2. Run /setup from an Administrator account.
3. Wait for setup and the existing booster sync to finish. Setup reuses the old resource IDs, refreshes its managed permission overwrites, creates missing roles/channels and updates panels. It does not remove unrelated channels or delete published partnership advertisements.
4. You should now see the STAR BOOSTERS category:

   - #booster-perks — rewards and interactive status/leaderboard panel
   - #booster-lounge — private to active boosters and staff
   - #booster-advertising — visible publicly, active boosters with approved SMPs may promote
   - #booster-partnerships — active boosters with an approved SMP and approved partnership may promote
   - #booster-giveaways — exclusive entry and winner eligibility for active boosters

5. In PARTNERS & RECRUITMENT, #partnership-requests contains the request panel while #partnerships remains the approved-ad feed. Setup removes only the previously recorded bot-authored request panel from the old feed. Existing ads are preserved. If old persistent panel metadata was lost, the unmatched old panel may need to be deleted manually.

## Booster rewards

The bot detects Discord's actual active boost timestamp; it does not trust someone merely having the Star Booster role. Existing active boosters qualify using Discord's reported continuous boost date, and the bot reconciles the roster on startup, setup and hourly. Live changes also synchronize through Discord guild member update events. The same Server Members intent used by v1.0 invite tracking must remain enabled.

| Continuous boost duration | Reward |
| --- | --- |
| Immediately | Star Booster role, booster promotions, lounge, exclusive giveaway eligibility, ad accent/headline, directory badge, 50% default advertising cooldown |
| 30 days | Loyal Booster role |
| 90 days | Claim 3 days of featured placement |
| 180 days | Claim 7 days of featured placement |
| 365 days | Legendary Booster role and claim 14 days of featured placement |

Active boosters can also request seven days of featured advertising each calendar month. A staff member must approve each featured request. The monthly allowance is shared with Premium; milestone requests are limited to once per account, even after stopping and starting a boost. Rejected requests can be handled by staff using /feature if an exception is appropriate. Already-approved featured placements run their awarded duration; active booster roles, badge for new directory/ad results, channel access and cooldown perks end when boosting stops. This is a single active-boost benefit, not a count of how many boosts an individual pays for.

### Member commands

- /booster status — perks, dates and reward eligibility
- /booster bump — advertise in the booster advertising channel; channel:Booster partnerships for approved partnerships
- /booster claim reward:Monthly feature — request a placement; choose a registered SMP ID if you have more than one
- /booster claim reward:3 months / 6 months / 12 months — loyalty placements
- /booster leaderboard — active boosters by longest continuous duration
- /adstyle — custom accent color and headline for active boosters or Premium members

All ads share the same per-advertiser cooldown. Premium and booster reductions use the better discount rather than multiplying the two. Change the booster cooldown with /config settings boosterpercent:50 (50 means 50% of the normal cooldown). Start an exclusive giveaway using /giveaway with booster:True; eligibility is checked both at entry and when winners are selected.

## New partnership flow

1. Applicant opens #partnership-requests and presses Request partnership (or runs /partner).
2. They enter a valid Discord invite and their advertisement in the form. Star Finder opens a private ticket automatically and records a link in the private partnership approval queue.
3. Staff claim the ticket. Applicant sends proof of ownership/permission, tells staff which pings they are requesting, and discusses partnership terms in the ticket.
4. Once agreed, staff press **Decide ping terms**. Enter Star Finder's ping (none, here, or everyone), the partner server's agreed ping, any additional conditions, and YES to confirm proof was reviewed.
5. Staff press **Approve & publish**. The bot refuses approval if the terms were not recorded, the ticket is closed, or the invite is invalid. The advertisement appears in #partnerships, with the exact Star Finder ping selected by staff. Selecting none produces no ping.
6. Staff can reject instead, or close the ticket after approval. The transcript is saved in the private transcripts channel. Closing a still-pending partnership ticket withdraws the application; it cannot be published afterward. Evidence is not included in the public advertisement. Transcript attachment links may expire, so review proof before closing.

There are no automatically selected mass pings for new partnerships. Staff decide each one. The optional /config partnershipping command changes the suggested value in the terms form by server size, with no-ping as the default.

### Optional: allow Star Finder to send agreed @here or @everyone

If staff decide an actual broadcast ping, the bot needs Discord's Mention @everyone, @here, and All Roles permission **only in #partnerships**.

1. Right-click #partnerships → Edit Channel → Permissions.
2. Add/select the Star Finder bot member or its dedicated bot role under the channel's advanced permissions.
3. Allow **Mention @everyone, @here, and All Roles**. Save. Do not grant this to @everyone.
4. Return to the pending partnership ticket and press Approve & publish again.

No permission change is required for a no-ping partnership. The staff decision is the only source of the notification for a new ticket; an applicant cannot cause a ping by putting @everyone in their advertisement. Re-running setup preserves an existing bot mention grant in the ad channel.

## Checks

- Confirm all old registrations, invite totals and approved partnerships still exist.
- Verify the partnership panel is separate from the feed.
- Submit a test partnership. Check that a private ticket opens, that other ordinary members cannot see it, and that staff cannot approve before recording proof and terms.
- Test an agreed no-ping post, then (if desired, in a test guild) the actual agreed ping after enabling the channel-specific permission. Close the ticket and inspect the transcript.
- Test with an actual active booster account. Run /booster status and confirm the role, private lounge and promo channel. Try /booster bump with an approved SMP and verify cooldown behavior.
- Set a short test giveaway with booster:true and verify non-boosters cannot enter.

Offline tests validate the rank system, datastore migration, reward durations, repeated claims, cooldowns, ping bracket logic and proof/terms approval gating. Live Discord interactions still require testing in your server; this build environment could not connect to the Discord dependency registry or your Discord bot.
