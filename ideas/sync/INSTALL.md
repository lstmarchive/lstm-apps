# Oak Ideas sync

This is the Google Apps Script behind Settings > Sync, and the ntfy notifications. The script in `Code.gs` has no key, no topic name, and no ideas. The phones and the assistant only learn the web app URL and the key after you deploy it. Neither value, and neither ntfy topic, is stored in this repo.

Deploy it from the Google account **lstmarchive@gmail.com**.

## 1. Create the script

1. Sign in as lstmarchive@gmail.com.
2. Open [script.google.com](https://script.google.com) and create a new project.
3. Replace the contents of `Code.gs` with the file of the same name in this folder. Leave `appsscript.json` as the script editor creates it.
4. Name the project `Oak Ideas sync`.

## 2. Set the shared secret

1. In the script editor, open Project Settings (the gear).
2. Under Script properties, add a property:
   - Property: `SYNC_KEY`
   - Value: a long random string of letters, numbers, `_` or `-`, at least 16 characters. Do not put spaces or `#` in it.
3. Save. Do not paste that value into this repo, a commit, or a GitHub issue.

The script creates a spreadsheet named **Oak Ideas sync** in that Google Drive the first time a request with the right key runs. You do not create the sheet yourself.

## 3. Deploy the web app

1. Deploy → New deployment.
2. Select type **Web app**.
3. Execute as: **Me (lstmarchive@gmail.com)**.
4. Who has access: **Anyone**.
5. Deploy, and authorize the requested access when Google asks (Sheets, and an external request for ntfy.sh).
6. Copy the web app URL. It looks like `https://script.google.com/macros/s/DEPLOYMENT_ID/exec` and must end in `/exec`.

Anyone who has both that URL and `SYNC_KEY` can read and change the shared list. The URL is unguessable and the key is what locks it. Updating `Code.gs` later requires Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy. Changing only Script properties does not need a new version.

## 4. Link each phone

Build one sync link. It is not committed anywhere:

```text
https://script.google.com/macros/s/DEPLOYMENT_ID/exec#YOUR_SYNC_KEY
```

The key sits after `#`. There is no `?key=` in the link you share.

On the iPhone, open Oak Ideas, go to Settings, paste that whole link, and tap Save link. The app stores the URL and the key only on that phone.

You can also open this once in Safari. It saves the same link and then strips it from the address bar:

```text
https://lstmarchive.github.io/lstm-apps/ideas/#https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FDEPLOYMENT_ID%2Fexec%23YOUR_SYNC_KEY
```

That is the app address, then `#`, then the sync link above with the whole thing percent-encoded (`:` is `%3A`, `/` is `%2F`, and the `#` before the key is `%23`).

Do this on Luca's phone and on Theo's phone. The first time each phone opens the app, pick who is holding it. That name is how new ideas are signed, and it is what decides who gets the ntfy alert. It can be changed in Settings.

While a sync link is saved, the phone:

- pulls when it opens, when it comes back to the foreground, and about every 30 seconds while it is open
- sends each idea it changed, and each vote, when it is back online
- keeps the other phone's ideas: a newer `updatedAt` wins for that idea only, and a vote from Luca never overwrites a vote from Theo

Sync off leaves every idea on the phone and uploads nothing new.

## 5. Notifications with ntfy

When Luca adds an idea, moves one to In Action, or marks one Done, Theo's phone is notified. Luca's phone is notified for Theo's ideas. Nobody is notified about their own. If a topic property is missing, that notification is skipped and the idea is still saved.

1. On each iPhone, install the free **ntfy** app: search "ntfy" in the App Store, or open [the ntfy app](https://apps.apple.com/app/ntfy/id1625396347).
2. Invent two long random topic names, one for Luca and one for Theo. Use letters, numbers, `_` or `-`, at least 16 characters, no spaces, no `#`. These names are the only thing that lets someone subscribe, so treat them like the sync key. Do not put them in this repo, a commit, or a GitHub issue.
3. In the script, Project Settings → Script properties, add:
   - Property: `NTFY_TOPIC_LUCA` — Value: Luca's topic
   - Property: `NTFY_TOPIC_THEO` — Value: Theo's topic
4. On Luca's iPhone, open ntfy, subscribe to **Luca's** topic (the default server ntfy.sh is correct). On Theo's iPhone, subscribe to **Theo's** topic.
5. Allow notifications when the iPhone asks.

A new idea arrives as:

- Title: `New idea from Luca` or `New idea from Theo`
- Body: `Growth: the idea title` (the category is Growth, Problem Solving, or Social Media)
- Tapping it opens `https://lstmarchive.github.io/lstm-apps/ideas/`

Moving an idea to In Action arrives as title `Moved to In Action`, with the same kind of body. Marking it Done arrives as title `Done`. Each goes only to the other person's topic.

There is no notification inside Oak Ideas itself. ntfy is the alert.

## 6. Add an idea from a script

From `ideas/sync`, with the URL and key only in the environment or a file outside the repo:

```bash
export IDEAS_SYNC_URL='https://script.google.com/macros/s/DEPLOYMENT_ID/exec'
export IDEAS_SYNC_KEY='YOUR_SYNC_KEY'
python3 ideas_add.py --category "Problem Solving" --title "Photograph the Carhartt jackets" --note "Daylight, hanging" --by Luca
```

`--category` is exactly one of `Growth`, `Problem Solving`, or `Social Media`. `--by` is `Luca` or `Theo`. `--note` can be left off. A config file works instead of the environment (`--config /path/outside/the/repo`). The file can be the one-line sync link, or:

```text
url=https://script.google.com/macros/s/DEPLOYMENT_ID/exec
key=YOUR_SYNC_KEY
```

The tool never prints the URL or the key. A successful run prints `added <id>` only. The other person gets the new-idea notification, if their topic property is set. The idea starts as `?`.

## Data format

One row per idea, and one row per person per vote. Pull returns ideas and votes whose server time is at or after `since`. The phone keeps that server time and sends it next time. `updatedAt` is the phone's clock and decides which edit wins. A vote row is separate, so Luca voting while Theo edits the title does not drop either change.

An idea, as stored and as returned by `action=pull`:

```json
{
  "id": "8f1c0a2e-7b34-4d2a-9c11-6e5b0a1d2f30",
  "title": "Photograph the Carhartt jackets",
  "note": "Daylight, hanging",
  "category": "problem-solving",
  "status": "?",
  "pinned": false,
  "pinAt": "",
  "by": "luca",
  "createdAt": "2026-12-04T13:22:00.000Z",
  "updatedAt": "2026-12-04T13:22:00.000Z",
  "doneAt": "",
  "deleted": false
}
```

`category` is `growth`, `problem-solving`, or `social-media` (Growth, Problem Solving, Social Media). `status` is `?`, `In Action`, or `Done`. `by` is `luca` or `theo`. `doneAt` is set when the idea moves to Done.

A vote:

```json
{
  "ideaId": "8f1c0a2e-7b34-4d2a-9c11-6e5b0a1d2f30",
  "person": "theo",
  "on": true,
  "updatedAt": "2026-12-04T13:40:00.000Z"
}
```

Requests. GET query or POST `text/plain` JSON. The key is a field, never part of the path.

| Action | Fields |
| --- | --- |
| `add` | `key`, `action=add`, `category`, `title`, `by`, optional `note`, optional `id`. Used by `ideas_add.py`. Status is `?`. |
| `pull` | `key`, `action=pull`, optional `since` (ISO time from the previous response's `now`) |
| `upsert` | `key`, `action=upsert`, `actor` (`luca` or `theo`), `idea` (the fields above, including `updatedAt`) |
| `delete` | `key`, `action=delete`, `id`, `updatedAt` |
| `vote` | `key`, `action=vote`, `ideaId`, `person`, `on`, `updatedAt` |
| `push` | `key`, `action=push`, `ideas` (each may include `actor`), `deletes`, `votes`. The phone sends its queued changes this way. |

Responses are `text/plain` JSON, `{ "ok": true, ... }` or `{ "ok": false, "error": "..." }`. `pull` returns `now`, `ideas`, and `votes`. An older `updatedAt` is kept as-is and reported `applied: false`, so a stale phone cannot wipe a newer edit. The same id sent to `add` twice returns `duplicate: true` and does not create a second row or a second notification.

Deleting an idea writes `deleted: true` on that row so the other phone can drop it. It does not send an ntfy alert.
