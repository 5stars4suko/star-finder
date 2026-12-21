# Star Finder — Discord bot

**Version 1.3.0 · by 5stars4suko**

Star Finder is a single-community Discord bot for SMP discovery, ranked advertising, invites, launch notifications, partnerships, staff recruitment, tickets, premium, server booster rewards and giveaways. It uses Discord.js 14 and a persistent JSON datastore. It does not require a web server or a public domain.

## Upgrading an existing bot?

Open **UPGRADE-1.3.0.md** for the channel appearance update, and **UPGRADE-1.2.0.md** for the staff feature guide. Keep your existing application, GitHub repo, Railway service, variables and data volume. Run /channelstyle after v1.3.0 starts, or /setup if you have not completed setup yet.

## 1. Create your Discord application (one time)

1. Open https://discord.com/developers/applications and choose **New Application**. Name it **Star Finder**.
2. On the **Bot** page, create/reset the bot token. Copy it somewhere secure. **Never send the token in Discord, a screenshot, GitHub or a chat.**
3. Under **Privileged Gateway Intents**, enable **SERVER MEMBERS INTENT** and **MESSAGE CONTENT INTENT**, then save. Presence intent is not needed.
4. On **General Information**, copy the **Application ID**. Use the following invitation URL, replacing APPLICATION_ID:

   https://discord.com/oauth2/authorize?client_id=APPLICATION_ID&scope=bot%20applications.commands&permissions=268561456

   The permissions are Manage Server (invite tracking), Manage Channels, Manage Roles, Manage Messages, View Channels, Send Messages, Read Message History, Embed Links and Attach Files.
5. Choose your Star Finder server and authorize.
6. In Discord enable **User Settings → Advanced → Developer Mode**, then right-click your Star Finder server icon and **Copy Server ID**. This is GUILD_ID, not the application ID.
7. In **Server Settings → Roles**, move the bot's own role **above** every advertising, reward, premium, and verification role it will manage. The bot doesn't need Administrator. Your account needs Administrator to run setup.

## 2. Deploy on Railway (recommended)

1. Extract this ZIP. Make a **private** GitHub repository named star-finder and upload the extracted files, including Dockerfile and package.json. Do not upload a real .env file, data files or your token.
2. Open https://railway.com/dashboard → New Project → Deploy from GitHub repo. Select your repository. Railway will build using the included Dockerfile; npm downloads the dependencies during that build.
3. In the service's **Variables**, add DISCORD_TOKEN (your exact bot token) and GUILD_ID (your Star Finder Discord server ID).
4. Add a persistent **Volume** to the bot service with mount path **/app/data**. The bot detects Railway's volume environment variable automatically. Alternatively set DATA_DIR=/app/data. A volume is essential for saved registrations, invite counts, premium and configuration to survive redeploys.
5. Use **one replica**. This JSON database is designed for one running process, not multiple replicas. Deploy. Wait for logs to say Star Finder online and commands registered.
6. Check the bot is online in Discord. Run /setup from an administrator account. No public networking/domain is necessary.

Railway hosting is subject to your account's plan, available credits and uptime; it is not automatically free forever. Back up the data volume periodically.

## Alternative: run locally (Windows)

Install Node.js 22 or newer from https://nodejs.org/ (with npm included). Extract, open the folder in a terminal, copy .env.example to .env, and fill DISCORD_TOKEN and GUILD_ID. Run:

    npm install
    npm test
    npm start

The bot only stays online while the process and PC are running. Data normally goes in ./data.

## 3. Run the complete setup

Run **/setup** in your Discord server. This creates:

- 13 advertising roles and their dedicated channels, 7 invite reward roles, and Staff, Premium, Verified SMP Owner and SMP Advertiser roles.
- START HERE (welcome, rules, announcements, registration and interactive support).
- COMMUNITY (general, SMP directory, featured, launch, votes, reviews).
- PARTNERS & RECRUITMENT (partnership request panel, separate approved partnership feed, recruitment, profiles).
- REWARDS & PREMIUM (giveaways, invite leaderboard, premium information, premium advertising).
- RANKED ADVERTISING (one read-visible, rank-write-only channel for every rank).
- STAR BOOSTERS (public perks, private lounge, booster-only promotions and partnership ads, booster giveaways).
- STAR FINDER STAFF (private registration/partnership/review queues, reports, logs, transcripts).
- SUPPORT TICKETS (private category; individual channels are created on demand).
- Interactive registration, discovery, ticket, partnership, premium and invite panels.

Setup is repeatable: it reuses stored resources, or identically named matching resources, and updates the panels instead of reposting them. It **updates the permission overwrites of channels it manages**. It does not delete existing unrelated channels or roles. It creates its own category structure; existing differently named categories are not automatically merged. Use a test server first if you have an elaborate existing Discord server. Assign **Star Finder Staff** manually to trusted moderators when setup completes.

## Channel appearance

Use **/channelstyle** as administrator to apply Star (small caps and emojis), Clean (readable lowercase and emojis), or Classic (plain original names). Existing managed category and text channel IDs, messages, permission overwrites and placement stay unchanged. New tickets follow the selected style; existing private tickets are not renamed. Setup also uses the selected theme. Unicode styling is decorative and may be harder to search or read with some assistive technology; choose Clean if preferred.

## Advertising tiers

| Rank | Discord members |
| --- | ---: |
| Copper | 0–100 |
| Bronze | 101–500 |
| Gold | 501–800 |
| Platinum | 801–900 |
| Diamond | 901–1,500 |
| Emerald | 1,501–2,500 |
| Ruby | 2,501–5,000 |
| Sapphire | 5,001–10,000 |
| Amethyst | 10,001–15,000 |
| Obsidian | 15,001–25,000 |
| Mythic | 25,001–50,000 |
| Celestial | 50,001–100,000 |
| Stellar | 100,001+ |

Members register using /advertise, supplying the Discord invite, name, description, type and the four pipe-separated details (example: 1.21.11 | Java | NA | Premium). Staff check the private approval queue and approve or reject. The bot gives the appropriate advertising role and advertiser role. The user can post manually with their exact registered invite or use /bump. The default cooldown is one hour across ranked and premium advertising, with Premium reducing it to 30 minutes. Ads older than 14 days, invalid ads and ads in the wrong rank are cleaned up during maintenance. The member count is rechecked hourly; Discord returns an **approximate** count. Invalid invites are suspended after three failed verification checks, not temporary network failures.

## Features and commands

### Members and advertisers

- /advertise, /myserver, /editad, /bump, /cooldown: registration, ad edits, post control and tiers. Editing an approved listing resubmits it for approval by default.
- /find: filter by mode, version, platform, server access, region, rank, search text and minimum members. Refine filters when there are more than eight matches.
- /vote: one vote per server per user per 24 hours. /leaderboard ranks the current calendar month. The prior month's winner gets seven featured days when the month rolls over.
- /review: one moderated review per user per server.
- /launch: future date/time must include a timezone, e.g. 2027-01-05T18:00:00-06:00. Users can opt into a private launch reminder.
- /recruit and /profile: publish SMP job openings or an applicant profile.
- /verify: submit ownership evidence; staff must check it before granting the verification badge.
- /analytics: ad posts, directory appearances, join-button clicks, votes and member-count history. Direct invite joins and actual conversions are not observable.
- /partner: partnership application opens a private ticket for ownership proof and negotiated ping conditions. Staff confirm proof, record agreed terms, and approve/publish to the separate partnership feed. Member counts and invites are monitored.
- /invites and /inviteleaderboard: invite statistics and leaderboard.
- /ticket: general, registration, partnership, premium, appeal, report or purchase. Staff can claim, owner/staff can close; a transcript (latest 1000 messages and attachment URLs) goes into the private transcripts channel. Inactive tickets receive one reminder.
- /reportserver: private evidence submission and staff resolution.
- /schedulead, /adstyle and /requestfeature: Premium scheduling, custom headline/accent (also available to boosters), and one monthly staff-reviewed featured request.
- /booster status, /booster bump, /booster claim and /booster leaderboard: booster perks, advertising, loyalty features and longest-serving boosters.

### Administrator commands

- /staradmin: interactive summary, ranks, rewards, pending registrations and policy settings.
- /config tier: change role, channel, cooldown or rank boundaries. Adjacent bounds are adjusted to prevent gaps. Run /setup to refresh panel text.
- /config reward: assign a role to any positive invite milestone. Use unique, non-privileged roles.
- /config channel or /config role: reassign existing system resources. Staff channels must be private. Run /setup again after changing a system role to refresh managed channel access.
- /config settings: set approval, allow multiple servers, minimum account age, Premium cooldown percent and weekly featured rotation.
- /config partnership: set suggested partnership ping/advertising terms for up to 600, up to 2,000, or the unlimited bracket. By default terms and pings are negotiated in a private ticket; /config partnershipping changes only the suggested ping in the form for new tickets. Staff decide the actual ping.
- /inviteadmin: positive or negative bonus invite changes.
- /moderate rank, suspend, restore, blacklist, unblacklist, partnerend, reviewremove, reportclose.
- /premium: grant membership for N days (0 removes it). Payment processing is not included; staff grant access after their own payment verification.
- /feature: feature a server for 1–30 days.
- /giveaway: prize, duration, winner count, optional required invites and role. Set booster:true for an exclusive booster giveaway. Entries can be withdrawn. /reroll picks new eligible winners.
- /setup: rerun setup to repair missing resources and refresh panels.

### Invite rewards

5 Bronze Inviter · 10 Silver Inviter · 25 Gold Inviter · 50 Platinum Inviter · 100 Diamond Inviter · 250 Legendary Inviter · 500 Stellar Inviter.

Roles are cumulative and automatically removed if a user's active valid invite count plus bonus falls below a threshold. Default minimum account age is seven days. Bots are excluded; repeat joins do not earn additional cumulative credit, and leaves reduce active valid invites. Discord does not expose a definitive attribution field on each join; the bot compares invite use counts and only awards unambiguous single increments. Vanity links, simultaneous joins, expired single-use invites and downtime can lead to unattributed joins. Staff can correct attribution with bonus adjustments. Age checks are not proof of alternate-account ownership.

## Persistent data & operational notes

- The app connects only to GUILD_ID and registers commands in that guild. Start a separate deployment and volume for a separate community.
- Never give advertising or reward roles administrative/moderation permissions. Staff roles grant access to sensitive queues and ticket channels; assign only to trustworthy people.
- Discord invite counts do not prove ownership or real member quality. Staff should validate ownership and review listings, reviews and partnerships. The bot cannot see whether an external server has a particular member or pinged another server unless independently authorized there; partnership termination is manual or triggered by repeatedly invalid invites.
- Scheduled ads honor cooldowns and active Premium. If blocked by cooldown, the bot retries for up to a day. Other failures are logged.
- Invite, ticket, registration, vote and analytics records are private data in the volume. Limit access and establish your retention policy; the file is not encrypted by this app.
- /setup creates platform infrastructure, but Discord requires the initial bot application, token, invite, role hierarchy and privileged intents to be set by you; the bot cannot do those from inside Discord.
- This release's 27 offline tests cover rank, invite, persistence, cooldown, filtering, voting, command schema, v1.0 migration, booster status, milestone rewards and duplicate claim protection, partnership ping brackets and ticket approval safeguards. Live Discord permissions, interactions, and Railway deployment need a test-guild smoke test. The pinned dependency could not be fully installed in the build environment because registry access was blocked.

### Smoke test before opening Star Finder to members

1. Run /setup twice; check no duplicate managed resources appear.
2. Register a test SMP with a permanent invite, approve it, and confirm the correct rank role and channel access.
3. Post through /bump; verify a second post and a wrong-rank post are rejected. Edit a manual ad to an invalid invite and verify deletion.
4. Invite a fresh eligible test account via an ordinary reusable invite. Check /invites, then leave and rejoin; verify rewards and no added repeat credit.
5. Use /config reward with a temporary low milestone and /inviteadmin to test award/removal. Restore the intended milestone.
6. Try a partnership request, review approval, ticket claim/close/transcript, giveaway and a short launch in the test guild.
7. Redeploy Railway and verify registrations and invite statistics persist.

### Official references

- Discord application portal: https://discord.com/developers/applications
- Discord privileged intents: https://support-dev.discord.com/hc/en-us/articles/6207308062871-What-are-Privileged-Intents
- Discord.js Invite docs: https://discord.js.org/docs/packages/discord.js/14.21.0/Invite%3AClass
- Railway persistent volumes: https://docs.railway.com/volumes
