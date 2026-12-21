# Star Finder 1.3.0 - Channel appearance update

## Existing server (recommended)

1. Keep your existing Discord application, GitHub repository, Railway service, variables and persistent /app/data volume.
2. Extract this ZIP and upload its contents into the root of your existing GitHub repo, replacing the previous files. Include src and test folders, package.json and the Dockerfile.
3. Commit to the branch that Railway deploys. Wait for the deployment log to say "Star Finder v1.3.0 online".
4. Run /channelstyle in Discord as an administrator. Select the Star theme (or leave theme blank).

The command renames only existing, saved managed category and text channel IDs. It changes no permissions, roles, positions, messages, or registrations. Unrelated channels and existing private tickets are left untouched. If some targets are missing, complete /setup first. If permissions prevent a rename, the command reports how many failed and logs the errors in Railway.

## Themes

- Star (default): bold categories, individual emojis, and small-cap channels.
- Clean: bold categories, emojis, and ordinary lowercase channel names for readability/search.
- Classic: plain names from earlier Star Finder versions.

Switch with /channelstyle theme:Clean or /channelstyle theme:Classic. The selected theme is saved in the existing database and applied by /setup and when opening new tickets. Existing channel links use the same IDs. Ticket identifiers retain ASCII for easy lookup.

For a fresh or incomplete installation, run /setup. It creates the selected theme's names and reuses old names and saved IDs, but as before it may reapply managed channel permissions. If your existing installation is working, /channelstyle alone is preferable. This release also includes the 1.2.1 setup fix. No database schema change is required.

33 offline tests passed; mock server operations were used, so actual Discord rendering and API permissions still need verification on your server.
