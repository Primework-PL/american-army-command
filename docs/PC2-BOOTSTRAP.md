# PC2 from zero: get a reset home PC back to work (written 13 Nov 2026, MAC)

For when PC2 (the owner's home PC, Windows 11, user `User`) was reset and nothing is left: no repo, no keys, no
Claude memory. The owner does section 1 by hand, then pastes the prompt of section 2 into Claude Code.

## 1. By hand (needs the owner's accounts)

1. Install Git for Windows, Node.js LTS, Cursor (or VS Code), then Claude Code
   (`npm install -g @anthropic-ai/claude-code`), run `claude` once and sign in.
2. Install the GitHub CLI (`winget install GitHub.cli`), run `gh auth login` (GitHub.com, HTTPS, sign in with the
   browser) with the account that can open the `Primework-PL/american-army-command` repo.
3. Install the AAO285 launcher from https://aao285.gg/downloads/ , sign in, let it download the game files
   (the export tools need them).
4. For AAO5 also: 150 GB free on an SSD, Epic Games Launcher, Unreal Engine 5.8, Epic account linked to GitHub
   (`docs/AAO5-PLAN.md` section 5).

## 2. The prompt (paste into Claude Code, started in `C:\Users\User`)

```
You are Claude Code on PC2: the owner's home Windows 11 PC (user "User") of the AAO285 project. This machine was
reset, so rebuild its working setup step by step and tell me in Polish, short, what you did after each step. Ask
before every install and before anything that creates accounts, keys or repositories.

1. Tools: check git, node, npm, gh, python, ssh, scp, 7-Zip. Tell me what is missing and install it after my OK
   (winget). Check `gh auth status`; if not signed in, tell me to run `gh auth login` myself.
2. Repo: if C:\Users\User\Projects\american-army-command does not exist, clone
   https://github.com/Primework-PL/american-army-command.git there; set `git config core.autocrlf false` in it,
   and user.name / user.email if unset (ask me for them). Then `git pull`.
3. Read, in this order: CLAUDE.md, docs/PROJECT-CONTEXT.md, docs/OWNER-TASKS.md, the top of docs/DEVICE-LOG.md,
   docs/NOW.md, docs/PC2-BOOTSTRAP.md. Run `node .claude/session-brief.mjs`. Follow the rules there: you are PC2,
   commits end with "Device: PC2", log entries are tagged [PC2], NOW.md is written before work.
4. Memory: save to your own Claude memory on this machine: who the owner is (zibi, writes Polish, answers in
   Polish), that this PC is PC2, where the repo is, the working rules (never restart servers with players online,
   deploy only on the owner's "wgraj", production untouched by tests), and that "AAO5" = docs/AAO5-PLAN.md +
   docs/aao5-kb/README.md.
5. Server access: check for C:\Users\User\.ssh\aac_server_ed25519. If it exists, test `ssh aao285 hostname`
   (expect aac-pl-1) and `ssh us.aao285 hostname`. If the key is gone: generate a new one
   (`ssh-keygen -t ed25519 -C aao285-PC2-<date> -f %USERPROFILE%\.ssh\aac_server_ed25519`, no passphrase unless I
   say so), write ~/.ssh/config with hosts `aao285` (83.168.68.126) and `us.aao285` (178.156.249.172), user root,
   that IdentityFile, IdentitiesOnly yes, and SHOW ME THE PUBLIC KEY (.pub only, never the private key). I give it
   to the MAC session, which adds it on the servers. Do not try to get in any other way.
6. Game files and the export tool: find the launcher's game files (AppData\Roaming\AAO285\game-files) and check
   Maps, StaticMeshes, Textures, Sounds, Animations and System are all there. Rebuild the scratch copy C:\AAC\ucc\game
   as the DEVICE-LOG entries about "UCC_GAME=C:/AAC/ucc/game" describe (search the log), then prove it:
   `python build.py` in work/input-probe/game-ui must end with an "Output:" line.
7. Report: a table of what works and what waits for me. Then stop and ask whether to start AAO5.

When I say "start AAO5": read docs/AAO5-PLAN.md, docs/aao5-kb/README.md (and the chapters you need),
design/aao5/README.md and the report in reports/. Then milestone M0 from step 5 of the plan's section 5: check Unreal
Engine 5.8, Visual Studio, Git LFS, Blender, UModel, install what is missing after my OK; fetch the archive files of
section 5a from the VDS and check the sums; do M0 items 1-6 in order; keep SETUP.md current so everything can be
rebuilt; ask me before creating the GitHub repo aao5. Never touch production or the 2.8.5 game for AAO5. Pictures
when the map opens in Unreal.
```

## 3. What the MAC does when PC2 shows a new public key

Add it to `/root/.ssh/authorized_keys` on the VDS and on the US node (comment `aao285-PC2-<date>`), remove the old
`aao285-laptop` line once the owner confirms the old key is gone, log it in DEVICE-LOG. The MAC's own
`~/.ssh/authorized_keys` entry for PC2 (from=192.168.0.124) is only needed for direct transfers and is not renewed
unless asked.
