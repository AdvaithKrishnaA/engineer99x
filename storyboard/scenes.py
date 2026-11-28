"""Every storyboard frame for Engineer 99x, drawn with the kit in sprites.py."""
from sprites import *

INK = "#131A2E"
YEL = "#FFD84A"


def hud_no(x=290, y=150, left=3, pulse=False):
    o = ""
    if pulse:
        o += f'<circle cx="{x}" cy="{y}" r="25" fill="none" stroke="{YEL}" stroke-width="1.6" opacity=".55"/><circle cx="{x}" cy="{y}" r="21" fill="none" stroke="{YEL}" stroke-width="1.6" opacity=".85"/>'
    o += f'<circle cx="{x}" cy="{y}" r="17" fill="{YEL}" stroke="{INK}" stroke-width="1.6"/><text x="{x}" y="{y + 4}" text-anchor="middle" class="bx" font-size="12">NO</text>'
    for i in range(3):
        o += f'<circle cx="{x - 9 + i * 9}" cy="{y - 24}" r="3" fill="{YEL if i < left else "#fff"}" stroke="{INK}" stroke-width="1.1"/>'
    return o


def hud_swap(x=30, y=151):
    return (f'<circle cx="{x}" cy="{y}" r="16" fill="#fff" stroke="{INK}" stroke-width="1.6"/>'
            f'<path d="M{x - 7} {y - 4} h12 l-3 -3 M{x + 7} {y + 1} h-12 l3 3" fill="none" stroke="{INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<text x="{x}" y="{y + 11.4}" text-anchor="middle" class="hud" font-size="5.4" fill="{INK}">SWAP</text>')


def hud_top(mult, day, clock, burn=.35, days_done=0):
    o = chip(8, 7, mult, INK, "#fff", 11)
    for i in range(5):
        o += f'<rect x="{128 + i * 13.5}" y="9" width="11" height="5.4" rx="2" fill="{YEL if i <= days_done else "#fff"}" stroke="{INK}" stroke-width="1"/>'
    o += f'<rect x="126" y="17" width="68" height="11" rx="2.5" fill="{INK}" opacity=".85"/><text x="160" y="25" text-anchor="middle" class="hud" font-size="6.4" fill="#fff">{day} {clock}</text>'
    o += (f'<rect x="240" y="8" width="72" height="9" rx="2.5" fill="#fff" stroke="{INK}" stroke-width="1.2"/><rect x="241.6" y="9.6" width="{68.8 * burn:.1f}" height="5.8" rx="1.5" fill="#E5484D"/>'
          f'<rect x="262" y="19" width="50" height="9.6" rx="2.5" fill="{INK}" opacity=".85"/><text x="287" y="26" text-anchor="middle" class="hud" font-size="5.6" fill="#fff">BURNOUT</text>')
    return o


def other_engineer(back=True):
    c = dict(top="#B0413E", bot="#2B3350", skin="#F0C8A0", hair="#3A2A1E", shoe="#F4F4F4")
    stk = stack(2, 2, 4)
    if back:
        return fig(c, arms="carry", back=True, under=stk, front='<rect x="-7" y="-39" width="14" height="17" rx="4" fill="#8A2E2C"/>')
    return fig(c, arms="carry", front=stk)


# ------------------------------------------------------------------ key art

def hero():
    set_hz(70, 1.25)
    o = bg_mon()
    o += at(2.0, .56, vp(with_box=False, throw=True), flip=True)
    o += at(.3, .4, devops()) + at(-.05, .5, qa()) + at(.15, .64, designer())
    o += at(-1.25, 1.0, bug())
    o += at(-.35, 1.0, engineer(3, 3, sway=-6))
    o += at(.5, .86, pm("no"))
    o += arc(251, 99, 238, 104, lift=6) + arc(236, 112, 252, 150, lift=-14)
    o += burst(231, 107, 11, "NO")
    o += gr(254, 160, 1.1, 16, box("#FF8FB1"))
    o += bubble(118, 62, "Not this sprint.", tail=80)
    o += bubble(236, 50, "One small ask!", tail=31)
    return o


def gameplay():
    set_hz(40)
    o = bg_mon()
    o += lane_fill(0, .2, .64, YEL, .42) + chevrons(0, (.3, .4, .52))
    o += at(0, .3, chai())
    o += at(-1, .4, meeting()) + at(1, .37, bug(), size=1.2)
    o += at(-1, .64, engineer(3, 2, sway=4, back=True))
    o += at(-.62, .72, pm(back=True))
    o += hud_top("99.25x", "MON", "11:20", .3, 0) + hud_swap() + hud_no()
    o += (callout(76, 92, 1) + callout(76, 16, 2) + callout(143, 64, 3) + callout(176, 122, 4)
          + callout(214, 76, 5) + callout(56, 140, 6) + callout(262, 138, 7))
    return o


# ------------------------------------------------------------------ PM abilities

def pm_no():
    set_hz(70, 1.25)
    o = bg_mon()
    o += at(1.6, .62, vp(with_box=False, throw=True), flip=True)
    o += at(-.5, .92, engineer(3, 1, sway=-3))
    o += at(.2, 1.0, pm("no"))
    o += arc(240, 102, 219, 110, lift=6)
    o += burst(213, 113, 12, "NO") + gr(226, 82, .9, 24, box("#7FB7FF"))
    o += arc(214, 104, 224, 86, lift=2)
    o += bubble(92, 72, "Not this sprint.", tail="r")
    o += chip(8, 8, "NO  2 of 3 left", YEL, INK)
    return o


def pm_async():
    set_hz(70, 1.25)
    o = bg_tue()
    o += at(-.4, .68, engineer(3, 1))
    o += gr(86, 128, .78, -24, crowd(C_GREY2, arms="up")) + gr(246, 124, .78, 22, crowd(C_GREY3, arms="up"))
    for i, (x, y, r, s) in enumerate([(70, 78, -20, 1.0), (108, 96, 14, .8), (232, 84, 24, 1.0), (268, 104, -12, .8), (196, 70, 8, .7), (130, 64, -30, .7)]):
        o += gr(x, y, s, r, invite())
    o += burst(160, 116, 38, "", fill="#fff")
    o += at(0, 1.0, pm("run"))
    o += bubble(150, 74, "Moved to async.", tail="l")
    return o


def pm_descope():
    set_hz(70, 1.25)
    o = bg_thu()
    o += at(-.3, 1.0, engineer(3, 4, sway=-13))
    o += at(-1.05, .96, pm("up"))
    o += gr(59, 96, 1.2, -6, box("#9BE08A", "v2", 23, 10))
    o += arc(90, 70, 72, 84, lift=8, col="#fff")
    o += bubble(4, 50, "That one is v2.", tail=56)
    o += chip(196, 8, "SCOPE  8 → 7", YEL, INK)
    return o


def pm_roadmap():
    set_hz(44)
    o = bg_wed()
    o += lane_fill(1, .16, .74, YEL, .34) + chevrons(1, (.26, .36, .48, .62))
    o += at(0, .4, crate(), size=1.4) + at(-1, .5, bug(), size=1.2)
    o += at(0, .78, engineer(3, 2, sway=3, back=True))
    o += at(.4, .86, pm("no", back=True))
    o += bubble(204, 92, "Go right.", tail="l")
    return o


# ------------------------------------------------------------------ Monday

def mon1():
    set_hz(70, 1.25)
    o = bg_mon()
    o += at(-.35, 1.0, engineer(3, 0, legs="stand"))
    o += at(.4, 1.0, pm("give", legs="stand"), flip=True)
    o += bubble(172, 74, "It's just a small feature.", tail=28)
    o += chip(8, 8, "99.00x → 99.25x", INK, "#fff")
    return o


def mon2():
    set_hz(44)
    o = bg_mon()
    o += at(1, .5, meeting())
    o += at(0, .42, chair(), size=1.3)
    for i, (dx, r) in enumerate([(0, 14), (26, -10), (50, 20)]):
        x, y = P(-1, .6)
        o += gr(x - 26 + dx, y - 34 + i * 3, .8, r, invite())
        o += f'<path d="M{x - 44 + dx} {y - 34 + i * 3} h10" stroke="{INK}" stroke-width="1" stroke-linecap="round" opacity=".5"/>'
    o += at(0, .8, engineer(3, 0, back=True)) + at(.42, .88, pm(back=True))
    o += chip(58, 52, "SLIDE ↓", "#fff", INK) + chip(140, 60, "JUMP ↑", "#fff", INK) + chip(214, 50, "DODGE ←", "#fff", INK)
    return o


def mon3():
    set_hz(44)
    o = bg_mon()
    o += at(1.3, .56, vp(with_box=False, throw=True), flip=True)
    o += at(0, .8, engineer(3, 0, back=True)) + at(.42, .88, pm(back=True))
    o += arc(214, 92, 156, 104, lift=22) + gr(186, 82, .9, -18, box(YEL))
    o += bubble(206, 54, "One small ask!", tail="l")
    o += hud_no(pulse=True)
    return o


# ------------------------------------------------------------------ Tuesday

def tue1():
    set_hz(70, 1.25)
    o = bg_tue()
    o += at(-1.0, .8, pm("hold"))
    o += at(-.2, 1.0, engineer(3, 1, sway=-1, rounded=True))
    o += at(.62, .98, designer())
    o += bubble(186, 68, "Can it breathe a little?", tail=34)
    o += chip(8, 8, "99.25x → 99.50x", INK, "#fff")
    return o


def tue2():
    set_hz(44)
    o = bg_tue()
    o += at(.5, .5, bikeshed())
    o += at(.2, .58, crowd(C_GREY2, arms="up")) + at(.85, .58, crowd(C_GREY3, arms="give"), flip=True)
    o += bubble(140, 62, "Blue.", tail="r") + bubble(198, 58, "Teal.", tail="l")
    o += lane_fill(-1, .3, .74, YEL, .3) + chevrons(-1, (.42, .56))
    o += at(-1, .8, engineer(3, 1, back=True, rounded=True)) + at(-.6, .88, pm(back=True)) + at(-.1, .98, designer(back=True))
    return o


def tue3():
    set_hz(70, 1.25)
    o = bg_tue()
    a, b, c, d = P(-.86, 1.1), P(.86, 1.1), P(.86, .1), P(-.86, .1)
    o += f'<polygon points="{a[0]:.1f},{a[1]:.1f} {b[0]:.1f},{b[1]:.1f} {c[0]:.1f},{c[1]:.1f} {d[0]:.1f},{d[1]:.1f}" fill="#B98A57" stroke="#7A5A30" stroke-width="1.4"/>'
    for i, k in enumerate((.36, .5, .7, .96)):
        o += at(-1.22, k, crowd([C_GREY, C_GREY2, C_GREY3][i % 3])) + at(1.22, k, crowd([C_GREY3, C_GREY, C_GREY2][i % 3]))
        for l in (-.62, .62):
            x, y = P(l, k * .96)
            o += f'<rect x="{x - 7 * k:.1f}" y="{y - 9 * k:.1f}" width="{14 * k:.1f}" height="{9 * k:.1f}" rx="1" fill="#2B2F3A"/>'
    o += at(.3, .52, designer()) + at(-.3, .7, engineer(3, 2, sway=-4, rounded=True)) + at(0, .98, pm("run"))
    for i in range(22):
        x, y = 14 + rnd(i * 2.3) * 292, 10 + rnd(i * 5.1) * 120
        o += f'<rect x="{x:.1f}" y="{y:.1f}" width="6.5" height="6.5" fill="{ASK[i % 5]}" transform="rotate({rnd(i) * 70 - 35:.0f} {x + 3:.1f} {y + 3:.1f})" opacity=".95"/>'
    o += bubble(196, 66, "Can you see my screen?", tail=46)
    return o


# ------------------------------------------------------------------ Wednesday

def wed1():
    set_hz(70, 1.25)
    o = bg_wed()
    o += at(-1.5, .56, bug(flag=True)) + at(.95, .44, bug(flag=True)) + at(1.4, .72, bug(flag=True))
    o += at(.1, .62, designer()) + at(-.95, .8, pm("hold"))
    o += '<polygon points="213,106 128,182 310,182" fill="#FFF6B0" opacity=".16"/>'
    o += at(-.25, .98, engineer(3, 2, sway=-3, rounded=True))
    o += at(.55, 1.0, qa())
    o += bubble(96, 70, "Works on my machine is not a test plan.", tail=118)
    o += chip(8, 8, "99.50x → 99.75x", INK, "#fff")
    return o


def wed2():
    o = '<rect width="320" height="180" fill="#fff"/><rect y="140" width="320" height="40" fill="#000"/>'
    for x in range(0, 320, 20):
        o += f'<rect x="{x}" y="145" width="10" height="2" fill="#fff"/>'
    for i in range(3):
        o += f'<rect x="{24 + i * 1}" y="{108 - (i + 1) * 9}" width="18" height="8" fill="#fff" stroke="#000" stroke-width="2"/>'
    o += pix("player", 48, 108) + pix("bug", 176, 108) + pix("meeting", 252, 108) + pix("pay", 116, 46)
    o += '<text x="12" y="20" class="hud" font-size="9" fill="#000">SCORE: 2048</text><text x="12" y="34" class="hud" font-size="9" fill="#000">PAY: $900</text>'
    o += '<rect x="226" y="12" width="82" height="10" fill="none" stroke="#000" stroke-width="2"/><rect x="229" y="15" width="34" height="4" fill="#000"/><text x="226" y="34" class="hud" font-size="7" fill="#000">BURNOUT</text>'
    o += chip(110, 88, "LEGACY MODE 00:10", YEL, INK)
    return o


def wed3():
    set_hz(44)
    o = bg_wed()
    o += lane_fill(-1, .08, 1.1, "#2DA44E", .28) + lane_fill(1, .08, 1.1, "#E5484D", .28)
    o += at(1, .6, other_engineer())
    o += at(-1, .8, engineer(3, 2, sway=3, back=True, rounded=True)) + at(-.6, .88, pm(back=True)) + at(-1.5, .96, qa(back=True))
    o += '<text x="52" y="172" class="hud" font-size="7.4" fill="#7CF29C">&lt;&lt;&lt;&lt;&lt;&lt;&lt; YOURS</text>'
    o += '<text x="160" y="172" text-anchor="middle" class="hud" font-size="7.4" fill="#C9D3FF">=======</text>'
    o += '<text x="268" y="172" text-anchor="end" class="hud" font-size="7.4" fill="#FF9AA0">&gt;&gt;&gt;&gt;&gt;&gt;&gt; THEIRS</text>'
    o += bubble(200, 58, "Mine was first.", tail="l")
    o += chip(8, 8, "CONFLICT  pick a lane", YEL, INK)
    return o


# ------------------------------------------------------------------ Thursday

def thu1():
    set_hz(70, 1.25)
    o = bg_thu()
    o += at(1.0, .5, chai("#FFD1F0")) + at(-1.45, .86, beanbag()) + at(1.4, .8, pizza())
    o += at(.3, .5, designer()) + at(-.02, .62, qa()) + at(-.95, .82, pm("hold"))
    o += at(-.2, .98, engineer(3, 3, sway=-5, rounded=True))
    o += at(.62, 1.0, devops())
    o += bubble(190, 68, "It's always DNS.", tail=30)
    o += chip(8, 8, "99.75x → 100.00x", INK, "#fff")
    return o


def thu2():
    set_hz(70, 1.25)
    o = bg_thu()
    o += at(-1.45, .62, marketing())
    o += at(1.15, .8, sales())
    o += at(-.1, 1.0, engineer(3, 5, sway=-9, rounded=True))
    o += at(.5, .92, pm("no"))
    o += bubble(206, 44, "I already sold it.", tail=44)
    o += bubble(4, 60, "We announced it!", tail=68)
    return o


def thu3():
    set_hz(44)
    o = bg_thu()
    x, y = P(1.9, .72)
    o += g(x, y, .72 * 1.25, '<rect x="-17" y="-60" width="34" height="60" rx="1.5" fill="#3A2F78" stroke="#FF6FB5" stroke-width="1.6"/><rect x="-14" y="-56" width="28" height="9" rx="1.5" fill="#FF6FB5"/><text x="0" y="-49.4" text-anchor="middle" class="bx" font-size="5.4">MEETING</text><rect x="-13" y="-42" width="26" height="38" fill="#6C5BD0" opacity=".5"/>')
    o += at(1.55, .76, qa(arms="up"))
    o += at(0, .8, engineer(3, 3, sway=4, back=True, rounded=True)) + at(.42, .88, pm(back=True)) + at(-.46, .9, designer(back=True)) + at(-.85, 1.0, devops(back=True))
    for i in range(18):
        ex, ey = 20 + rnd(i * 3.7) * 280, 34 + rnd(i * 9.1) * 78
        o += gr(ex, ey, .55 + rnd(i * 2.2) * .6, rnd(i * 1.7) * 80 - 40, envelope())
    o += chip(8, 8, "99.75x  QA is in a meeting", "#E5484D", "#fff")
    return o


# ------------------------------------------------------------------ Friday

def fri1():
    set_hz(44)
    o = bg_fri()
    o += at(-1, .42, fire(1.5)) + at(1, .36, fire(1.5))
    fx, fy = P(0, .5)
    ex, ey = P(-.4, .86)
    o += f'<polygon points="{ex + 10:.1f},{ey - 34:.1f} {fx - 12:.1f},{fy - 16:.1f} {fx + 12:.1f},{fy + 2:.1f}" fill="#F4F6FB" opacity=".55"/>'
    o += at(0, .5, fire(.8))
    for i in range(5):
        o += f'<circle cx="{fx - 8 + i * 5:.1f}" cy="{fy - 18 - rnd(i) * 10:.1f}" r="{3 + rnd(i * 3) * 3:.1f}" fill="#F4F6FB" opacity=".6"/>'
    o += at(0, .8, engineer(3, 2, sway=3, back=True, rounded=True)) + at(.42, .88, pm(back=True)) + at(-.4, .86, devops(back=True))
    o += at(.85, 1.0, qa(back=True)) + at(-.82, 1.02, designer(back=True))
    o += '<rect x="226" y="52" width="26" height="12" fill="#D9D3D0" stroke="#5A4A48" stroke-width="1" transform="rotate(-24 239 58)"/><path d="M236 34 v10 M246 30 v10" stroke="#D9D3D0" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>'
    for i in range(14):
        sx, sy = 10 + rnd(i * 4.3) * 300, 6 + rnd(i * 8.9) * 60
        o += f'<path d="M{sx:.1f} {sy:.1f} l-1.5 7" stroke="#9FD0FF" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>'
    return o


def fri2():
    set_hz(70, 1.25)
    o = bg_fri()
    o += at(.2, .46, devops()) + at(-.2, .56, qa()) + at(.0, .68, designer())
    o += at(1.05, .78, founder())
    o += at(-.55, .96, engineer(3, 2, sway=-4, rounded=True))
    o += at(.3, .98, pm("no"))
    o += burst(221, 112, 12, "NO")
    o += bubble(186, 36, "What if it also did AI?", tail=54)
    o += chip(8, 8, "LAST NO", YEL, INK)
    return o


def fri3():
    set_hz(44)
    o = bg_fri(show_door=False)
    o += at(0, .5, door("100.00x"), size=1.6)
    o += at(-.05, .66, engineer(3, 2, sway=2, back=True, rounded=True, arms="up"))
    o += at(.5, .68, pm("up", back=True)) + at(-.55, .7, designer(back=True, arms="up"))
    o += at(.95, .76, qa(back=True, arms="up")) + at(-1.0, .78, devops(back=True, arms="up"))
    for i in range(34):
        cx, cy = 20 + rnd(i * 2.9) * 280, 8 + rnd(i * 6.3) * 96
        o += f'<rect x="{cx:.1f}" y="{cy:.1f}" width="4.4" height="2.4" fill="{ASK[i % 6]}" transform="rotate({rnd(i * 1.9) * 180:.0f} {cx:.1f} {cy:.1f})"/>'
    o += chip(8, 8, "FRI 16:59", INK, "#fff")
    return o


# ------------------------------------------------------------------ cast portraits

def portrait(inner, tint, s=1.5, x=60, y=97):
    return f'<rect width="120" height="104" rx="6" fill="{tint}"/>' + g(x, y, s, inner)


CAST = {
    "eng": lambda: portrait(engineer(3, 0, legs="stand"), "#CFEDE8", x=66),
    "pm": lambda: portrait(pm("hold", legs="stand"), "#D5DCF5", x=64),
    "des": lambda: portrait(designer(legs="stand"), "#FBD9E3"),
    "qa": lambda: portrait(qa(legs="stand"), "#D6EFD9", x=56),
    "ops": lambda: portrait(devops(legs="stand"), "#FCE3C8", x=56),
    "vp": lambda: portrait(vp(), "#E3E6EE", s=1.25, x=52, y=98),
    "sales": lambda: portrait(sales(), "#E6DCFA", s=1.12, y=99),
    "mkt": lambda: portrait(marketing(), "#FBD6E3", s=1.35, x=46, y=98),
    "founder": lambda: portrait(founder(), "#DDDDE4", s=1.05, y=99),
    "bug": lambda: portrait(bug(), "#F9D9D6", s=2.4, y=82),
    "meeting": lambda: portrait(meeting(), "#E3E6EE", s=1.05, y=96),
    "storm": lambda: '<rect width="120" height="104" rx="6" fill="#DCE6FA"/>' + "".join(gr(18 + rnd(i * 3.3) * 84, 18 + rnd(i * 7.1) * 68, .9 + rnd(i) * .7, rnd(i * 2) * 70 - 35, envelope()) for i in range(9)),
    "debt": lambda: portrait(crate(), "#EEDFC9", s=2.2, y=82),
    "fire": lambda: portrait(fire(), "#FFD9C2", s=2.3, y=88),
}
