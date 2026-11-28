"""Drawing kit for the Engineer 99x storyboard: perspective, characters, props, backdrops.

Every function returns an SVG fragment (string). Panels are 320x180.
"""
import math
from html import escape as E

W, H = 320, 180
_hz = [70]  # horizon line of the current panel
_cs = [1.0]  # character scale: close shots draw people larger than wide ones


def set_hz(v, cs=1.0):
    _hz[0] = v
    _cs[0] = cs


def P(l, k):
    """Lane l (-1, 0, 1) at scale k (1 = nearest the camera) -> (x, y)."""
    hz = _hz[0]
    return 160 + l * 96 * k, hz + (172 - hz) * k


def g(x, y, s, inner, flip=False):
    sx = -s if flip else s
    return f'<g transform="translate({x:.1f} {y:.1f}) scale({sx:.3f} {s:.3f})">{inner}</g>'


def gr(x, y, s, rot, inner):
    return f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot}) scale({s:.3f})">{inner}</g>'


def at(l, k, inner, flip=False, size=1.0):
    x, y = P(l, k)
    return g(x, y, k * size * _cs[0], inner, flip)


def rnd(i):
    v = math.sin(i * 12.9898) * 43758.5453
    return v - math.floor(v)


# ---------------------------------------------------------------- people

ARMS = {
    "run": ("M-9 -37 Q-17 -32 -15 -24", (-15, -24), "M9 -37 Q17 -30 14 -22", (14, -22)),
    "carry": ("M-9 -37 Q-21 -31 -23 -23", (-23, -23), "M8 -36 Q3 -25 -5 -22", (-5, -22)),
    "no": ("M-9 -37 Q-17 -32 -15 -24", (-15, -24), "M9 -37 L23 -44", (24, -45)),
    "hold": ("M-9 -37 Q-17 -33 -15 -28", (-15, -28), "M9 -37 Q17 -30 14 -22", (14, -22)),
    "stand": ("M-9 -37 L-12 -22", (-12, -22), "M9 -37 L12 -22", (12, -22)),
    "give": ("M-9 -37 L-12 -22", (-12, -22), "M9 -36 L22 -31", (23, -31)),
    "up": ("M-9 -38 L-15 -54", (-15, -55), "M9 -38 L15 -54", (15, -55)),
    "lift": ("M-9 -38 L-6 -56", (-6, -57), "M9 -38 L6 -56", (6, -57)),
}


def fig(c, legs="run", arms="run", back=False, behind="", front="", under="", pose=0, shadow=True):
    top, bot, skin, hair = c["top"], c["bot"], c["skin"], c["hair"]
    shoe = c.get("shoe", "#F4F4F4")
    o = '<ellipse cx="0" cy="1" rx="13" ry="3.4" fill="#000" opacity=".2"/>' if shadow else ""
    o += under
    if legs == "run":
        a, b = (12, -22) if pose == 0 else (-22, 12)
        o += (f'<g transform="rotate({a} -4 -20)"><rect x="-7.5" y="-21" width="7" height="21" rx="3.2" fill="{bot}"/>'
              f'<ellipse cx="-4" cy="0" rx="4.6" ry="2.6" fill="{shoe}"/></g>')
        o += (f'<g transform="rotate({b} 4 -20)"><rect x=".5" y="-21" width="7" height="17" rx="3.2" fill="{bot}"/>'
              f'<ellipse cx="4" cy="-4" rx="4.6" ry="2.6" fill="{shoe}"/></g>')
    else:
        o += (f'<rect x="-8" y="-21" width="7" height="21" rx="3.2" fill="{bot}"/><rect x="1" y="-21" width="7" height="21" rx="3.2" fill="{bot}"/>'
              f'<ellipse cx="-4.6" cy="0" rx="4.6" ry="2.6" fill="{shoe}"/><ellipse cx="4.6" cy="0" rx="4.6" ry="2.6" fill="{shoe}"/>')
    o += f'<rect x="-10" y="-41" width="20" height="24" rx="7" fill="{top}"/>'
    lp, lh, rp, rh = ARMS[arms]
    for path, hand in ((lp, lh), (rp, rh)):
        o += f'<path d="{path}" fill="none" stroke="{top}" stroke-width="5.6" stroke-linecap="round"/>'
        o += f'<circle cx="{hand[0]}" cy="{hand[1]}" r="3" fill="{skin}"/>'
    o += behind
    o += f'<circle cx="0" cy="-50" r="9" fill="{skin}"/>'
    if back:
        o += f'<circle cx="0" cy="-50.6" r="9.4" fill="{hair}"/>'
    else:
        o += f'<path d="M-9.3 -51 a9.3 9.3 0 0 1 18.6 0 q-4.5 -5.5 -9.3 -4.2 q-4.8 -1.3 -9.3 4.2z" fill="{hair}"/>'
        o += '<circle cx="-3.3" cy="-48.6" r="1.15" fill="#1b1b1b"/><circle cx="3.3" cy="-48.6" r="1.15" fill="#1b1b1b"/>'
        o += '<path d="M-2.6 -44.6 q2.6 2.2 5.2 0" fill="none" stroke="#1b1b1b" stroke-width="1" stroke-linecap="round"/>'
    return o + front


MVP = ["#D7A369", "#C48F58"]
ASK = ["#FFD84A", "#FF8FB1", "#7FB7FF", "#9BE08A", "#C9A2FF", "#FFB36B"]


def stack(n, asks=0, sway=0.0, x0=-14, y0=-22, rounded=False):
    o = f'<g transform="translate({x0} {y0}) rotate({sway})">'
    for i in range(n + asks):
        col = MVP[i % 2] if i < n else ASK[(i - n) % len(ASK)]
        dx = i * sway * 0.10
        y = -(i + 1) * 8.6
        rx = 3.6 if rounded else 1
        o += (f'<rect x="{-10.5 + dx:.1f}" y="{y:.1f}" width="21" height="8" rx="{rx}" fill="{col}" stroke="#3b2a17" stroke-opacity=".55" stroke-width=".7"/>'
              f'<rect x="{-7 + dx:.1f}" y="{y + 3.2:.1f}" width="7" height="1.6" fill="#3b2a17" opacity=".4"/>')
    return o + "</g>"


def box(col="#FFD84A", label="", w=21, h=8):
    o = f'<rect x="{-w / 2}" y="{-h}" width="{w}" height="{h}" rx="1" fill="{col}" stroke="#3b2a17" stroke-opacity=".6" stroke-width=".7"/>'
    if label:
        o += f'<text x="0" y="{-h / 2 + 2}" text-anchor="middle" class="bx" font-size="{h * 0.55:.1f}">{E(label)}</text>'
    else:
        o += f'<rect x="{-w / 2 + 3}" y="{-h + 3}" width="7" height="1.6" fill="#3b2a17" opacity=".4"/>'
    return o


C_ENG = dict(top="#2F8F83", bot="#2B3350", skin="#C98E63", hair="#1E1B22", shoe="#F4F4F4")
C_PM = dict(top="#27376B", bot="#CDBA9B", skin="#EBBE96", hair="#6B3320", shoe="#FFFFFF")
C_DES = dict(top="#E86A8E", bot="#34384A", skin="#8E5B3C", hair="#141414", shoe="#FFD84A")
C_QA = dict(top="#4FA35A", bot="#48536E", skin="#F1CBA6", hair="#C7742B", shoe="#FFFFFF")
C_OPS = dict(top="#F08A24", bot="#2F374E", skin="#B7774E", hair="#1b1b1b", shoe="#16181D")
C_GREY = dict(top="#9AA3B8", bot="#5E667C", skin="#D9B79A", hair="#4A4F5E", shoe="#DADDE6")
C_GREY2 = dict(top="#B5A6C9", bot="#5E667C", skin="#B98562", hair="#2A2A33", shoe="#DADDE6")
C_GREY3 = dict(top="#8DB3B0", bot="#5E667C", skin="#F0CDAE", hair="#7A4B2A", shoe="#DADDE6")


def engineer(n=3, asks=0, sway=0.0, back=False, pose=0, carry=True, legs="run", rounded=False, arms=None):
    hood = '<circle cx="0" cy="-49" r="11.2" fill="#1F6F66"/>'
    stk = stack(n, asks, sway, rounded=rounded) if carry else ""
    hp = ('<path d="M-9.6 -51 a9.6 9.6 0 0 1 19.2 0" fill="none" stroke="#F2F2F2" stroke-width="2.2"/>'
          '<rect x="-12.2" y="-53" width="4" height="8" rx="2" fill="#F2F2F2"/><rect x="8.2" y="-53" width="4" height="8" rx="2" fill="#F2F2F2"/>')
    a = arms or ("carry" if carry else "run")
    if back:
        pack = '<rect x="-7" y="-39" width="14" height="17" rx="4" fill="#1F6F66"/><rect x="-4" y="-33" width="8" height="5" rx="1.5" fill="#FFD84A"/>'
        return fig(C_ENG, legs=legs, arms=a, back=True, behind=hood, front=pack + hp, under=stk, pose=pose)
    badge = ('<path d="M-4 -41 L0 -32 L4 -41" fill="none" stroke="#FFD84A" stroke-width="1.1"/>'
             '<rect x="-3.2" y="-33" width="6.4" height="7.4" rx="1" fill="#fff"/><rect x="-2" y="-31" width="4" height="1.3" fill="#131A2E"/>'
             '<rect x="-2" y="-28.8" width="2.6" height="1" fill="#131A2E" opacity=".5"/>')
    return fig(C_ENG, legs=legs, arms=a, behind=hood, front=hp + badge + stk, pose=pose)


def pm(arms="hold", back=False, pose=1, legs="run", extra=""):
    hair = f'<rect x="-10.6" y="-59.6" width="21.2" height="23" rx="10" fill="{C_PM["hair"]}"/>'
    tablet = '<rect x="-21" y="-36" width="9.5" height="12.5" rx="1.6" fill="#1B2233"/><rect x="-19.8" y="-34.8" width="7.1" height="9.4" rx=".8" fill="#6FB1FF"/>'
    if back:
        return fig(C_PM, legs=legs, arms=arms, back=True, front=hair + (tablet if arms == "hold" else "") + extra, pose=pose)
    tee = '<path d="M-4.6 -41 L0 -30.5 L4.6 -41z" fill="#F4F6FB"/>'
    lan = '<path d="M-3 -41 L0 -34 L3 -41" fill="none" stroke="#FF8FB1" stroke-width="1"/>'
    return fig(C_PM, legs=legs, arms=arms, behind=hair, front=tee + lan + (tablet if arms == "hold" else "") + extra, pose=pose)


def designer(back=False, pose=0, legs="run", arms="run"):
    beanie = '<path d="M-9.7 -51.4 a9.7 9.7 0 0 1 19.4 0z" fill="#FFD84A"/><rect x="-10.5" y="-53" width="21" height="3.8" rx="1.9" fill="#E2B62C"/><circle cx="0" cy="-61.5" r="2.2" fill="#E2B62C"/>'
    stylus = '<path d="M14.5 -21 L20 -35" stroke="#F4F6FB" stroke-width="1.8" stroke-linecap="round"/>' if arms == "run" else ""
    return fig(C_DES, legs=legs, arms=arms, back=back, front=beanie + stylus, pose=pose)


def qa(back=False, pose=1, legs="run", arms="run"):
    band = '<rect x="-9.4" y="-56.4" width="18.8" height="2.8" rx="1.2" fill="#2B2F3A"/>'
    f = band
    if not back:
        f += '<circle cx="0" cy="-55" r="2.6" fill="#FFF6B0" stroke="#2B2F3A" stroke-width=".7"/>'
        f += '<circle cx="-3.4" cy="-48.6" r="3.1" fill="none" stroke="#22252E" stroke-width=".9"/><circle cx="3.4" cy="-48.6" r="3.1" fill="none" stroke="#22252E" stroke-width=".9"/>'
    if arms == "run":
        f += '<path d="M12.5 -23.5 L10 -19.5" stroke="#22252E" stroke-width="2" stroke-linecap="round"/><circle cx="16.5" cy="-27.5" r="5" fill="#CFEBFF" fill-opacity=".55" stroke="#22252E" stroke-width="1.5"/>'
    return fig(C_QA, legs=legs, arms=arms, back=back, front=f, pose=pose)


def devops(back=False, pose=0, legs="run", arms="run"):
    cap = '<path d="M-9.6 -51.6 a9.6 9.6 0 0 1 19.2 0z" fill="#2F374E"/>'
    if not back:
        cap += '<rect x="-11.5" y="-53" width="16" height="2.8" rx="1.4" fill="#1D2334"/>'
    vest = '<rect x="-10" y="-34" width="20" height="2.3" fill="#FFE45C"/><rect x="-10" y="-27.5" width="20" height="2.3" fill="#FFE45C"/>'
    ext = '<rect x="11.5" y="-38" width="7" height="16" rx="3.2" fill="#D8322B"/><rect x="13.5" y="-41" width="3" height="3.4" fill="#2B2F3A"/><path d="M15 -41 q5 -3 7 2" fill="none" stroke="#2B2F3A" stroke-width="1.2"/>'
    return fig(C_OPS, legs=legs, arms=arms, back=back, front=vest + cap + ext, pose=pose)


def vp(with_box=True, col="#FFD84A", throw=False):
    c = dict(top="#5C6477", bot="#3A4152", skin="#E2B08A", hair="#C3C6CF", shoe="#1E2029")
    tie = '<path d="M-3.6 -41 L0 -36 L3.6 -41z" fill="#F4F6FB"/><path d="M-1.4 -37 L1.4 -37 L2 -27 L0 -24.5 L-2 -27z" fill="#C8372D"/>'
    o = '<ellipse cx="0" cy="1.5" rx="19" ry="3.6" fill="#000" opacity=".22"/>'
    o += g(0, -9, 1, fig(c, legs="stand", arms="give" if (with_box or throw) else "stand", front=tie, shadow=False))
    o += ('<rect x="-12" y="-10" width="24" height="4.4" rx="2.2" fill="#4A5163"/>'
          '<circle cx="-13" cy="-5.6" r="6.2" fill="#20242F"/><circle cx="13" cy="-5.6" r="6.2" fill="#20242F"/>'
          '<circle cx="-13" cy="-5.6" r="2.1" fill="#8892A6"/><circle cx="13" cy="-5.6" r="2.1" fill="#8892A6"/>'
          '<path d="M0 -10 L0 -37 M-8 -37 L8 -37" stroke="#8892A6" stroke-width="2" stroke-linecap="round" fill="none"/>')
    if with_box:
        o += g(26, -42, 1, box(col))
    return o


def sales():
    c = dict(top="#7B4DDB", bot="#2E3247", skin="#F0C39D", hair="#3A2418", shoe="#fff")
    hs = '<path d="M-9.6 -51 a9.6 9.6 0 0 1 19.2 0" fill="none" stroke="#22252E" stroke-width="1.6"/><path d="M-9.6 -49 q-2 7 6 6" fill="none" stroke="#22252E" stroke-width="1.2"/>'
    big = '<rect x="-17" y="-80" width="34" height="19" rx="1.5" fill="#FF8FB1" stroke="#3b2a17" stroke-opacity=".6" stroke-width=".8"/><text x="0" y="-66.5" text-anchor="middle" class="bx" font-size="9">SOLD</text>'
    return fig(c, arms="lift", front=hs + big, pose=1)


def marketing():
    c = dict(top="#E0457B", bot="#3A3F55", skin="#A66E48", hair="#17171B", shoe="#fff")
    mega = ('<polygon points="13,-25 29,-34 29,-13" fill="#FFD84A" stroke="#3b2a17" stroke-opacity=".5" stroke-width=".7"/><rect x="10" y="-27" width="5" height="6" rx="1" fill="#2B2F3A"/>'
            '<path d="M33 -30 q4 6 0 13 M37 -34 q7 10 0 21" fill="none" stroke="#FFD84A" stroke-width="1.4" stroke-linecap="round"/>')
    return fig(c, arms="run", front=mega, pose=0)


def founder():
    c = dict(top="#16181D", bot="#3B4258", skin="#EDC4A2", hair="#2B2B2B", shoe="#F4F4F4")
    neck = '<rect x="-4.5" y="-43.5" width="9" height="4.5" rx="2" fill="#16181D"/>'
    glow = ('<circle cx="0" cy="-74" r="19" fill="#C9A2FF" opacity=".35"/>'
            '<rect x="-15" y="-84" width="30" height="20" rx="2" fill="#C9A2FF" stroke="#3b2a17" stroke-opacity=".6" stroke-width=".8"/><text x="0" y="-69.5" text-anchor="middle" class="bx" font-size="10">+AI</text>'
            '<path d="M20 -88 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" fill="#fff"/>')
    return fig(c, arms="lift", legs="stand", front=neck + glow)


def crowd(c, arms="stand", back=False):
    return fig(c, legs="stand", arms=arms, back=back)


# ---------------------------------------------------------------- props

def bug(flag=False):
    o = '<ellipse cx="0" cy="1" rx="13" ry="3.2" fill="#000" opacity=".22"/>'
    for s in (-1, 1):
        for i, yy in enumerate((-12, -8, -4)):
            o += f'<path d="M{s * 8} {yy} l{s * 8} {-3 + i * 3} l{s * 3} {4}" fill="none" stroke="#2A0D0D" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
    o += '<ellipse cx="0" cy="-9" rx="10" ry="8.6" fill="#C4342B"/><path d="M0 -17.4 L0 -.6" stroke="#2A0D0D" stroke-width="1.1"/>'
    o += '<circle cx="-4.5" cy="-11" r="1.6" fill="#2A0D0D"/><circle cx="4.5" cy="-6.5" r="1.6" fill="#2A0D0D"/>'
    o += '<circle cx="0" cy="-19" r="5" fill="#2A0D0D"/><circle cx="-2" cy="-19.6" r="1.2" fill="#FFE45C"/><circle cx="2" cy="-19.6" r="1.2" fill="#FFE45C"/>'
    o += '<path d="M-2.5 -23 q-3 -5 -7 -4 M2.5 -23 q3 -5 7 -4" fill="none" stroke="#2A0D0D" stroke-width="1.1" stroke-linecap="round"/>'
    if flag:
        o += '<ellipse cx="0" cy="-10" rx="19" ry="17" fill="none" stroke="#FFE45C" stroke-width="1.6" stroke-dasharray="4 3"/>'
    return o


def invite(rot=0):
    return (f'<g transform="rotate({rot})"><rect x="-8.5" y="-9" width="17" height="16" rx="2" fill="#fff" stroke="#22252E" stroke-width=".9"/>'
            '<rect x="-8.5" y="-9" width="17" height="5" rx="2" fill="#E5484D"/>'
            '<circle cx="-4" cy="0" r="1.1" fill="#9AA3B8"/><circle cx="0" cy="0" r="1.1" fill="#9AA3B8"/><circle cx="4" cy="0" r="1.1" fill="#E5484D"/><circle cx="-4" cy="3.6" r="1.1" fill="#9AA3B8"/><circle cx="0" cy="3.6" r="1.1" fill="#9AA3B8"/></g>')


def meeting(pop=False):
    o = '<ellipse cx="0" cy="1" rx="26" ry="5" fill="#000" opacity=".18"/>'
    o += g(-15, -2, .86, crowd(C_GREY2, back=False)) + g(15, -2, .86, crowd(C_GREY3)) + g(0, 2, .92, crowd(C_GREY, arms="up" if pop else "stand"))
    o += g(0, -68, 1.15, invite(-8))
    return o


def chair():
    return ('<ellipse cx="0" cy="1" rx="12" ry="3" fill="#000" opacity=".2"/>'
            '<path d="M-10 0 L10 0 M-6 -3 L6 3 M-6 3 L6 -3" stroke="#22252E" stroke-width="1.8" stroke-linecap="round"/>'
            '<rect x="-1.2" y="-13" width="2.4" height="12" fill="#5E667C"/><rect x="-9.5" y="-17" width="19" height="5.5" rx="2.5" fill="#3D5AA8"/>'
            '<rect x="-8" y="-34" width="16" height="16" rx="5" fill="#4A6BC4"/>')


def crate(label="TECH DEBT"):
    return ('<ellipse cx="0" cy="1" rx="18" ry="3.4" fill="#000" opacity=".25"/>'
            '<rect x="-16" y="-25" width="32" height="25" rx="1.2" fill="#8A5A2B" stroke="#4A2E12" stroke-width="1.1"/>'
            '<path d="M-16 -17 H16 M-16 -8 H16 M-16 -25 L16 0" stroke="#4A2E12" stroke-width=".9" opacity=".7"/>'
            f'<rect x="-13" y="-16.5" width="26" height="8" fill="#F4E7C8"/><text x="0" y="-10.3" text-anchor="middle" class="bx" font-size="5">{E(label)}</text>')


def fire(s=1.0):
    return (f'<g transform="scale({s})"><ellipse cx="0" cy="0" rx="13" ry="3.4" fill="#FFB02E" opacity=".35"/>'
            '<path d="M0 0 C-14 -5 -10 -21 -3 -28 C-3 -19 5 -20 3 -33 C15 -22 15 -6 0 0z" fill="#F25C1F"/>'
            '<path d="M0 -1 C-7 -4 -6 -13 -1 -17 C-1 -12 4 -13 3 -20 C9 -13 8 -4 0 -1z" fill="#FFD84A"/></g>')


def chai(glow="#FFE9A8"):
    return (f'<circle cx="0" cy="-8" r="13" fill="{glow}" opacity=".45"/>'
            '<path d="M-5 -14 L5 -14 L3.6 -1 L-3.6 -1z" fill="#F7F1E3" stroke="#3b2a17" stroke-opacity=".5" stroke-width=".7"/>'
            '<path d="M-4.4 -11 L4.4 -11 L3.7 -2 L-3.7 -2z" fill="#B9703A"/>'
            '<path d="M-2 -17 q-2 -3 0 -6 M2 -17 q2 -3 0 -6" fill="none" stroke="#F4F6FB" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>')


def merge_token():
    return ('<circle cx="0" cy="-9" r="12" fill="#9BE08A" opacity=".4"/><circle cx="0" cy="-9" r="7.4" fill="#2DA44E"/>'
            '<path d="M-2.4 -12.6 V-5.4 M-2.4 -9.6 q0 3 4.8 3" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>'
            '<circle cx="-2.4" cy="-13" r="1.5" fill="#fff"/><circle cx="-2.4" cy="-5" r="1.5" fill="#fff"/><circle cx="2.8" cy="-6.6" r="1.5" fill="#fff"/>')


def desk(screen="#7FD3FF", lamp=False):
    o = ('<ellipse cx="0" cy="1" rx="20" ry="3.6" fill="#000" opacity=".16"/>'
         '<rect x="-16" y="-14" width="2.6" height="14" fill="#8F6A42"/><rect x="13.4" y="-14" width="2.6" height="14" fill="#8F6A42"/>'
         '<rect x="-19" y="-17" width="38" height="3.6" rx="1" fill="#B98A57"/>'
         f'<rect x="-1" y="-22" width="2" height="5" fill="#2B2F3A"/><rect x="-9" y="-34" width="18" height="12.5" rx="1.6" fill="#1E2434"/><rect x="-7.6" y="-32.6" width="15.2" height="9.6" rx=".8" fill="{screen}"/>')
    if lamp:
        o += ('<polygon points="13,-27 3,-17 23,-17" fill="#FFE08A" opacity=".33"/>'
              '<path d="M17 -17 L17 -25 L13 -29" fill="none" stroke="#C9CCD6" stroke-width="1.3"/><circle cx="13" cy="-28.5" r="2.4" fill="#FFE08A"/>')
    return o


def plant():
    return ('<ellipse cx="0" cy="1" rx="8" ry="2.4" fill="#000" opacity=".16"/><rect x="-5.5" y="-10" width="11" height="10" rx="2.2" fill="#C46A3B"/>'
            '<ellipse cx="-5" cy="-19" rx="3.6" ry="10" fill="#3E9A5B" transform="rotate(-24 -5 -19)"/><ellipse cx="5" cy="-19" rx="3.6" ry="10" fill="#3E9A5B" transform="rotate(24 5 -19)"/>'
            '<ellipse cx="0" cy="-22" rx="3.6" ry="12" fill="#56B872"/>')


def rack(seed=1):
    o = '<ellipse cx="0" cy="1" rx="13" ry="3" fill="#000" opacity=".4"/><rect x="-11" y="-58" width="22" height="58" rx="1.4" fill="#0A0F22" stroke="#2A3566" stroke-width="1"/>'
    cols = ["#3DFF8B", "#3DFF8B", "#4D7CFF", "#FF4D5E"]
    for r in range(8):
        y = -54 + r * 6.6
        o += f'<rect x="-9" y="{y:.1f}" width="18" height="4.6" rx=".8" fill="#141B3A"/>'
        for cidx in range(3):
            col = cols[int(rnd(seed * 31 + r * 7 + cidx) * 4)]
            o += f'<circle cx="{-6 + cidx * 3}" cy="{y + 2.3:.1f}" r=".95" fill="{col}"/>'
    return o


def glassroom(seed=1):
    o = '<rect x="-24" y="-52" width="48" height="52" rx="1.5" fill="#BFEAE3" fill-opacity=".5" stroke="#5FB5A8" stroke-width="1.2"/><path d="M0 -52 V0" stroke="#5FB5A8" stroke-width="1"/>'
    for i in range(7):
        col = ASK[int(rnd(seed * 17 + i) * 5)]
        x = -20 + rnd(seed * 3 + i * 5) * 34
        y = -46 + rnd(seed * 9 + i * 11) * 24
        o += f'<rect x="{x:.1f}" y="{y:.1f}" width="6" height="6" fill="{col}" transform="rotate({rnd(i + seed) * 16 - 8:.0f} {x + 3:.1f} {y + 3:.1f})"/>'
    return o


def envelope(rot=0):
    return (f'<g transform="rotate({rot})"><rect x="-8" y="-5.5" width="16" height="11" rx="1.2" fill="#F7F9FF" stroke="#22252E" stroke-width=".8"/>'
            '<path d="M-8 -5 L0 1.4 L8 -5" fill="none" stroke="#22252E" stroke-width=".8"/></g>')


def pizza():
    return ('<ellipse cx="0" cy="1" rx="13" ry="2.6" fill="#000" opacity=".25"/><rect x="-12" y="-5" width="24" height="5" fill="#D9B88A" stroke="#7A5A30" stroke-width=".7"/>'
            '<rect x="-11" y="-9.5" width="22" height="4.6" fill="#E3C79E" stroke="#7A5A30" stroke-width=".7"/><circle cx="0" cy="-7.2" r="1.4" fill="#D8322B"/>')


def beanbag():
    c = dict(top="#6C7DB8", bot="#3A3F55", skin="#D9A57F", hair="#22222A")
    return ('<ellipse cx="0" cy="1" rx="22" ry="4" fill="#000" opacity=".28"/><ellipse cx="0" cy="-9" rx="20" ry="11" fill="#8E5BD0"/><ellipse cx="-3" cy="-13" rx="13" ry="6" fill="#A27BE0"/>'
            f'<rect x="-13" y="-22" width="22" height="9" rx="4.5" fill="{c["top"]}"/><circle cx="12" cy="-20" r="6" fill="{c["skin"]}"/><path d="M6.4 -22 a6 6 0 0 1 11.6 0z" fill="{c["hair"]}"/>'
            '<text x="18" y="-30" class="bx" font-size="7" fill="#F4F6FB">z</text><text x="24" y="-37" class="bx" font-size="9" fill="#F4F6FB">z</text>')


def door(mult="100.00x", ok=True):
    lamp = "#3DFF8B" if ok else "#FF4D5E"
    return ('<rect x="-30" y="-78" width="60" height="78" rx="2" fill="#12060A" stroke="#FFB02E" stroke-width="2"/>'
            '<path d="M0 -70 V0" stroke="#3A1218" stroke-width="1.4"/>'
            '<rect x="-22" y="-74" width="44" height="12" rx="1.5" fill="#FFB02E"/><text x="0" y="-65" text-anchor="middle" class="bx" font-size="9">PROD</text>'
            f'<rect x="-21" y="-56" width="42" height="13" rx="2" fill="#050305" stroke="{lamp}" stroke-width="1"/><text x="0" y="-46.4" text-anchor="middle" class="hud" font-size="8.4" fill="{lamp}">{mult}</text>'
            '<circle cx="0" cy="-22" r="10.5" fill="#5A0F14"/><circle cx="0" cy="-23.5" r="8.6" fill="#E5282E"/><ellipse cx="-2.4" cy="-26.5" rx="3.4" ry="1.8" fill="#FF8A8E" opacity=".8"/>')


def bikeshed():
    return ('<ellipse cx="0" cy="1" rx="40" ry="5" fill="#000" opacity=".18"/>'
            '<rect x="-36" y="-40" width="72" height="40" fill="#3FA7D6" stroke="#22252E" stroke-width="1.1"/><rect x="-36" y="-40" width="36" height="40" fill="#34C3B0"/>'
            '<polygon points="-42,-40 0,-62 42,-40" fill="#E5484D" stroke="#22252E" stroke-width="1.1"/>'
            '<circle cx="-13" cy="-9" r="8" fill="none" stroke="#22252E" stroke-width="1.6"/><circle cx="11" cy="-9" r="8" fill="none" stroke="#22252E" stroke-width="1.6"/>'
            '<path d="M-13 -9 L-4 -22 L8 -22 L11 -9 M-4 -22 L-1 -9 L-13 -9 M8 -22 L6 -27 L11 -27" fill="none" stroke="#22252E" stroke-width="1.5" stroke-linejoin="round"/>')


# ---------------------------------------------------------------- annotation

def bubble(x, y, text, tail="l", fill="#fff", ink="#131A2E"):
    w = len(text) * 4.7 + 13
    h = 15
    o = f'<rect x="{x}" y="{y}" width="{w:.1f}" height="{h}" rx="7.5" fill="{fill}" stroke="{ink}" stroke-width="1"/>'
    if tail in ("l", "r") or isinstance(tail, (int, float)):
        tx = x + tail if isinstance(tail, (int, float)) else (x + 11 if tail == "l" else x + w - 11)
        o += f'<path d="M{tx - 3.5:.1f} {y + h - .5} L{tx:.1f} {y + h + 6} L{tx + 3.5:.1f} {y + h - .5}" fill="{fill}" stroke="{ink}" stroke-width="1" stroke-linejoin="round"/>'
        o += f'<rect x="{tx - 3:.1f}" y="{y + h - 2}" width="6" height="2" fill="{fill}"/>'
    o += f'<text x="{x + w / 2:.1f}" y="{y + 10.6}" text-anchor="middle" class="bt" fill="{ink}">{E(text)}</text>'
    return o


def chip(x, y, text, fill="#131A2E", ink="#fff", size=7.4):
    w = len(text) * size * 0.62 + 10
    return (f'<rect x="{x}" y="{y}" width="{w:.1f}" height="{size + 6.4:.1f}" rx="3" fill="{fill}"/>'
            f'<text x="{x + 5}" y="{y + size + 1.6:.1f}" class="hud" font-size="{size}" fill="{ink}">{E(text)}</text>')


def burst(x, y, r, text="", fill="#FFD84A", ink="#131A2E"):
    pts = []
    for i in range(16):
        rr = r if i % 2 == 0 else r * 0.62
        a = math.pi * 2 * i / 16 - math.pi / 2
        pts.append(f"{x + rr * math.cos(a):.1f},{y + rr * math.sin(a):.1f}")
    o = f'<polygon points="{" ".join(pts)}" fill="{fill}" stroke="{ink}" stroke-width="1"/>'
    if text:
        o += f'<text x="{x}" y="{y + r * 0.26:.1f}" text-anchor="middle" class="bx" font-size="{r * 0.62:.1f}">{E(text)}</text>'
    return o


def arc(x1, y1, x2, y2, lift=26, col="#131A2E"):
    return f'<path d="M{x1} {y1} Q{(x1 + x2) / 2} {min(y1, y2) - lift} {x2} {y2}" fill="none" stroke="{col}" stroke-width="1.3" stroke-dasharray="3 3" stroke-linecap="round"/>'


def callout(x, y, n):
    return f'<circle cx="{x}" cy="{y}" r="7" fill="#131A2E" stroke="#fff" stroke-width="1.4"/><text x="{x}" y="{y + 2.9}" text-anchor="middle" class="hud" font-size="8" fill="#fff">{n}</text>'


def lane_fill(l, k0, k1, fill, op=.5):
    a, b, c, d = P(l - .5, k0), P(l + .5, k0), P(l + .5, k1), P(l - .5, k1)
    return f'<polygon points="{a[0]:.1f},{a[1]:.1f} {b[0]:.1f},{b[1]:.1f} {c[0]:.1f},{c[1]:.1f} {d[0]:.1f},{d[1]:.1f}" fill="{fill}" opacity="{op}"/>'


def chevrons(l, ks, col="#FFD84A"):
    o = ""
    for k in ks:
        a, b, c = P(l - .3, k), P(l, k * .86), P(l + .3, k)
        o += f'<polyline points="{a[0]:.1f},{a[1]:.1f} {b[0]:.1f},{b[1]:.1f} {c[0]:.1f},{c[1]:.1f}" fill="none" stroke="{col}" stroke-width="{3.4 * k:.1f}" stroke-linecap="round" stroke-linejoin="round"/>'
    return o


# ---------------------------------------------------------------- backdrops

def track(floor, lane, line, dash="7 6"):
    hz = _hz[0]
    kk = 1.1
    by = hz + (172 - hz) * kk
    o = f'<rect x="0" y="{hz}" width="{W}" height="{H - hz}" fill="{floor}"/>'
    o += f'<polygon points="{160 - 144 * kk:.1f},{by:.1f} {160 + 144 * kk:.1f},{by:.1f} 162,{hz + 1} 158,{hz + 1}" fill="{lane}"/>'
    for l in (-.5, .5):
        o += f'<line x1="{160 + l * 96 * kk:.1f}" y1="{by:.1f}" x2="{160 + l * 1.4:.1f}" y2="{hz + 1}" stroke="{line}" stroke-width="1.5" stroke-dasharray="{dash}"/>'
    return o


def sides(fn, ks, l=2.45, size=1.0):
    o = ""
    for i, k in enumerate(sorted(ks)):
        o += at(-l, k, fn(i * 2 + 1), size=size) + at(l, k, fn(i * 2 + 2), flip=True, size=size)
    return o


def bg_mon():
    hz = _hz[0]
    wy, wh = hz * .14, hz * .66
    o = f'<rect width="{W}" height="{hz}" fill="url(#g-mon-wall)"/><rect x="8" y="{wy:.1f}" width="304" height="{wh:.1f}" rx="2" fill="url(#g-mon-sky)"/>'
    o += f'<circle cx="248" cy="{wy + wh * .5:.1f}" r="{wh * .36:.1f}" fill="#FFF6C9"/>'
    for i, (x, hh) in enumerate([(20, .5), (36, .72), (70, .4), (96, .62), (118, .36), (148, .56), (172, .8), (196, .44), (282, .5), (298, .3)]):
        o += f'<rect x="{x}" y="{wy + wh * (1 - hh * .62):.1f}" width="13" height="{wh * hh * .62:.1f}" fill="#8FB6DD" opacity=".5"/>'
    for x in range(8, 313, 50):
        o += f'<rect x="{x - 1.6}" y="{wy:.1f}" width="3.2" height="{wh:.1f}" fill="#F6E2C2"/>'
    o += track("#EBD3B2", "#F8ECD9", "#C39A63")
    o += f'<rect y="{hz}" width="{W}" height="22" fill="url(#g-mon-haze)"/>'
    o += sides(lambda i: desk(), (.34, .52, .8), l=2.5) + at(-1.95, .42, plant()) + at(1.95, .64, plant())
    return o


def bg_tue():
    hz = _hz[0]
    o = f'<rect width="{W}" height="{hz}" fill="#E4F3F0"/>'
    for i, x in enumerate((22, 122, 222)):
        bw, bh = 76, hz * .6
        o += f'<rect x="{x}" y="{hz * .16:.1f}" width="{bw}" height="{bh:.1f}" rx="2" fill="#fff" stroke="#9CCFC7" stroke-width="1.2"/>'
        o += f'<path d="M{x + 8} {hz * .3:.1f} q10 -8 20 0 t20 0" fill="none" stroke="#2748D8" stroke-width="1.2"/>'
        for j in range(6):
            col = ASK[int(rnd(i * 13 + j * 3) * 5)]
            o += f'<rect x="{x + 8 + j * 10.5:.1f}" y="{hz * (.42 + rnd(i * 7 + j) * .16):.1f}" width="7" height="7" fill="{col}"/>'
    o += track("#D6EAE6", "#F4FBFA", "#59BDAE")
    o += f'<rect y="{hz}" width="{W}" height="20" fill="url(#g-tue-haze)"/>'
    o += sides(glassroom, (.36, .58, .92), l=2.5)
    return o


def bg_wed():
    hz = _hz[0]
    o = f'<rect width="{W}" height="{hz}" fill="url(#g-wed-wall)"/>'
    for i in range(16):
        x = 4 + i * 20
        o += f'<rect x="{x}" y="{hz * .2:.1f}" width="16" height="{hz * .8:.1f}" fill="#0A0F22" stroke="#222C58" stroke-width=".8"/>'
        for r in range(5):
            col = ["#3DFF8B", "#4D7CFF", "#FF4D5E", "#3DFF8B"][int(rnd(i * 5 + r) * 4)]
            o += f'<circle cx="{x + 4 + rnd(i + r * 3) * 8:.1f}" cy="{hz * (.3 + r * .13):.1f}" r=".9" fill="{col}"/>'
    o += track("#0C1230", "#161F48", "#4D7CFF")
    o += f'<rect y="{hz}" width="{W}" height="26" fill="url(#g-wed-haze)"/>'
    o += sides(rack, (.34, .5, .74, 1.02), l=2.3)
    return o


def bg_thu():
    hz = _hz[0]
    wy, wh = hz * .12, hz * .7
    o = f'<rect width="{W}" height="{hz}" fill="url(#g-thu-wall)"/><rect x="8" y="{wy:.1f}" width="304" height="{wh:.1f}" rx="2" fill="#0B0A22"/>'
    o += f'<circle cx="62" cy="{wy + wh * .3:.1f}" r="{wh * .14:.1f}" fill="#F4F0D8"/>'
    for i in range(70):
        x = 12 + rnd(i * 3.1) * 294
        y = wy + wh * (.45 + rnd(i * 7.7) * .5)
        col = ["#FFD84A", "#FFB36B", "#7FB7FF"][int(rnd(i * 1.3) * 3)]
        o += f'<rect x="{x:.1f}" y="{y:.1f}" width="2.2" height="2.2" fill="{col}" opacity="{.5 + rnd(i) * .5:.2f}"/>'
    for x in range(8, 313, 50):
        o += f'<rect x="{x - 1.6}" y="{wy:.1f}" width="3.2" height="{wh:.1f}" fill="#2B1E5C"/>'
    o += track("#191434", "#28205A", "#FF6FB5")
    o += f'<rect y="{hz}" width="{W}" height="24" fill="url(#g-thu-haze)"/>'
    o += sides(lambda i: desk(screen="#9B8CFF", lamp=True), (.34, .52, .8), l=2.5)
    return o


def bg_fri(show_door=True):
    hz = _hz[0]
    o = f'<rect width="{W}" height="{hz}" fill="url(#g-fri-wall)"/>'
    for x in (40, 120, 200, 280):
        o += f'<circle cx="{x}" cy="{hz * .2:.1f}" r="{hz * .16:.1f}" fill="#FF4D5E" opacity=".25"/><rect x="{x - 5}" y="{hz * .14:.1f}" width="10" height="{hz * .1:.1f}" rx="2" fill="#FF4D5E"/>'
    for i in range(9):
        o += f'<circle cx="{20 + i * 36 + rnd(i) * 14:.1f}" cy="{hz * (.42 + rnd(i * 3) * .3):.1f}" r="{hz * (.16 + rnd(i * 5) * .1):.1f}" fill="#B9A6A6" opacity=".16"/>'
    o += track("#26080E", "#3B0F17", "#FFB02E")
    if show_door:
        o += g(160, hz + 2, hz / 150, door())
    o += f'<rect y="{hz}" width="{W}" height="26" fill="url(#g-fri-haze)"/>'
    o += sides(lambda i: fire(1.2), (.36, .56, .86), l=2.2)
    return o


GRADIENTS = """
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<linearGradient id="g-mon-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3DC"/><stop offset="1" stop-color="#FFD9A8"/></linearGradient>
<linearGradient id="g-mon-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9D8FF"/><stop offset="1" stop-color="#FFE7BF"/></linearGradient>
<linearGradient id="g-mon-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE2B8" stop-opacity=".85"/><stop offset="1" stop-color="#FFE2B8" stop-opacity="0"/></linearGradient>
<linearGradient id="g-tue-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E4F3F0" stop-opacity=".9"/><stop offset="1" stop-color="#E4F3F0" stop-opacity="0"/></linearGradient>
<linearGradient id="g-wed-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070B1C"/><stop offset="1" stop-color="#151E44"/></linearGradient>
<linearGradient id="g-wed-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2C49B8" stop-opacity=".55"/><stop offset="1" stop-color="#2C49B8" stop-opacity="0"/></linearGradient>
<linearGradient id="g-thu-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17113A"/><stop offset="1" stop-color="#2E2166"/></linearGradient>
<linearGradient id="g-thu-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7B3FD0" stop-opacity=".5"/><stop offset="1" stop-color="#7B3FD0" stop-opacity="0"/></linearGradient>
<linearGradient id="g-fri-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A070C"/><stop offset="1" stop-color="#7A1616"/></linearGradient>
<linearGradient id="g-fri-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF5A2E" stop-opacity=".55"/><stop offset="1" stop-color="#FF5A2E" stop-opacity="0"/></linearGradient>
</defs></svg>
"""

# The original Engineer #099 sprites, copied from the 2D game so Legacy Mode is the real thing.
PIX = {
    "player": ["00111100", "01111110", "01011010", "01111110", "00111100", "00111100", "01011010", "01000010"],
    "meeting": ["11110000", "11110000", "11000100", "11000010", "11000010", "11000100", "11110000", "11110000"],
    "bug": ["01000010", "00100100", "11111111", "01011010", "01011010", "11111111", "00100100", "01000010"],
    "pay": ["00111000", "01100110", "01100000", "00111100", "00000110", "01100110", "00111000", "00011000"],
}


def pix(name, x, y, ps=4, fill="#000"):
    o = ""
    for r, row in enumerate(PIX[name]):
        for cidx, ch in enumerate(row):
            if ch == "1":
                o += f'<rect x="{x + cidx * ps}" y="{y + r * ps}" width="{ps}" height="{ps}" fill="{fill}"/>'
    return o
