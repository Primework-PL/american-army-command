# Mail (AAO285)

Transactional email of the platform: the 17 AAO285 templates (owner's set "SOCIAL MEDIA6", 4 Nov 2026), the
automations behind them, the admin@aao285.gg inbox and the admin console section **Mail**.

## Mailboxes and sending

- The domain's mail is at dhosting (MX `mx-1/mx-2.dpoczta.pl`, SPF `v=spf1 include:_mail.dhosting.pl -all`). Only
  their servers may send for aao285.gg, so the platform signs in to their SMTP; it never sends from the VDS itself.
- **no-reply@aao285.gg**: sender of every automatic mail (SMTP `smtp.dpoczta.pl:465` SSL). Replies go to admin@.
- **admin@aao285.gg**: the inbox the console reads (IMAP `imap.dpoczta.pl:993`) and answers from (SMTP).
- Both mailboxes are created in the dhosting panel; their passwords are typed in **Mail > Settings** (step-up
  confirmation) and stored only in `outputs/aa-mail-secrets.json` (0600). Config: `outputs/aa-mail.json`; every send
  attempt: `outputs/aa-mail-log.jsonl`. Sending is off until it is switched on in Mail > Settings.
- DKIM: switch it on for aao285.gg in the dhosting panel (DNS record from them); add a DMARC record
  `v=DMARC1; p=none; rua=mailto:admin@aao285.gg` to start with.

## Templates

`work/input-probe/mail/templates/<key>.html` (pictures from `https://aao285.gg/assets/mail/`, built by
`site/mail-src/render.cjs` from the original base64 pictures: header band, logo, icon, social icons as PNG; each mail
is 7-11 KB instead of 1.8 MB). `{{name}}` is replaced with the HTML-escaped value. In the console a built-in template
can be edited (override, "Original" restores it), and new ones made with the builder (blocks in the house frame) or
uploaded as HTML (no scripts, no data: pictures, under 200 KB).

## Automations (mail.py EVENTS)

| Event | Template | Fired by |
|---|---|---|
| account.registered | welcome | sign-up with an email (confirm link, 24 h) |
| email.code | verify-code | Settings > Email: add / change the address (6-digit code, 10 min, 5 tries) |
| email.verified | email-confirmed | address confirmed while the account waits for review |
| oauth.link | google-confirm | Google / Discord sign-in whose verified address is a confirmed address of an existing account: the code links that login to the account |
| review.pending / approved / rejected | pending-review / account-approved / account-rejected | Mail > Settings "Review new accounts" (off by default): pending accounts sign in but get no game ticket |
| password.reset | reset-password | Forgot password (name or email; same answer either way; link 60 min, once; 10 requests per IP an hour) and "Lock down my account" |
| password.changed | password-changed | password changed or reset; the mail has a "lock down" link (signs out everywhere, sends a reset link) |
| ban.temp / ban.perm / ban.lifted | temp-ban / perm-ban / ban-lifted | every ban path (admin, staff, PAC) through Accounts.ban/unban; expired temporary bans by a sweep every 5 min |
| name.changed | nickname-changed | player or admin rename |
| friend.added | friend-request | someone adds the player as a friend |
| rank.up / honor.up | rank-up / honor-up | tracker reads (counted, no bots); once per level; the first read only remembers |
| profile.comment | profile-comment | waits for profile comments (not built yet) |

Security, account and discipline mails always go out. Social and progress mails go only to confirmed addresses, follow
the player's settings (`mailSocial`, `mailProgress`) and carry a signed one-click unsubscribe link
(`List-Unsubscribe`). Limits: per recipient and template (codes 5/h, resets 3/h, welcome 3/h) and a platform hourly cap.

## Tests

`python3 work/input-probe/test-mail.py` (fake SMTP): every template renders, each event mails the right template with
the right values, links and codes work once, review, OAuth link, builder, admin routes, secrets never in the config.
