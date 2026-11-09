"""itch.io page graphics (owner, 9 Nov 2026: "w naszym stylu z logo AA").
Writes the HTML sources here; render.cjs turns them into site/assets/itch/*.png (2x for sharp text on HiDPI).
Style = site/og-src (dark ground, gold #d9a441, Barlow Condensed uppercase headings, Inter body, map photos).
Run:  python site/itch-src/build.py && desktop/node_modules/electron/dist/electron.exe site/itch-src/render.cjs
"""
import os

D = os.path.dirname(os.path.abspath(__file__))
HEAD = ('<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="../assets/fonts.css">'
        '<link rel="stylesheet" href="itch.css"></head>')
WIN = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M0 3.45 9.75 2.1v9.45H0zm10.95-1.5L24 0v11.4H10.95zM0 12.6h9.75v9.45L0 20.7zm10.95 0H24V24l-13.05-1.8z"/></svg>'
MAC = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12.15 6.9c-.95 0-2.42-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.2 3.09 3.79 3.04 1.52-.07 2.09-.99 3.93-.99 1.83 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.16-3.68 1.09-4.61 1.09zm3.38-3.07c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.66.8-3.53 1.82-.78.9-1.46 2.34-1.27 3.71 1.34.1 2.71-.69 3.55-1.7"/></svg>'
LNX = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2c-2.2 0-3.6 1.9-3.6 4.4 0 1.2.3 2.1.1 3-.3 1.2-1.6 2.3-2.5 4-.9 1.8-1.3 3.6-.6 4.5-.9.5-1.9 1.1-1.6 2 .3 1 2.2.7 3.6 1.3 1.3.6 2.5.9 3.3.3.4-.3.7-.4 1.3-.4s.9.1 1.3.4c.8.6 2 .3 3.3-.3 1.4-.6 3.3-.3 3.6-1.3.3-.9-.7-1.5-1.6-2 .7-.9.3-2.7-.6-4.5-.9-1.7-2.2-2.8-2.5-4-.2-.9.1-1.8.1-3C15.6 3.9 14.2 2 12 2zm-1.5 3.6c.5 0 .8.6.8 1.2s-.3 1.1-.8 1.1-.8-.5-.8-1.1.3-1.2.8-1.2zm3 0c.5 0 .8.6.8 1.2s-.3 1.1-.8 1.1-.8-.5-.8-1.1.3-1.2.8-1.2zM12 8.7c.9 0 2 .6 2 1s-1.1 1.2-2 1.2-2-.8-2-1.2 1.1-1 2-1z"/></svg>'
OS = f'<span class="os">{WIN}Windows</span><span class="os">{MAC}macOS</span><span class="os">{LNX}Linux</span>'


def page(name, w, h, body):
    with open(os.path.join(D, name + '.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(f'{HEAD}<body data-w="{w}" data-h="{h}" style="width:{w}px;height:{h}px">{body}</body></html>\n')


# header banner for the itch.io theme (Edit theme > Banner), shown up to 960 px wide
page('banner', 1920, 620, f'''
<div class="bg" style="background-image:url(../assets/img/winter-fortress.jpg);background-position:center 40%"></div>
<div class="shade" style="background:linear-gradient(90deg,rgba(11,12,14,.94) 0,rgba(11,12,14,.6) 50%,rgba(11,12,14,.15) 100%),linear-gradient(0deg,rgba(11,12,14,.85),transparent 50%)"></div>
<div style="position:absolute;left:90px;top:64px;display:flex;align-items:center;gap:36px">
 <img src="../assets/img/aa-logo.png" style="height:160px;filter:drop-shadow(0 8px 22px rgba(0,0,0,.6))">
 <img src="../assets/img/aao285-logo.png" style="height:100px;filter:drop-shadow(0 8px 22px rgba(0,0,0,.6))">
</div>
<div style="position:absolute;left:96px;bottom:70px;display:flex;flex-direction:column;gap:26px">
 <p class="eyebrow">America's Army 2.8.5 &middot; Online again</p>
 <h1 class="title">The classic is back! <em>Hooah!</em></h1>
 <div class="plat"><span class="f2p">Free to play</span>{OS}</div>
</div>
<div class="domain">AAO<b>285</b>.GG</div>''')


def sec(name, photo, kicker, title):
    page('sec-' + name, 1280, 150, f'''
<div class="sec"><div class="bg" style="background-image:url(../assets/maps/{photo}.jpg)"></div><div class="bar"></div>
<div class="txt"><p class="k">{kicker}</p><h2>{title}</h2></div><img class="emb" src="../assets/img/aao285-emblem.png"></div>''')


sec('features', 'urban-assault', 'Why AAO285', 'What you get')
sec('start', 'bridge', 'Ready in minutes', 'How to start')
sec('warning', 'sf-blizzard', 'First start', 'Windows / macOS warning')
sec('links', 'pipeline', 'Find us', 'Links &amp; community')

CARDS = [
    ('mountain-pass', '2.8.5 client', 'The <b>original</b>, not a remake', 'Same maps, weapons, ballistics, ROE and round flow you remember.'),
    ('sf-hospital', 'Servers', 'Classic &middot; <b>DM</b> &middot; Co-op', 'Community servers in Europe and the USA, one server browser.'),
    ('hq-raid', 'Tracker', 'Honor &amp; <b>jacket</b>', 'Rank, per-map stats and the Tracker, like the Battletracker days.'),
    ('sf-extraction', 'Comms', 'Team <b>voice</b>', 'Push-to-talk team radio, lobby chat and friends.'),
    ('sf-taiga', 'Account', 'Settings <b>follow you</b>', 'Resolution, mouse, sound and ini files load on any computer.'),
    ('weapons-cache', 'Fair play', 'ROE &amp; <b>Leavenworth</b>', 'Teamkillers go to Leavenworth; reports and staff on the servers.'),
]
page('features', 1280, 618, '<div class="grid">' + ''.join(
    f'<div class="card"><div class="bg" style="background-image:url(../assets/maps/{p}.jpg)"></div><div class="shade"></div>'
    f'<span class="tag">{tag}</span><div class="in"><p class="t">{t}</p><p>{d}</p></div></div>' for p, tag, t, d in CARDS) + '</div>')

STEPS = [
    ('01', 'Download', 'Pick the file for your system in the <b>download</b> section below.'),
    ('02', 'Install', 'Run the setup on <b>Windows</b>, move the app to Applications on <b>macOS</b>, start the AppImage on <b>Linux</b>.'),
    ('03', 'Sign in', 'Create a free account or sign in with <b>Google</b> or <b>Discord</b>.'),
    ('04', 'Deploy', 'Game files download <b>once</b> (about 1.2 GB). Join a server, soldier.'),
]
page('steps', 1280, 280, '<div class="steps">' + ''.join(
    f'<div class="step"><span class="ghost">{n}</span><p class="n">{n}</p><p class="t">{t}</p><p>{d}</p></div>' for n, t, d in STEPS) + '</div>')

page('download', 1280, 230, f'''
<div class="sec" style="height:230px"><div class="bg" style="background-image:url(../assets/maps/sf-village.jpg)"></div><div class="bar"></div>
<div style="position:absolute;left:56px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:24px">
<p class="k">Download once &middot; it updates itself</p><div class="plat">{OS}</div></div>
<div style="position:absolute;right:56px;top:50%;transform:translateY(-50%)"><span class="btn">Download below &darr;</span></div></div>''')
print('html written to', D)
