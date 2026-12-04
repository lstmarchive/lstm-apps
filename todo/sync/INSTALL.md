# The To Do sync

This is the Google Apps Script behind Settings > Sync. The script in `Code.gs` has no key and no tasks. The phone and the assistant only learn the web app URL and the key after you deploy it, and neither value is stored in this repo.

Deploy it from the Google account **lstmarchive@gmail.com**.

## 1. Create the script

1. Sign in as lstmarchive@gmail.com.
2. Open [script.google.com](https://script.google.com) and create a new project.
3. Replace the contents of `Code.gs` with the file of the same name in this folder. Leave `appsscript.json` as the script editor creates it.
4. Name the project `The To Do sync`.

## 2. Set the shared secret

1. In the script editor, open Project Settings (the gear).
2. Under Script properties, add a property:
   - Property: `SYNC_KEY`
   - Value: a long random string of letters, numbers, `_` or `-`, at least 16 characters. Do not put spaces or `#` in it.
3. Save. Do not paste that value into this repo, a commit, or a GitHub issue.

The script creates a spreadsheet named **The To Do sync** in that Google Drive the first time it runs. You do not create the sheet yourself.

## 3. Deploy the web app

1. Deploy → New deployment.
2. Select type **Web app**.
3. Execute as: **Me (lstmarchive@gmail.com)**.
4. Who has access: **Anyone**.
5. Deploy, and authorize the requested Sheets access when Google asks.
6. Copy the web app URL. It looks like `https://script.google.com/macros/s/DEPLOYMENT_ID/exec` and must end in `/exec`.

Anyone who has both that URL and `SYNC_KEY` can add tasks and read the backup. The URL is unguessable and the key is what locks it. Updating `Code.gs` later requires Deploy → Manage deployments → Edit → New version.

## 4. Link the phone

Build one sync link. It is not committed anywhere:

```text
https://script.google.com/macros/s/DEPLOYMENT_ID/exec#YOUR_SYNC_KEY
```

On the iPhone, open The To Do, go to Settings → Sync, paste that whole link, and tap Save link. The app stores it only on the phone, then removes it from the address bar if it was opened as a fragment.

You can also open this once in Safari, which saves the same link and then strips it from the address:

```text
https://lstmarchive.github.io/lstm-apps/todo/#
```

with the sync link above appended after the `#`, percent-encoded (`#` in the sync link becomes `%23`).

Sync off, or Turn sync off, leaves the app exactly as it is today: nothing is uploaded.

While sync is on, the phone:

- pulls when it opens, when it comes back to the foreground, and about every 45 seconds while open
- inserts remote tasks it does not already have (same id is never duplicated, and a local edit is never overwritten)
- uploads its full state as a backup after that, so a wiped phone can restore it the next time the sync link is saved on an empty app

## 5. Add a task from a script

From `todo/sync`, with the URL and key only in the environment or a file outside the repo:

```bash
export TODO_SYNC_URL='https://script.google.com/macros/s/DEPLOYMENT_ID/exec'
export TODO_SYNC_KEY='YOUR_SYNC_KEY'
python3 todo_add.py --tab "Oak Garms" --list longer --title "Call the factory" --notes "Ask about the navy cloth"
```

`--list` is `today` or `longer`. A config file works instead of the environment (`--config /path/outside/the/repo`). The file can be the one-line sync link, or:

```text
url=https://script.google.com/macros/s/DEPLOYMENT_ID/exec
key=YOUR_SYNC_KEY
```

The tool never prints the URL or the key. A successful run prints `added <id>` only.

## Data format

Remote adds are inbox rows, and the phone backup is one JSON document.

An add, as stored and as returned by `action=pull`:

```json
{
  "id": "8f1c0a2e-7b34-4d2a-9c11-6e5b0a1d2f30",
  "tab": "Oak Garms",
  "list": "longer",
  "title": "Call the factory",
  "notes": "Ask about the navy cloth",
  "createdAt": "2026-12-04T13:22:00.000Z"
}
```

`list` is `today` or `longer`. `today` is the Today list (`daily` inside the app). `longer` is Longer tasks.

The phone matches `tab` to a work tab **by name**, case-insensitively, or **by id** (`work-1`, `work-2`, `work-3` unless the phone has migrated those ids). The names in Settings are the ones to use. An add whose tab matches nothing is left in the inbox and tried again on the next pull.

Requests:

| Action | Method | Fields |
| --- | --- | --- |
| `add` | GET query or POST `text/plain` JSON | `key`, `action=add`, `tab`, `list`, `title`, optional `notes`, optional `id` |
| `pull` | GET | `key`, `action=pull` |
| `push` | POST `text/plain` JSON | `key`, `action=push`, `state` (the on-device state, without the sync key) |

Responses are `text/plain` JSON, `{ "ok": true, ... }` or `{ "ok": false, "error": "..." }`. `pull` also returns `adds` and, once a phone has backed up, `snapshot` plus `snapshotAt`.

The same id sent twice returns `duplicate: true` and does not create a second row.
