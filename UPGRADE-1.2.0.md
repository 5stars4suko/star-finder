# Star Finder v1.2.0 — installation and staff guide

## Update the existing service
1. Back up the current Railway data volume if possible. Keep your existing Discord bot, Railway service, DISCORD_TOKEN, GUILD_ID and data volume. Never wipe or replace the volume. If you have no volume but existing data, migrate it before redeploying.
2. Extract the v1.2.0 ZIP. Upload its contents (including src and test folders) into the root of the SAME GitHub repository connected to Railway. Commit to the deployed branch.
3. Open your Railway service and wait for the GitHub-triggered deployment. If it doesn't start, use Deploy Latest Commit from Railway's command palette. Check the logs for Star Finder v1.2.0 online.
4. In Discord, move Star Finder's bot role above the roles it manages. Run /setup as an actual Discord administrator. It adds all new roles/channels, preserves registered data, refreshes managed channel permissions and migrates existing open ticket permissions to their correct departments. Existing ads and partnership ads are preserved.
5. Assign the new department roles to your staff. Existing Star Finder Staff is now a general-support role, not blanket approval or moderation access. Real Discord administrators retain full bot access. Review the setup summary for any role ordering or ticket migration warnings. If necessary, move the entire staff hierarchy under the bot role; staff ranks must also sit above ordinary member roles to moderate those members.

## Native moderation bot permissions
Open Discord Server Settings > Roles > select the Star Finder bot role > Permissions. In addition to the original permissions, enable:
- Moderate Members (Timeout Members)
- Kick Members
- Ban Members
- Mute Members (voice; optional if you only need chat moderation)

Manage Messages and Manage Channels are already part of the original setup. Do not grant Administrator just for these features. The bot uses Discord's native timeout / ban / kick endpoints. It checks its own permission and Discord hierarchy, and refuses actions on the guild owner, bot accounts, actual administrators, yourself, or equal/higher staff. Ordinary native moderation permissions are **not** granted automatically to staff roles; staff use the bot commands with the scoped rank capabilities instead. If Discord-native permissions are desired, configure them separately and keep the hierarchy safe.

### Moderation commands
- /mod warn user reason
- /mod timeout user minutes reason
- /mod mute user minutes reason (alias for Discord communication timeout)
- /mod unmute or /mod untimeout user reason
- /mod kick user reason
- /mod ban user reason deletedays (optional 0–7)
- /mod unban userid reason
- /mod voicemute / voiceunmute user reason (while connected to a voice channel)
- /mod history user — private case history
- /mod clearwarning caseid reason — marks warning cleared, retains audit history
- /mod purge amount reason — up to 100 recent messages (Discord bulk deletion excludes older messages)
- /mod slowmode seconds reason — standard text channel slowmode

Every successful action records a case ID, acting moderator, target, reason and optional details. Moderation logs are private. Trial Moderators can warn and time out for up to 30 minutes. Moderators can time out for up to 24 hours, kick and manage messages; Senior Moderators and higher can ban/unban and set slowmode. Senior moderator timeouts are capped at 7 days, administrator timeouts at 28 days. Purge and slowmode cannot be used inside evidence tickets.

## Staff roles and departments
Setup creates 30 designated staff ranks. Founder and Co-Owner are ownership-only assignments; Director, Staff Manager, department managers and department staff have scoped app access. The moderation, partnership, advertising, community and support queues/team rooms are private and assigned by department. Trial Partnership and Trial Advertising Staff can review their department queues but cannot make approval decisions. Staff Managers and department leads can assign/manage lower ranks within their defined scope; rank changes are limited by Discord hierarchy and app staff level. Actual admin/owner can assign staff roles manually.

If a pre-existing unrelated role has the same name as a new managed role, setup creates a separate SF | role instead of quietly giving the pre-existing role holders powerful bot access. Keep the managed role IDs. Do not give self-assignable or automatically awarded roles moderation or administration permissions.

/staff promote user role reason
/staff demote user role reason replacement (optional lower rank)
/staff stats [user]
/staff leaderboard [department]
/staff recognition user role grant — manual roles only (Content Creator, Server Developer, Founding Member, VIP)

Verified Partner and Featured Server Owner are automatic roles, based on active approvals and featured listing validity. Recorded staff activity begins from v1.2.0; statistics do not invent previous work.

## Self roles, levels and notifications
Choose notification and Minecraft interest roles in #choose-your-roles or /roles. Each menu replaces the selections of its category only. Managed staff, achievement and recognition roles are never offered in these menus.
Activity XP defaults to 15 per eligible message every 60 seconds in #general only. Short/command/link-only messages and recent duplicates are ignored; duplicated content is stored as a limited-duration hash instead of plain text. Ads and managed private channels do not award XP. /config xp allows explicit additional public chat channels, custom amount and cooldown. /rank and /levelleaderboard show standings. Highest earned activity role replaces the previous activity milestone; level 5 Stardust through level 200 Eternal Star.

Automatic opt-in pings are available for featured SMPs, launches and standard giveaways; /announce supports announcement, event, server update, premium and recruitment notification categories. In partnership tickets, staff may select "role" to ping only the opt-in Partnership Pings role rather than @here or @everyone. No ping is the default. To let the bot actually ping an opt-in role that is not globally mentionable, grant its bot role the channel-specific Mention @everyone, @here, and All Roles permission in the managed notification channels (announcements, featured-servers, upcoming-smps, giveaways, partnerships). Otherwise ordinary notification posts still go through without a ping; a staff-selected partnership ping requires the relevant permission. Don't grant mass mention permission to ordinary members.

## Testing
All 27 offline tests and source syntax checks pass, covering the previous systems, role access rules, privilege/timeout boundaries, XP, migration, staff case tracking and partnership proof gates. Live Discord actions are not tested in this offline environment. Test /setup, a trial staff approval rejection, role menu selections, an actual test-account timeout/kick, then partnership and booster workflows before relying on the update in production. Do not test bans or pings on real members without a legitimate reason.
