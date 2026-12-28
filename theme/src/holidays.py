# Draws the holidays that are built on Orbit: the logo's ring in the holiday's colors, with a scene around it.
# Makes seasons/<id>/season.css and its SVGs for the website, and seasons/<id>/tv for the TV app.
# Run from the repository: python3 theme/src/holidays.py   (needs playwright and pillow)
import json, math, os, random, re, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image

LOW = 'M-300 420C60 1090 1430 1110 2010 700C1440 1030 240 1036-300 420Z'
HIGH = 'M1080 150C1500 112 1880 230 1990 470C1850 262 1490 142 1080 150Z'
TURN = "transform='rotate(-11 960 540)'"

def svg(body, y='Max', box='0 0 1920 1080', size=''):
    ratio = f" preserveAspectRatio='xMidY{y} slice'" if y else ''
    return f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='{box}'{size}{ratio}>{body}</svg>\n"
def stops(*s): return ''.join(f"<stop offset='{o}' stop-color='{c}' stop-opacity='{a}'/>" for o, c, a in s)
def ring(front, back):
    a, m, b = front
    return (svg(f"<defs><linearGradient id='g'>{stops((0, a, 1), (.52, m, .92), (1, b, .12))}</linearGradient></defs><path {TURN} d='{LOW}' fill='url(#g)'/>"),
            svg(f"<defs><linearGradient id='h'>{stops((0, back, 0), (1, back, .85))}</linearGradient></defs><path {TURN} d='{HIGH}' fill='url(#h)'/>", 'Min'),
            svg(f"<defs><filter id='b' x='-20%' y='-60%' width='140%' height='220%'><feGaussianBlur stdDeviation='52'/></filter></defs><path {TURN} d='{LOW}' fill='{a}' filter='url(#b)'/>"))

# ---------- Drawings, all around 0,0 ----------
def put(x, y, s, r, inner, extra=''): return f"<g transform='translate({x:.0f} {y:.0f}) rotate({r:.0f}) scale({s:.2f})'{extra}>{inner}</g>"
def heart(c): return f"<path d='M0 30C-46-2-30-34-12-30C-4-28 0-20 0-16C0-20 4-28 12-30C30-34 46-2 0 30Z' fill='{c}'/>"
def clover(c): return f"<g fill='{c}'>" + ''.join(f"<path transform='rotate({a}) translate(0 -20)' d='M0 20C-34-2-22-24-9-21C-3-20 0-14 0-12C0-14 3-20 9-21C22-24 34-2 0 20Z'/>" for a in (0, 120, 240)) + "<path d='M-2 0Q2 22 12 34L6 36Q-4 22-4 2Z'/></g>"
def leaf(c): return f"<path fill='{c}' d='M0 44L3 22L26 28L22 18L42 2L34-2L38-20L24-16L20-24L8-10L12-38L4-32L0-46L-4-32L-12-38L-8-10L-20-24L-24-16L-38-20L-34-2L-42 2L-22 18L-26 28L-3 22Z'/>"
def petal(c): return f"<path fill='{c}' d='M0 26C-24 12-22-16-5-26L0-18L5-26C22-16 24 12 0 26Z'/>"
def star(c): return f"<path fill='{c}' d='M" + 'L'.join(f"{math.sin(i*math.pi/5)*(30 if i%2==0 else 12.6):.1f} {-math.cos(i*math.pi/5)*(30 if i%2==0 else 12.6):.1f}" for i in range(10)) + "Z'/>"
def egg(c, d): return f"<path d='M0-62C34-62 50-8 50 14A50 48 0 0 1-50 14C-50-8-34-62 0-62Z' fill='{c}'/><path d='M-47-4Q-24-20 0-4T47-4L50 14Q24 0 0 14T-50 14Z' fill='{d}'/><path d='M-34-30Q0-44 34-30L30-38Q0-52-30-38Z' fill='{d}'/>"
def tulip(c): return f"<path d='M0 0V-90' stroke='#7fbf6f' stroke-width='7'/><path d='M0-8Q-34-30-36-68Q-8-50 0-8ZM0-8Q30-26 34-58Q8-44 0-8Z' fill='#6cab5e'/><path d='M-26-130Q-13-118-10-134Q0-152 10-134Q13-118 26-130Q34-84 0-84Q-34-84-26-130Z' fill='{c}'/>"
def bat(flap, c='#4a2d66'):
    w = "M8 4C10-12 24-24 40-28C54-31 66-29 80-22C64-16 60-4 57 10C46 1 36 3 28 14C20 6 12 8 8 12Z"
    return f"<g fill='{c}'><path transform='scale(1 {flap})' d='{w}'/><path transform='scale(-1 {flap})' d='{w}'/><path d='M0 22C-10 12-10-4-6-10L-6-21L-1-13H1L6-21L6-10C10-4 10 12 0 22Z'/></g>"
def pumpkin(): return "<path d='M-8-62Q-4-96 20-100L26-88Q8-82 10-60Z' fill='#4d6b2f'/><ellipse cx='-52' rx='46' ry='58' fill='#c95a00'/><ellipse cx='52' rx='46' ry='58' fill='#c95a00'/><ellipse cx='-24' rx='42' ry='63' fill='#e87200'/><ellipse cx='24' rx='42' ry='63' fill='#e87200'/><ellipse rx='32' ry='65' fill='#ff8a00'/><path d='M-46-12L-28-34L-14-10ZM46-12L28-34L14-10ZM-56 12Q0 34 56 12Q40 50 18 44L12 34L2 46Q-40 50-56 12Z' fill='#ffe08a'/>"
def burst(c, n=24):
    out = f"<g stroke='{c}' stroke-width='4' stroke-linecap='round' fill='{c}'>"
    for i in range(n):
        a, q = i / n * math.tau, 1 if i % 2 else .72
        x, y = math.cos(a) * q, math.sin(a) * q
        out += f"<path d='M{x*45:.0f} {y*45:.0f}L{x*150:.0f} {y*150:.0f}'/><circle cx='{x*164:.0f}' cy='{y*164:.0f}' r='3'/>"
    return out + '</g>'

def tile(draw, colors, n, seed, size, fade, turn):
    """A picture that repeats. Nothing touches its edges and nothing overlaps."""
    r, out, spots = random.Random(seed), '', []
    while len(spots) < n:
        s = r.uniform(*size); x, y = r.uniform(60, 1040), r.uniform(60, 840)
        if any(math.hypot(x - a, y - b) < 105 for a, b in spots): continue
        spots.append((x, y)); out += put(x, y, s, r.uniform(-turn, turn), draw(r.choice(colors)), f" opacity='{r.uniform(*fade):.2f}'")
    return svg(out, None, '0 0 1100 900', " width='1100' height='900'")

HILL = "<path d='M0 940Q480 840 960 915T1920 885V1080H0Z' fill='#4f8a55'/><path d='M0 1000Q520 925 1040 990T1920 955V1080H0Z' fill='#3c7145'/>"
EASTER = HILL + ''.join(put(x, y, s, 0, tulip(c)) for x, y, s, c in [(80, 1036, .85, '#c9a2ff'), (155, 1016, 1.05, '#ff8fb1'), (238, 1030, .9, '#ffd166'), (1688, 1000, .95, '#ffd166'), (1770, 1018, 1.08, '#ff8fb1'), (1852, 1004, .85, '#ffffff')]) \
    + ''.join(put(x, y, s, r, egg(*c)) for x, y, s, r, c in [(400, 1010, .8, -10, ('#ffd6e4', '#ff8fb1')), (500, 1024, .68, 12, ('#cfe8ff', '#7fb6ec')), (1450, 1006, .8, 8, ('#fff0c2', '#ffc14d')), (1548, 1024, .66, -14, ('#e3d3ff', '#a883e6'))])
GRAVE = "<path d='M0 985Q500 915 960 975T1920 950V1080H0Z' fill='#0a0610'/>" + put(210, 975, 1, 0, pumpkin()) + put(365, 1006, .62, 0, pumpkin()) + put(1705, 965, .9, 0, pumpkin())
MOON = "<defs><radialGradient id='m'><stop offset='.42' stop-color='#ffd9a0' stop-opacity='.3'/><stop offset='1' stop-color='#ffd9a0' stop-opacity='0'/></radialGradient></defs><circle cx='1580' cy='300' r='270' fill='url(#m)'/><circle cx='1580' cy='300' r='116' fill='#ffe9c4'/><circle cx='1545' cy='272' r='18' fill='#eccf9f'/><circle cx='1614' cy='336' r='26' fill='#eccf9f'/><circle cx='1622' cy='252' r='11' fill='#eccf9f'/>"

# Website only: the same movement as on TVs, inside the picture itself
STILL = "@media(prefers-reduced-motion:reduce){*{animation:none!important}}"
def bats_web():
    out = f"<style>.f{{animation:f linear infinite}}.w{{animation:w .38s ease-in-out infinite alternate}}@keyframes w{{from{{transform:scaleY(1)}}to{{transform:scaleY(.35)}}}}{STILL}"
    body = ''
    for i, (y0, y1, y2, s, sec, wait, back) in enumerate([(300, 150, 240, 1, 17, 0, 0), (420, 260, 120, .6, 23, -9, 1), (140, 90, 330, .75, 29, -20, 0), (210, 330, 180, .45, 26, -4, 1)]):
        a, b = (2050, -130) if back else (-130, 2050)
        out += f"@keyframes b{i}{{from{{transform:translate({a}px,{y0}px)}}50%{{transform:translate(960px,{y1}px)}}to{{transform:translate({b}px,{y2}px)}}}}"
        body += f"<g style='animation:b{i} {sec}s linear {wait}s infinite'><g transform='scale({s})'><g class='w'>{bat(1)}</g></g></g>"
    return out + '</style>' + body
def bursts_web():
    spots = [(290, 260, 1, '#ff5a6e', 0), (1640, 330, 1.12, '#ffffff', .9), (1410, 140, .62, '#7da6ff', 1.7), (540, 120, .56, '#ffffff', 2.5), (150, 560, .62, '#7da6ff', 3.2), (1790, 640, .55, '#ff5a6e', 3.9)]
    return "<style>.b{transform:scale(.05);opacity:0;animation:b 4.6s cubic-bezier(.1,.7,.3,1) infinite}@keyframes b{0%{transform:scale(.05);opacity:0}3%{opacity:1}26%{transform:scale(1);opacity:.95}58%{transform:scale(1.08);opacity:0}100%{transform:scale(1.08);opacity:0}}@media(prefers-reduced-motion:reduce){.b{animation:none!important;transform:none;opacity:.8}}</style>" \
        + ''.join(f"<g transform='translate({x} {y}) scale({s})'><g class='b' style='animation-delay:{w}s'>{burst(c)}</g></g>" for x, y, s, c, w in spots)

def glow(a, b, c, at=(960, 432), size=1250): return [{"type": "glow", "at": list(at), "size": size, "stops": [[0, a], [0.6, b], [1, c]]}]
def sky(*s): return [{"type": "gradient", "stops": [list(x) for x in s]}]
def fall(src, count, size, speed, opacity, spin=False, sway=26): return {"type": "fall", "src": src, "count": count, "size": size, "speed": speed, "sway": sway, "opacity": opacity, "spin": spin}
RING = [{"type": "image", "src": "sweep-glow.webp", "opacity": [0.3, 0.5], "every": 18, "fadeIn": 2.5},
        {"type": "image", "src": "sweep.webp", "wipe": [0.2, 1.7], "fadeIn": 0.6}, {"type": "image", "src": "sweep-top.webp", "wipe": [1.1, 1.2], "fadeIn": 0.6}]
FLIGHTS = {"type": "fly", "src": "bat.webp", "frames": 4, "every": 60, "flights": [
    {"at": 2, "seconds": 13, "x": [-8, 108], "y": [28, 14, 22], "scale": 1, "tilt": [-6, 4]}, {"at": 19, "seconds": 16, "x": [108, -8], "y": [38, 22, 10], "scale": 0.6, "tilt": [4, -3]},
    {"at": 38, "seconds": 18, "x": [-8, 108], "y": [12, 8, 30], "scale": 0.75, "tilt": [-2, 6]}]}

RADIAL = 'radial-gradient(ellipse 70% 78% at 50% 40%, {}, {} 60%, {})'
H = {
 'valentines': dict(name="Valentine's Day", lamp='#ff5c86', bg='#0e060a', glow='#3a1424', surface='#24111a', blank='#4a323c', ring=(('#ff4f7b', '#ff6f94', '#ffb3c6'), '#ff4f7b'), web=RADIAL.format('#3a1424', '#1c0a13', '#0e060a'), tv=glow('#3a1424', '#1c0a13', '#0e060a'),
    draw=heart, colors=['#ff4f7b', '#ff8aa8', '#d92f5c'], items=3, up=True, turn=22),
 'stpatricks': dict(name="St. Patrick's Day", lamp='#35c46f', bg='#050d08', glow='#12351f', surface='#10241a', blank='#30443a', ring=(('#23a455', '#2fb863', '#8fe0a5'), '#ffc14d'), web=RADIAL.format('#12351f', '#0a1c12', '#050d08'), tv=glow('#12351f', '#0a1c12', '#050d08'),
    draw=clover, colors=['#2fbf66', '#1f8a48', '#58d487'], items=3, up=False, turn=60),
 'easter': dict(name='Easter', lamp='#ffa9c4', bg='#0c1020', glow='#2b3560', surface='#1a2138', blank='#3e4560', ring=(('#ff9dbb', '#ffb9a6', '#ffd98a'), '#ffd98a'), web='linear-gradient(#1c2a4a, #3d4672 45%, #8a6f93 78%, #c99a9a)', tv=sky((0, '#1c2a4a'), (.45, '#3d4672'), (.78, '#8a6f93'), (1, '#c99a9a')),
    draw=petal, colors=['#ffc4d8', '#fff0f5', '#ffd98a'], items=3, up=False, turn=180, scenery=EASTER),
 'july4': dict(name='Fourth of July', lamp='#ff4d62', bg='#070b18', glow='#1c2f5c', surface='#121b34', blank='#39435c', ring=(('#e8384f', '#ffffff', '#5b8cff'), '#5b8cff'), web='radial-gradient(ellipse 80% 90% at 50% 95%, #28406f, #101b38 55%, #070b18)', tv=[{"type": "glow", "at": [960, 1020], "size": 1400, "stops": [[0, '#28406f'], [.55, '#101b38'], [1, '#070b18']]}, {"type": "fireworks", "ground": 1000, "colors": ["#ff5a6e", "#ffffff", "#7da6ff"]}],
    draw=star, colors=['#ff5a6e', '#ffffff', '#7da6ff'], items=3, up=False, turn=36, front=bursts_web),
 'halloween': dict(name='Halloween', lamp='#ff8a00', bg='#0a0610', glow='#2e1446', surface='#1c1129', blank='#41344f', ring=(('#ff8a00', '#e8743f', '#b06cff'), '#b06cff'), web='linear-gradient(#0d0717, #25103a 45%, #5a2350 78%, #a4481f)', tv=sky((0, '#0d0717'), (.45, '#25103a'), (.78, '#5a2350'), (1, '#a4481f')) + [{"type": "image", "src": "moon.webp", "box": [1300, 20, 560, 560]}],
    scenery=GRAVE, front=bats_web),
 'thanksgiving': dict(name='Thanksgiving', lamp='#f09a35', bg='#120a06', glow='#4a2a17', surface='#26170f', blank='#4d3c31', ring=(('#e07a1f', '#ea9438', '#ffcf7a'), '#d94f2b'), web='radial-gradient(ellipse 80% 90% at 50% 30%, #4a2a17, #28160d 60%, #130a06)', tv=glow('#4a2a17', '#28160d', '#130a06', (960, 330), 1350),
    draw=leaf, colors=['#e07a1f', '#c8452a', '#f0b040', '#a5562a'], items=4, up=False, turn=180),
}

def rgb(h, k=1): return ', '.join(str(round(int(h[i:i+2], 16) * k)) for i in (1, 3, 5))
def css(k, h):
    drawn = 'draw' in h
    move = '-900px' if h.get('up') else '900px'
    edges = 'top: 0;\n    bottom: -900px;' if h.get('up') else 'top: -900px;\n    bottom: 0;'
    flow = lambda sec: f"{edges}\n    right: 0;\n    left: 0;\n    height: auto;\n    pointer-events: none;\n    will-change: transform;\n    background: url({{}}) center top;\n    animation: betts-drift {sec}s linear infinite;"
    page = f"#loginPage::before {{\n    background: {'url(moon.svg) right top / cover no-repeat, ' if k == 'halloween' else ''}{h['web']};\n}}\n"
    if 'front' in h or 'scenery' in h: page += "#loginPage::after {\n    background: url(scene.svg) center bottom / cover no-repeat;\n}\n@media (max-width: 40em) {\n    #loginPage::after {\n        background-position: left bottom;\n    }\n" + ("    #loginPage::before {\n        background-size: auto 55vh, auto;\n    }\n" if k == 'halloween' else '') + "}\n"
    else: page += f"#loginPage::after {{\n    {flow(38).format('many.svg')}\n}}\n"
    home = ''
    if drawn: home = f".backgroundContainer::before,\n.betts-banner-art::after {{\n    content: \"\";\n    position: absolute;\n    {flow(46).format('few.svg')}\n}}\n.backgroundContainer.backgroundContainer-transparent::before {{\n    display: none !important;\n}}\n@keyframes betts-drift {{\n    to {{\n        transform: translate3d(0, {move}, 0);\n    }}\n}}\n"
    return f"""/* {h['name']}. Made by theme/src/holidays.py: change that file, not this one. */
:root {{
    --tv-accent: #fff;
    --tv-on-accent: {h['bg']};
    --tv-lamp: {h['lamp']};
    --tv-bg: {h['bg']};
    --tv-bg-glow: {h['glow']};
    --tv-surface: {h['surface']};
    --tv-house: none;
    --tv-blank: {h['blank']};
    --tv-toast: {h['surface']};
    --tv-panel: {rgb(h['surface'])};
    --tv-glow: rgba({rgb(h['lamp'])}, 0.24);
}}
html:root,
html:root[data-theme] {{
    --jf-palette-AppBar-defaultBg: rgba({rgb(h['bg'])}, 0.76);
}}
{page}#loginPage .readOnlyContent::after {{
    background-image: url(sweep-glow.svg);
}}
#loginPage > div::after {{
    background-image: url(sweep.svg);
}}
#loginPage .readOnlyContent::before {{
    background-image: url(sweep-top.svg);
}}
#loginPage .loginDisclaimerContainer {{
    display: flex;
    justify-content: center;
}}
#loginPage .betts-greeting {{
    padding: 0.6em 1.2em;
    border-radius: 99px;
    background: rgba({rgb(h['bg'])}, 0.72);
    color: #fff;
    font-weight: 600;
}}
{home}@media (prefers-reduced-motion: reduce) {{
    .backgroundContainer::before,
    .betts-banner-art::after,
    #loginPage::after {{
        animation: none !important;
    }}
}}
"""

def write(path, text):
    with open(path, 'w') as f: f.write(text)

with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={'width': 1920, 'height': 1080})
    def picture(text, path, size=None, crop=None, shot=(1920, 1080)):
        page.set_viewport_size({'width': shot[0], 'height': shot[1]})
        page.set_content('<style>*{margin:0}svg{width:100vw;height:100vh;display:block}</style>' + text)
        tmp = tempfile.mktemp('.png'); page.screenshot(path=tmp, omit_background=True); i = Image.open(tmp)
        if crop: i = i.crop(crop)
        if size: i = i.resize(size, Image.LANCZOS)
        i.save(path, quality=90, alpha_quality=100, method=6); os.remove(tmp)

    for k, h in H.items():
        web, tv = f'seasons/{k}', f'seasons/{k}/tv'; os.makedirs(tv, exist_ok=True)
        front, back, light = ring(*h['ring'])
        for n, s in (('sweep', front), ('sweep-top', back), ('sweep-glow', light)):
            write(f'{web}/{n}.svg', s); picture(s, f'{tv}/{n}.webp', (640, 360) if n == 'sweep-glow' else None)
        write(f'{web}/season.css', css(k, h))
        scene, home = list(h['tv']) + RING, []
        if 'draw' in h:
            up = -1 if h['up'] else 1; names = [f'item-{i+1}.webp' for i in range(h['items'])]
            for n, c in zip(names, h['colors']): picture(svg(h['draw'](c), None, '-48 -48 96 96'), f'{tv}/{n}', shot=(96, 96))
            write(f'{web}/few.svg', tile(h['draw'], h['colors'], 9, 7, (.3, .55), (.25, .5), h['turn']))
            if 'front' not in h and 'scenery' not in h: write(f'{web}/many.svg', tile(h['draw'], h['colors'], 24, 5, (.35, 1), (.2, .6), h['turn']))
            each = 30 // len(names); spin = k in ('thanksgiving', 'easter', 'july4')
            pace = [1, .8, 1.25, .65]  # each picture at its own speed
            falls = [fall(n, each, [22, 78], [round(up * 22 * q), round(up * 62 * q)], [.25, .7], spin) for n, q in zip(names, pace)]
            home = [fall(n, 12 // len(names), [18, 40], [round(up * 18 * q), round(up * 44 * q)], [.25, .5], spin) for n, q in zip(names, pace)]
            if k == 'easter': falls = [fall(n, 8, [16, 38], [round(22 * q), round(52 * q)], [.4, .8], True) for n, q in zip(names, pace)]
            if k != 'july4': scene += falls
        if 'scenery' in h:
            picture(svg(h['scenery']), f'{tv}/scenery.webp'); scene.append({"type": "image", "src": "scenery.webp"})
        if k == 'halloween':
            picture(svg(MOON), f'{tv}/moon.webp', (560, 560), (1300, 20, 1860, 580)); write(f'{web}/moon.svg', svg(MOON, 'Min'))
            sheet = Image.new('RGBA', (176, 4 * 96)); 
            for i, flap in enumerate((1, .62, .25, .62)):
                picture(svg(bat(flap), None, '-88 -48 176 96'), '/tmp/bat.webp', shot=(176, 96)); sheet.paste(Image.open('/tmp/bat.webp').convert('RGBA'), (0, i * 96))
            sheet.save(f'{tv}/bat.webp', quality=92, method=6)
            scene[2:2] = []; scene.append(FLIGHTS)
            scene += [{"type": "glow", "at": [x, y], "size": s, "stops": [[0, '#66ffb84d'], [1, '#00ffb84d']], "opacity": [.5, 1], "every": e} for x, y, s, e in ((210, 985, 170, 3.1), (365, 1010, 105, 2.3), (1705, 972, 150, 2.7))]
            home = [dict(FLIGHTS, every=90)]
        if 'front' in h or 'scenery' in h: write(f'{web}/scene.svg', svg(h.get('scenery', '') + (h['front']() if 'front' in h else '')))
        os.system(f'cp tv/everyday/logo.webp {tv}/logo.webp')
        look = {"name": h['name'], "colors": {"accent": "#ffffff", "on-accent": h['bg'], "lamp": h['lamp'], "bg": h['bg'], "bg-glow": h['glow'], "surface": h['surface'], "blank": h['blank']},
                "logo": "logo.webp", "label": {"shape": "pill", "colors": ["#2effffff"], "text": "#ffffff"}, "home": home, "signin": scene}
        text = json.dumps(look, indent=2, ensure_ascii=False)
        text = re.sub(r'\[\s+([^\[\]{}]*?)\s+\]', lambda m: '[' + re.sub(r'\s*\n\s*', ' ', m[1]) + ']', text)
        write(f'{tv}/look.json', text + '\n')
