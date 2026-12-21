# Star Finder 1.2.1 - /setup hotfix

Fixes the reported TypeError in setup.js: the grouped category creation call omitted the category name, leaving the permission mode undefined. The category name and permission mode are now passed separately, and invalid modes are rejected before any permission changes.

## Update on Railway

1. Keep the existing Discord bot, GitHub repository, Railway service and attached /app/data volume.
2. Extract this ZIP. Replace the existing repository files with the new versions, including the src folder, test folder and package.json. Commit the changes on the branch Railway deploys.
3. Wait for Railway's new deployment. Check for "Star Finder v1.2.1 online" in its deployment logs.
4. In Discord, re-run /setup as an administrator. Do not delete the roles or channels that were already created; setup reuses saved IDs and matching managed resources.
5. If another error occurs, copy its full stack trace from the Railway deployment logs (never share your token).

This patch does not change the database schema, ranks, commands or existing features. Existing staff and partnership settings remain in place. Setup reapplies managed channel permissions and may update bot-authored panels. See UPGRADE-1.2.0.md for staff features.
