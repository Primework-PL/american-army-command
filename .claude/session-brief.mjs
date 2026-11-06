#!/usr/bin/env node
// Session brief (owner, 6 Nov 2026: "when VS Code / Cursor closes by accident we must always know what we are doing,
// what we did and what is planned"). Run by the SessionStart hook in .claude/settings.json (and on the MAC also from
// ~/.claude/settings.json for sessions started in the home folder). Whatever it prints goes into the new session's
// context:
//   1. uncommitted files and commits not pushed (work that would be lost or is invisible to the other machine);
//   2. docs/NOW.md (what each machine is doing right now, kept current by the sessions themselves);
//   3. the newest docs/DEVICE-LOG.md entries;
//   4. the owner's last messages and Claude's last answer from the PREVIOUS session (the saved transcript), so an
//      interrupted task is picked up even if nobody had time to write it down.
// Read-only: never changes files, never pushes. Works on macOS and Windows (node only).
//   node .claude/session-brief.mjs                 (project hook, cwd = repo)
//   node <repo>/.claude/session-brief.mjs --home   (user hook: only acts when the session starts in the home folder)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const homeMode = process.argv.includes('--home');
let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}
const cwd = path.resolve(input.cwd || process.cwd());
// User-level hook: only for sessions opened in the bare home folder (the repo's own hook covers sessions in the repo).
if (homeMode && cwd !== path.resolve(os.homedir())) process.exit(0);

const out = [];
const cap = (s, n) => (s.length > n ? s.slice(0, n) + ' […]' : s);
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], {encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return null; } };

out.push('=== AAO285 SESSION BRIEF (automatic, .claude/session-brief.mjs) ===');
out.push(`Repo: ${REPO}` + (homeMode ? '  (session started in the home folder; work in the repo)' : ''));

// 1. git state
git('fetch', '-q');
const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
const status = git('status', '--short');
const ahead = git('rev-list', '--count', '@{u}..HEAD'), behind = git('rev-list', '--count', 'HEAD..@{u}');
out.push(`\n## Git: branch ${branch}, ${ahead ?? '?'} commit(s) not pushed, ${behind ?? '?'} new on GitHub (git pull --rebase --autostash first)`);
if (status) {
  const lines = status.split('\n');
  out.push(`UNCOMMITTED CHANGES (${lines.length} files) — probably interrupted work, check before anything else:`);
  out.push(lines.slice(0, 40).join('\n') + (lines.length > 40 ? `\n… ${lines.length - 40} more` : ''));
} else out.push('Working tree clean.');
const last = git('log', '-5', '--format=%h %ci %s');
if (last) out.push('Last commits:\n' + last);

// 2. NOW.md
const read = p => { try { return fs.readFileSync(path.join(REPO, p), 'utf8'); } catch { return null; } };
const now = read('docs/NOW.md');
if (now) out.push('\n## docs/NOW.md\n' + cap(now.trim(), 6000));

// 3. DEVICE-LOG top entries
const log = read('docs/DEVICE-LOG.md');
if (log) {
  const parts = log.split(/\n(?=## \d{4}-\d\d-\d\d)/).slice(1, 3);
  out.push('\n## docs/DEVICE-LOG.md (2 newest entries)\n' + parts.map(p => cap(p.trim(), 2500)).join('\n\n'));
}

// 4. previous session transcript
function previousTranscript() {
  const root = path.join(os.homedir(), '.claude', 'projects');
  const dirs = new Set();
  if (input.transcript_path) dirs.add(path.dirname(input.transcript_path));
  try { for (const d of fs.readdirSync(root)) if (/american-army-command/i.test(d) || d === '-Users-pracaai') dirs.add(path.join(root, d)); } catch {}
  let best = null;
  for (const d of dirs) {
    let files = [];
    try { files = fs.readdirSync(d).filter(f => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) {
      if (input.session_id && f.startsWith(input.session_id)) continue;
      const p = path.join(d, f), m = fs.statSync(p).mtimeMs;
      if (!best || m > best.m) best = {p, m};
    }
  }
  return best;
}
function tail(p, bytes) {
  const fd = fs.openSync(p, 'r'), size = fs.fstatSync(fd).size, start = Math.max(0, size - bytes);
  const buf = Buffer.alloc(size - start); fs.readSync(fd, buf, 0, buf.length, start); fs.closeSync(fd);
  const lines = buf.toString('utf8').split('\n'); if (start > 0) lines.shift(); return lines;
}
const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x && x.type === 'text').map(x => x.text).join(' ') : '';
const prev = previousTranscript();
if (prev) {
  const owner = [], claude = [];
  for (const line of tail(prev.p, 12 * 1024 * 1024)) {
    let d; try { d = JSON.parse(line); } catch { continue; }
    const t = textOf(d.message?.content).trim(); if (!t) continue;
    const ts = (d.timestamp || '').replace('T', ' ').slice(0, 16);
    if (d.type === 'user' && !t.startsWith('<') && !t.startsWith('[Image')) owner.push(`[${ts}] ${cap(t.replace(/\s+/g, ' '), 900)}`);
    if (d.type === 'assistant') claude.push(`[${ts}] ${cap(t, 1500)}`);
  }
  out.push(`\n## Previous Claude session (${path.basename(prev.p)}, last write ${new Date(prev.m).toISOString().replace('T', ' ').slice(0, 16)} UTC)`);
  out.push('Owner\'s last messages:\n' + (owner.slice(-6).join('\n') || '(none)'));
  if (claude.length) out.push('Claude\'s last message:\n' + claude[claude.length - 1]);
}
out.push('\nIf the previous session stopped mid-task, tell the owner what it was doing and what is left before starting anything new.');
out.push('=== END OF BRIEF ===');
process.stdout.write(out.join('\n') + '\n');
