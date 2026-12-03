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
| TikTok | Uploads from the PC at the posting time | Yes |

**TikTok posts stay private until TikTok audits the app.** hexpost asks TikTok
which privacy levels are allowed on every post and uses public as soon as it's
offered. Until then each TikTok post is marked "posted private".

## Install (Windows, Python 3.12)

```bat
cd Z:\hexicidal\site\tools\hexpost
py -m pip install -r requirements.txt
setx HEXPOST_HOME Z:\hexicidal\posting
py -m hexpost init
```

`init` writes `Z:\hexicidal\posting\config.json`. That folder holds your keys
and sign-ins: keep it out of git and off shared drives.

## One-time setup per platform

**YouTube**: Google Cloud Console → new project → enable *YouTube Data API v3*
→ OAuth consent screen (External; add yourself as a test user) → Credentials →
*OAuth client ID*, type **Desktop app** → download the JSON to
`posting\secrets\youtube_client_secret.json`. Then set the consent screen's
publishing status to **In production**: while it's in "Testing", Google expires
the sign-in every 7 days. (An unverified app shows a warning screen at sign-in;
that's expected for a personal tool.) Run `py -m hexpost signin youtube`.

**Instagram**: the account must be a Professional account (Creator or
Business). Meta for Developers → create app → add *Instagram* → *API setup
with Instagram login* → add `https://www.hexicidal.com/oauth/callback` as the
redirect URL → add the Instagram account as an Instagram tester and accept the
invite in the Instagram app (Settings → Apps and websites). Put the Instagram
app ID and secret in `config.json` under `instagram`. Run
`py -m hexpost signin instagram`. Then Vercel → Storage → create a **Blob**
store with **public** access → copy its read-write token into `config.json`
under `blob.token`.

**TikTok**: TikTok for Developers → create app → add *Login Kit* and
*Content Posting API* (turn on **Direct Post**) → scopes `user.info.basic` and
`video.publish` → redirect URI `https://www.hexicidal.com/oauth/callback` →
verify hexicidal.com when asked. Put the client key and secret in
`config.json` under `tiktok`. Run `py -m hexpost signin tiktok`. Submit the app
for **audit** to unlock public posts.

## Posting automatically

Run `py -m hexpost run` every 5 minutes:

```bat
schtasks /Create /TN "Hexicidal posting" /SC MINUTE /MO 5 /TR "cmd /c set HEXPOST_HOME=Z:\hexicidal\posting && py -m hexpost run >> Z:\hexicidal\posting\run.log 2>&1" /F
```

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
