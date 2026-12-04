# hexpost: approve once, post everywhere

Pick a CapCut export, write the caption for each platform, set a time, approve.
At that time it posts to YouTube Shorts, TikTok and Instagram Reels by itself.

- **Approval locks the exact file.** Its fingerprint (SHA-256) is saved when you
  approve. If the file is re-exported or changed afterwards, it won't post.
- **Editing an approved post sends it back to draft.** It has to be approved again.
- **Never posts twice.** Each step is saved before the step that makes a post
  public. A run that finds a post interrupted mid-publish checks with the
  platform instead of trying again, and flags it if it can't tell.
- **Late posts wait for you.** If the PC was off more than 24 h past the
  posting time, Instagram and TikTok are flagged instead of posting stale.

| Platform | How it posts | PC on at post time? |
| --- | --- | --- |
| YouTube | Uploads right after approval, scheduled with YouTube's own publish time | No |
| Instagram | Uploads the video to a temporary public link (Vercel Blob), publishes, deletes the link | Yes |
| TikTok | Sends to your TikTok drafts from the PC at the posting time | Yes |

**TikTok posts stay private until TikTok audits the app.** hexpost asks TikTok
which privacy levels are allowed on every post and uses public as soon as it's
offered. Until then each TikTok post is marked "posted private".

## Where it runs

It's built into Hexicidal Studio (`Z:\hexicidal`): a copy of this package sits in
`Z:\hexicidal\hexpost`, and `autopost.py` connects it to the **Publish** page,
which gets an **Auto-post** panel (connect accounts, Approve & schedule, status,
Retry, Cancel). Studio's launcher installs the packages in `requirements.txt`.
Keys, sign-ins and the queue live in `Z:\hexicidal\posting` (keep it private).

Once posts go live, their links are copied onto the opening's Publish page and
its hexicidal.com page is updated.

## One-time setup per platform

**YouTube**: Google Cloud Console → new project → enable *YouTube Data API v3*
→ OAuth consent screen (External; add yourself as a test user) → Credentials →
*OAuth client ID*, type **Desktop app** → download the JSON to
`Z:\hexicidal\posting\secrets\youtube_client_secret.json`. Then set the consent screen's
publishing status to **In production**: while it's in "Testing", Google expires
the sign-in every 7 days. (An unverified app shows a warning screen at sign-in;
that's expected for a personal tool.) Then click **Connect** next to YouTube on the Auto-post panel.

**Instagram** (Unified Login; apps owned by a business portfolio only offer
this one): the account must be a Professional account (Creator or Business).
Meta app → Use cases → Manage messaging & content on Instagram → Customize →
*API setup with Unified login* → Create new configuration (keep
`instagram_content_publish`; token expiry **Never** if offered) → Redirect URL
`https://www.hexicidal.com/oauth/callback` → Use this configuration. Put the
**Meta** App ID and App secret (App settings → Basic) and the configuration ID in
`config.json` under `instagram` (Studio's Setup page does this). Click
**Connect** next to Instagram. Then Vercel → Storage → create a **Blob** store
with **public** access → copy its read-write token into `config.json` under
`blob.token`. (For the older Instagram Login setup, set `instagram.login` to
`"instagram"` and use the Instagram app ID/secret instead.)

**TikTok** (default: sends to your drafts): TikTok for Developers → your app →
platform **Web** (`https://www.hexicidal.com/`, verified with a signature file in
`public/`) → *Login Kit* (redirect URI `https://www.hexicidal.com/oauth/callback`)
and *Content Posting API* with Direct Post **off** → scopes `user.info.basic` and
`video.upload`. Use a **sandbox** (your account as a target user) until TikTok
approves the app. Put the client key and secret in `config.json` under `tiktok`
and click **Connect**. At the posting time the video lands in your TikTok inbox;
tap the notification, add a sound, paste the caption (Studio's **Copy caption**)
and post. For Direct Post instead, set `tiktok.mode` to `"direct"`, turn Direct
Post on and use `video.publish` (needs TikTok's audit for public posts).

## Posting automatically

Studio checks for due posts every 5 minutes while it's open. **Keep posting when
Studio is closed** (on the Auto-post panel) adds the Windows task "Hexicidal
Auto-post", which runs `autopost_run.py` every 5 minutes and can wake the PC
from sleep. Log: `Z:\hexicidal\posting\run.log`.

## Command line

```text
py -m hexpost exports                      recent CapCut exports
py -m hexpost new VIDEO --at "2026-12-05 17:00" --title "..." --caption "..."
py -m hexpost edit ID --instagram-caption "..." --tiktok off
py -m hexpost approve ID | unapprove ID | delete ID
py -m hexpost list | show ID
py -m hexpost retry ID tiktok              try a failed/flagged one again
py -m hexpost run
```

Tests: `py -m pytest tests`.
