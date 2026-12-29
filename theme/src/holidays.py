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
def pumpkin(face=True): return "<path d='M-8-62Q-4-96 20-100L26-88Q8-82 10-60Z' fill='#4d6b2f'/><ellipse cx='-52' rx='46' ry='58' fill='#c95a00'/><ellipse cx='52' rx='46' ry='58' fill='#c95a00'/><ellipse cx='-24' rx='42' ry='63' fill='#e87200'/><ellipse cx='24' rx='42' ry='63' fill='#e87200'/><ellipse rx='32' ry='65' fill='#ff8a00'/>" + ("<path d='M-46-12L-28-34L-14-10ZM46-12L28-34L14-10ZM-56 12Q0 34 56 12Q40 50 18 44L12 34L2 46Q-40 50-56 12Z' fill='#ffe08a'/>" if face else "<path d='M-14-56Q-22 0-14 56M14-56Q22 0 14 56' stroke='#d96a00' stroke-width='3' fill='none'/>")
def corn(): return "<path d='M-9 40Q-40 6-24-34Q-6-6-3 40ZM9 40Q40 6 24-34Q6-6 3 40Z' fill='#7f8f3f'/><path d='M0-58C19-58 21 20 0 36C-21 20-19-58 0-58Z' fill='#ffc94d'/><path d='M-7-50Q-12-10-6 26M0-56V34M7-50Q12-10 6 26M-14-30H14M-16-12H16M-15 6H15' stroke='#d99a2a' stroke-width='2.4' fill='none'/>"
def crow(): return "<path d='M-34 6Q-20-14 2-12Q6-28 20-26Q30-24 31-16L42-12L30-9Q28 10 8 14Q-14 18-34 6Z' fill='#17101f'/><path d='M-34 6L-58 14L-30 13Z' fill='#17101f'/><circle cx='22' cy='-18' r='2.6' fill='#ffc94d'/><path d='M2 13V24M9 13V24' stroke='#17101f' stroke-width='3'/>"
def scarecrow():
    straw = lambda x, y, turn, n=9, long=44: f"<g transform='translate({x} {y}) rotate({turn})' stroke-width='5' stroke-linecap='round'>" + ''.join(f"<path d='M0 0L{(i-(n-1)/2)*7:.0f} {long-abs(i-(n-1)/2)*3:.0f}' stroke='{('#f2c14e', '#d99a2a', '#ffd97a')[i%3]}'/>" for i in range(n)) + '</g>'
    return ("<path d='M-7-60H7V215H-7Z' fill='#5b3a22'/><path d='M-168-14L168-26V-14L-168-2Z' fill='#6d472b'/>" + straw(-160, -6, 78) + straw(160, -18, -78) + straw(-30, 112, 8, 8, 40) + straw(30, 112, -8, 8, 40)
        + "<path d='M-52-46Q0-62 52-46L150-44Q160-22 152 0L62 10L58 120H-58L-62 10L-152 12Q-160-10-150-32Z' fill='#b5382e'/>"
        + "<g stroke='#7c1f1c' stroke-width='7' opacity='.62'><path d='M-30-52V118M0-56V118M30-52V118M-60 34H60M-60 72H60M-60 104H60M-92-40V8M-122-37V9M92-46V5M122-45V3'/></g><g stroke='#ffb25e' stroke-width='2.4' opacity='.55'><path d='M-15-54V118M15-54V118M-60 53H60M-60 88H60M-107-38V9M107-45V4'/></g>"
        + "<path d='M14 54L46 50L49 82L17 86Z' fill='#e0a13a'/><path d='M14 54L46 50L49 82L17 86Z' fill='none' stroke='#5b3a22' stroke-width='2.6' stroke-dasharray='6 5'/><path d='M-60 98H60V112H-60Z' fill='#8a5a30'/>"
        + straw(0, -58, 0, 11, 26)
        + "<path d='M-42-128Q-46-66-14-56H14Q46-66 42-128Q0-146-42-128Z' fill='#d9b27a'/><path d='M-26-104L-10-94M-26-94L-10-104M10-104L26-94M10-94L26-104' stroke='#3a2416' stroke-width='5' stroke-linecap='round'/><path d='M0-92L-6-81H6Z' fill='#e8741f'/><path d='M-24-76Q0-60 24-76M-14-76V-66M-4-72V-63M6-72V-63M15-76V-66' stroke='#3a2416' stroke-width='3.4' fill='none' stroke-linecap='round'/>"
        + "<path d='M-84-122Q-40-140 0-138T84-122Q40-108 0-110T-84-122Z' fill='#a9793c'/><path d='M-44-130Q-34-182-6-206Q16-196 34-172Q42-150 44-130Q0-146-44-130Z' fill='#c48f49'/><path d='M-44-132Q0-148 44-132L42-146Q0-162-41-146Z' fill='#6b2b7d'/>" + put(118, -56, 1, 0, crow()))
def turkey():
    feather = lambda turn, long, c, tip: f"<g transform='rotate({turn}) scale({long})'><path d='M0 0C-34-60-32-150 0-168C32-150 34-60 0 0Z' fill='{c}'/><path d='M-22-128Q0-178 22-128Q0-110-22-128Z' fill='{tip}'/><path d='M0-14V-150' stroke='#3a1c0e' stroke-width='3' opacity='.4'/></g>"
    back = ''.join(feather(a, 1.08, c, '#fff0cf') for a, c in zip(range(-84, 85, 21), ['#8c2f1e', '#c8452a', '#e07a1f', '#f0b040', '#c8452a', '#f0b040', '#e07a1f', '#c8452a', '#8c2f1e']))
    near = ''.join(feather(a, .8, c, '#ffd98a') for a, c in zip(range(-72, 73, 24), ['#a5562a', '#7a3a1d', '#a5562a', '#7a3a1d', '#a5562a', '#7a3a1d', '#a5562a']))
    return ("<path d='M-24 84V112M-24 112L-42 120M-24 112L-24 122M-24 112L-8 120M24 84V112M24 112L42 120M24 112V122M24 112L8 120' stroke='#f0a03a' stroke-width='7' stroke-linecap='round' fill='none'/>" + f"<g transform='translate(0 30)'>{back}{near}</g>"
        + "<ellipse cy='38' rx='72' ry='60' fill='#6b3218'/><ellipse cy='50' rx='46' ry='42' fill='#8d4a26'/><path d='M-70 20Q-104 44-70 82Q-46 70-52 30ZM70 20Q104 44 70 82Q46 70 52 30Z' fill='#532511'/><path d='M-24 40Q-12 50 0 40T24 40M-18 58Q-6 68 6 58T24 58M-20 74Q-8 84 4 74' stroke='#b9743c' stroke-width='4' fill='none' stroke-linecap='round'/>"
        + "<path d='M-22 14Q-26-30-30-52Q-28-86 0-86Q28-86 30-52Q26-30 22 14Z' fill='#7d3d1f'/><circle cx='-12' cy='-54' r='9.5' fill='#fff'/><circle cx='12' cy='-54' r='9.5' fill='#fff'/><circle cx='-10' cy='-53' r='5' fill='#1b0d06'/><circle cx='10' cy='-53' r='5' fill='#1b0d06'/><path d='M4-36Q18-30 13-8Q6-2 3-14Z' fill='#d8322a'/><path d='M-12-42H12L0-24Z' fill='#ffb52e'/>"
        + "<path d='M-46-80H46V-70H-46Z' fill='#2a1a14'/><path d='M-27-122H27L31-78H-31Z' fill='#2a1a14'/><path d='M-30-92H30L31-80H-31Z' fill='#e0a13a'/><path d='M-9-95H9V-78H-9Z' fill='none' stroke='#fff0cf' stroke-width='4'/>")

FLAG = (760, 400)
def flag_shape(x, y, t):
    """Where a point of the flag is at a moment of its wave. Held at the left, so it moves more to the right."""
    u = x / FLAG[0]; return x - 10 * u * math.sin(u * 6 - t) * .6, y + 30 * u ** .8 * math.sin(u * 7 - t) + 12 * u * u
STARS = [((r + 1) * 0 + (c + 1) * FLAG[0] * .4 / 12, (r + 1) * FLAG[1] * 7 / 13 / 10) for r in range(9) for c in range(11) if (r + c) % 2 == 0]
def flag(): # flat: the app and the page make it wave
    h = FLAG[1] / 13
    return ''.join(f"<path d='M0 {i*h:.2f}H{FLAG[0]}V{(i+1)*h:.2f}H0Z' fill='{'#c8283c' if i % 2 == 0 else '#ffffff'}'/>" for i in range(13)) + f"<path d='M0 0H{FLAG[0]*.4}V{7*h:.2f}H0Z' fill='#23366f'/>" + ''.join(put(x, y, .42, 0, star('#ffffff')) for x, y in STARS)
def flag_web(steps=12):
    moments = [i / steps * math.tau for i in range(steps + 1)]; h = FLAG[1] / 13
    def band(y0, y1, x1, t):
        xs = [x1 * i / 14 for i in range(15)]; line = [flag_shape(x, y0, t) for x in xs] + [flag_shape(x, y1, t) for x in reversed(xs)]
        return 'M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in line) + 'Z'
    move = lambda y0, y1, x1, c: f"<path fill='{c}' d='{band(y0, y1, x1, 0)}'><animate attributeName='d' dur='2.6s' repeatCount='indefinite' values='{';'.join(band(y0, y1, x1, t) for t in moments)}'/></path>"
    out = move(0, FLAG[1], FLAG[0], '#ffffff') + ''.join(move(i * h, (i + 1) * h, FLAG[0], '#c8283c') for i in range(0, 13, 2)) + move(0, 7 * h, FLAG[0] * .4, '#23366f')
    for column in sorted({x for x, _ in STARS}):
        at = [flag_shape(column, 0, t) for t in moments]
        out += "<g>" + f"<animateTransform attributeName='transform' type='translate' dur='2.6s' repeatCount='indefinite' values='{';'.join(f'{x:.1f} {y:.1f}' for x, y in at)}'/>" + ''.join(put(0, y, .42, 0, star('#ffffff')) for x, y in STARS if x == column) + "</g>"
    return "<style>.s{display:none}@media(prefers-reduced-motion:reduce){.a{display:none}.s{display:block}}</style>" + f"<g transform='translate(134 190) scale({400/FLAG[0]:.3f})'><g class='a'>{out}</g><g class='s'>{flag()}</g></g>"

BUNNY = (300, 260)
def bunny(p):
    """One moment of a hop, facing right. p goes from 0 to 1: gather, leap, land."""
    air = math.sin(math.pi * (p - .2) / .62) if .2 < p < .82 else 0
    u = min(1, max(0, (p - .2) / .62)); squash = 0 if air else .12 * math.cos((p if p < .5 else p - 1) / .2 * math.pi / 2)
    lean = (-20 + 38 * u) * min(1, air * 2.2); stretch = 1 + .13 * air + squash * .5; back = min(1, air * 1.8) * (1 - .55 * u); reach = min(1, air * 1.8) * (.25 + .75 * u)
    fur, shade, pink = '#fff6ee', '#e9d8cf', '#ffb3c8'
    ear = lambda x, turn, c, inner: f"<g transform='translate({x} -58) rotate({turn:.0f})'><path d='M-9 6C-20-26-14-66 0-76C14-66 20-26 9 6Z' fill='{c}'/>" + (f"<path d='M-4 0C-11-24-7-52 0-61C7-52 11-24 4 0Z' fill='{pink}'/>" if inner else '') + '</g>'
    flop = -24 - 34 * air * (1 - u) + 12 * squash * 8
    hind = lambda dx, c: f"<g transform='translate({-34+dx} 14) rotate({62*back:.0f})'><path d='M-20-6Q-26 26-4 40H34Q42 30 30 27L10 24Q16 6 8-10Z' fill='{c}'/></g>"
    fore = lambda dx, c: f"<g transform='translate({36+dx} 12) rotate({-52*reach+34*back*(1-u):.0f})'><path d='M-10-10Q-8 20-4 40H16Q20 32 10 29Q10 8 10-10Z' fill='{c}'/></g>"
    return (f"<g transform='translate(128 {196-74*air+8*squash*8:.1f}) rotate({lean:.1f}) scale({stretch:.3f} {1/stretch:.3f})'>" + hind(14, shade) + fore(-12, shade)
        + f"<circle cx='-66' cy='-14' r='17' fill='#ffffff'/><ellipse cx='-6' cy='-4' rx='62' ry='36' fill='{fur}'/><ellipse cx='-32' cy='4' rx='32' ry='32' fill='{fur}'/>"
        + "<path d='M-30-36Q4-50 40-30L38 22Q4 38-26 28Q-14-4-30-36Z' fill='#8fc7f2'/><path d='M-18-41Q-6-6-14 31M6-45Q18-6 8 33M27-38Q36-4 28 27' stroke='#ffffff' stroke-width='5' fill='none' opacity='.75'/>"
        + hind(0, fur) + fore(0, fur)
        + ear(50, flop - 12, shade, False) + f"<circle cx='60' cy='-40' r='29' fill='{fur}'/><ellipse cx='78' cy='-31' rx='16' ry='13' fill='{fur}'/>" + ear(60, flop + 6, fur, True)
        + f"<circle cx='70' cy='-46' r='5.4' fill='#3a2430'/><circle cx='72' cy='-48' r='1.8' fill='#fff'/><path d='M89-40Q96-40 94-33Q90-30 86-35Z' fill='#ff8fb0'/><circle cx='64' cy='-32' r='6.5' fill='{pink}' opacity='.7'/>"
        + "<path d='M34-24L52-14L56-30ZM58-18L52-14L70-8Z' fill='#ff8fb0'/><circle cx='54' cy='-16' r='5' fill='#ffd166'/>"
        # A basket of eggs on its back
        + "<g transform='translate(-22 -50) rotate(-6)'>" + put(-14, -10, .24, -14, egg('#ffd6e4', '#ff8fb1')) + put(3, -14, .26, 6, egg('#fff0c2', '#ffc14d')) + put(19, -9, .23, 16, egg('#cfe8ff', '#7fb6ec'))
        + "<path d='M-32-6H36L28 26H-24Z' fill='#c98d4b'/><path d='M-30 4H34M-27 14H31' stroke='#8f5d2a' stroke-width='3'/><path d='M-20-4L-15 26M-6-4L-4 26M8-4V26M22-4L18 26' stroke='#a87238' stroke-width='3'/><path d='M-35-10H39V-2H-35Z' fill='#e0a765'/></g></g>")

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
GRAVE = "<path d='M0 985Q500 915 960 975T1920 950V1080H0Z' fill='#0a0610'/>" + put(210, 975, 1, 0, pumpkin()) + put(365, 1006, .62, 0, pumpkin()) + put(1540, 846, .86, 3, scarecrow()) + put(1705, 965, .9, 0, pumpkin())
HARVEST = "<path d='M0 960Q480 890 960 950T1920 925V1080H0Z' fill='#3b1f10'/><path d='M0 1020Q520 960 1040 1012T1920 985V1080H0Z' fill='#2a150a'/>" \
    + put(1660, 896, 1.02, 0, turkey()) + put(1460, 1000, .56, 0, pumpkin(False)) + put(1838, 1000, .66, 0, pumpkin(False)) \
    + put(212, 962, .92, 0, pumpkin(False)) + put(345, 1004, .6, 0, pumpkin(False)) + put(92, 990, .95, -22, corn()) + put(430, 1012, .8, 62, corn())
FIELD = "<path d='M0 1010Q480 950 960 1000T1920 985V1080H0Z' fill='#050915'/><path d='M124 176H136V1010H124Z' fill='#c9d2e6'/><path d='M124 176H128V1010H124Z' fill='#8f9bb8'/><circle cx='130' cy='168' r='13' fill='#ffd15c'/>"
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
def leaves_web():
    one = re.sub(r'^<svg[^>]*>|</svg>\s*$', '', tile(leaf, H['thanksgiving']['colors'], 24, 5, (.35, 1), (.2, .6), 180))
    return f"<style>.l{{animation:l 38s linear infinite}}@keyframes l{{to{{transform:translateY(900px)}}}}{STILL}</style><defs><g id='t'>{one}</g></defs><g class='l'>" + ''.join(f"<use href='#t' x='{x}' y='{y}'/>" for x in (0, 1100) for y in (-900, 0, 900)) + '</g>'
HOP, POSES = .66, 10  # seconds for one hop, and how many pictures it has
def bunny_web(every=45):
    out, body = f"<style>.p{{visibility:hidden;animation:p {HOP}s linear infinite}}@keyframes p{{0%,{100/POSES-.01:.2f}%{{visibility:visible}}{100/POSES}%,100%{{visibility:hidden}}}}", ''
    poses = ''.join(f"<g class='p' style='animation-delay:{i*HOP/POSES-HOP:.3f}s'>{bunny(i/POSES)}</g>" for i in range(POSES))
    for n, f in enumerate(HOPS['flights']):
        hops = round(f['seconds'] / HOP); (x0, x1), (a, b, c), k = f['x'], f['y'], f['scale']; steps = []
        for i in range(hops + 1):
            q = i / hops; x = (x0 + (x1 - x0) * q) * 19.2; y = ((1-q)**2*a + 2*q*(1-q)*(2*b-(a+c)/2) + q*q*c) * 10.8 + BUNNY[1] / 2 * (1 - k); start = f['at'] + i * HOP
            if i < hops: steps += [(start + .2 * HOP, x, y)]
            if i: steps += [(start - .18 * HOP, x, y)]
        first, last = steps[0], sorted(steps)[-1]; at = lambda t, x, y: f"{100*t/every:.2f}%{{transform:translate({x:.0f}px,{y:.0f}px) scale({k if x1 > x0 else -k},{k})}}"
        out += f".r{n}{{animation:r{n} {every}s linear infinite}}@keyframes r{n}{{" + at(0, *first[1:]) + ''.join(at(*v) for v in sorted(steps)) + at(every, *last[1:]) + '}'
        body += f"<g class='r{n}'><g transform='translate(-150 0)'>{poses}</g></g>"
    return out + "@media(prefers-reduced-motion:reduce){.r0,.r1{display:none}}</style>" + body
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

HOPS = {"type": "fly", "src": "bunny.webp", "frames": POSES, "hop": HOP, "every": 45, "flights": [
    {"at": 2.5, "seconds": 9.24, "x": [-9, 109], "y": [73.3, 72, 69.8], "scale": .8, "tilt": [0, 0]}, {"at": 24, "seconds": 11.88, "x": [109, -9], "y": [71.3, 71.3, 71], "scale": .5, "tilt": [0, 0]}]}

RADIAL = 'radial-gradient(ellipse 70% 78% at 50% 40%, {}, {} 60%, {})'
H = {
 'valentines': dict(name="Valentine's Day", lamp='#ff5c86', bg='#0e060a', glow='#3a1424', surface='#24111a', blank='#4a323c', ring=(('#ff4f7b', '#ff6f94', '#ffb3c6'), '#ff4f7b'), web=RADIAL.format('#3a1424', '#1c0a13', '#0e060a'), tv=glow('#3a1424', '#1c0a13', '#0e060a'),
    draw=heart, colors=['#ff4f7b', '#ff8aa8', '#d92f5c'], items=3, up=True, turn=22),
 'stpatricks': dict(name="St. Patrick's Day", lamp='#35c46f', bg='#050d08', glow='#12351f', surface='#10241a', blank='#30443a', ring=(('#23a455', '#2fb863', '#8fe0a5'), '#ffc14d'), web=RADIAL.format('#12351f', '#0a1c12', '#050d08'), tv=glow('#12351f', '#0a1c12', '#050d08'),
    draw=clover, colors=['#2fbf66', '#1f8a48', '#58d487'], items=3, up=False, turn=60),
 'easter': dict(name='Easter', lamp='#ffa9c4', bg='#0c1020', glow='#2b3560', surface='#1a2138', blank='#3e4560', ring=(('#ff9dbb', '#ffb9a6', '#ffd98a'), '#ffd98a'), web='linear-gradient(#1c2a4a, #3d4672 45%, #8a6f93 78%, #c99a9a)', tv=sky((0, '#1c2a4a'), (.45, '#3d4672'), (.78, '#8a6f93'), (1, '#c99a9a')),
    draw=petal, colors=['#ffc4d8', '#fff0f5', '#ffd98a'], items=3, up=False, turn=180, scenery=EASTER, front=bunny_web),
 'july4': dict(name='Fourth of July', lamp='#ff4d62', bg='#070b18', glow='#1c2f5c', surface='#121b34', blank='#39435c', ring=(('#e8384f', '#ffffff', '#5b8cff'), '#5b8cff'), web='radial-gradient(ellipse 80% 90% at 50% 95%, #28406f, #101b38 55%, #070b18)', tv=[{"type": "glow", "at": [960, 1020], "size": 1400, "stops": [[0, '#28406f'], [.55, '#101b38'], [1, '#070b18']]}, {"type": "fireworks", "ground": 1000, "colors": ["#ff5a6e", "#ffffff", "#7da6ff"]}],
    draw=star, colors=['#ff5a6e', '#ffffff', '#7da6ff'], items=3, up=False, turn=36, scenery=FIELD, front=lambda: bursts_web() + flag_web()),
 'halloween': dict(name='Halloween', lamp='#ff8a00', bg='#0a0610', glow='#2e1446', surface='#1c1129', blank='#41344f', ring=(('#ff8a00', '#e8743f', '#b06cff'), '#b06cff'), web='linear-gradient(#0d0717, #25103a 45%, #5a2350 78%, #a4481f)', tv=sky((0, '#0d0717'), (.45, '#25103a'), (.78, '#5a2350'), (1, '#a4481f')) + [{"type": "image", "src": "moon.webp", "box": [1300, 20, 560, 560]}],
    scenery=GRAVE, front=bats_web),
 'thanksgiving': dict(name='Thanksgiving', lamp='#f09a35', bg='#120a06', glow='#4a2a17', surface='#26170f', blank='#4d3c31', ring=(('#e07a1f', '#ea9438', '#ffcf7a'), '#d94f2b'), web='radial-gradient(ellipse 80% 90% at 50% 30%, #4a2a17, #28160d 60%, #130a06)', tv=glow('#4a2a17', '#28160d', '#130a06', (960, 330), 1350),
    draw=leaf, colors=['#e07a1f', '#c8452a', '#f0b040', '#a5562a'], items=4, up=False, turn=180, scenery=HARVEST, front=leaves_web),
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
        if k == 'easter':
            sheet = Image.new('RGBA', (BUNNY[0], POSES * BUNNY[1]))
            for i in range(POSES):
                picture(svg(bunny(i / POSES), None, f'0 0 {BUNNY[0]} {BUNNY[1]}'), '/tmp/bunny.webp', shot=BUNNY); sheet.paste(Image.open('/tmp/bunny.webp').convert('RGBA'), (0, i * BUNNY[1]))
            sheet.save(f'{tv}/bunny.webp', quality=90, method=6); scene.append(HOPS)
        if k == 'july4':
            picture(svg(flag(), None, f'0 0 {FLAG[0]} {FLAG[1]}'), f'{tv}/flag.webp', shot=FLAG); scene.append({"type": "image", "src": "flag.webp", "box": [134, 190, 400, 210.5], "wave": 16})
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
