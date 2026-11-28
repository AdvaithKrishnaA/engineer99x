#!/usr/bin/env python3
"""Builds the Engineer 99x storyboard.

    python3 build.py [fragment_out]

Writes index.html (standalone, open it in a browser) next to this file.
If fragment_out is given, also writes the same page without the document
shell, which is the form used when publishing it as a shared page.
"""
import sys
from pathlib import Path
from html import escape as E

import scenes as S
from sprites import GRADIENTS

HERE = Path(__file__).parent

CSS = """
/* Layout: a storyboard sheet. One column of bands; each band is a strip of 16:9
   frames with a slug line above and the action note below, the way a board artist
   lays out a sequence. Illustrations keep their own scene colours in both themes. */
:root {
  --paper: #EEF1F7;
  --sheet: #FFFFFF;
  --ink: #131A2E;
  --ink-2: #4B5573;
  --rule: #C8CFE0;
  --note: #FFD84A;
  --note-ink: #231C00;
  --marker: #2748D8;
  --good: #1F8A4C;
  --bad: #C8372D;
  --font-display: "Bricolage Grotesque", "Arial Narrow", system-ui, sans-serif;
  --font-body: "Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --paper: #0D1220; --sheet: #161D31; --ink: #EDF0F8; --ink-2: #A3ACC8; --rule: #2B3552;
    --note: #FFD84A; --note-ink: #231C00; --marker: #93A8FF; --good: #5FD08A; --bad: #FF7A70;
    color-scheme: dark;
  }
}
:root[data-theme="dark"] {
  --paper: #0D1220; --sheet: #161D31; --ink: #EDF0F8; --ink-2: #A3ACC8; --rule: #2B3552;
  --note: #FFD84A; --note-ink: #231C00; --marker: #93A8FF; --good: #5FD08A; --bad: #FF7A70;
  color-scheme: dark;
}
* { box-sizing: border-box; }
body { background: var(--paper); color: var(--ink); font-family: var(--font-body); font-size: 16px; line-height: 1.55; }
.wrap { max-width: 1100px; margin-inline: auto; padding-block: 40px 72px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: flex; flex-direction: column; gap: 64px; }
h1, h2, h3, p, figure, dl, dd, ol, ul { margin: 0; }
h1, h2, h3 { font-family: var(--font-display); text-wrap: balance; line-height: 1.05; }
h2 { font-size: clamp(1.7rem, 3.6vw, 2.4rem); font-weight: 700; letter-spacing: -0.02em; }
h3 { font-size: 1.15rem; font-weight: 700; letter-spacing: -0.01em; }
a { color: var(--marker); }
.eyebrow, .slug, .meta dt, .tag, th { font-family: var(--font-mono); font-size: 0.72rem; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-2); }
.lead { max-width: 64ch; color: var(--ink-2); font-size: 1.05rem; }
section { display: flex; flex-direction: column; gap: 24px; }
.sec-head { display: flex; flex-direction: column; gap: 10px; }

/* title block */
.title { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: 36px; align-items: center; }
.title-text { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
h1 { font-size: clamp(3rem, 8.4vw, 5.6rem); font-weight: 800; letter-spacing: -0.045em; line-height: 0.92; }
h1 mark { background: var(--note); color: var(--note-ink); padding: 0 0.12em; display: inline-block; transform: rotate(-2.5deg); border-radius: 4px; }
.logline { font-size: 1.2rem; max-width: 40ch; }
.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px 20px; border-top: 2px solid var(--ink); padding-top: 14px; }
.facts div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.facts dt { font-family: var(--font-mono); font-size: 0.68rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-2); }
.facts dd { font-weight: 600; font-size: 0.95rem; }

/* frames */
.frame { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.frame svg { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; border: 2px solid var(--ink); border-radius: 6px; background: #D8DCE6; }
.slug { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.slug .num { background: var(--ink); color: var(--paper); padding: 1px 6px; border-radius: 3px; font-weight: 700; }
.slug .shot { margin-left: auto; color: var(--marker); }
.note { font-size: 0.95rem; }
.note q { font-style: italic; quotes: "\\201C" "\\201D"; }
.strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 24px; }
.strip { align-items: start; }
.strip.four { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px 24px; }
svg .bt { font-family: var(--font-body); font-weight: 600; font-size: 8.6px; }
svg .bx { font-family: var(--font-display); font-weight: 800; fill: #131A2E; }
svg .hud { font-family: var(--font-mono); font-weight: 700; }

/* how a run plays */
.run { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 28px; align-items: start; }
.legend { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 12px; counter-reset: c; }
.legend li { display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: 10px; font-size: 0.95rem; counter-increment: c; }
.legend li::before { content: counter(c); font-family: var(--font-mono); font-weight: 700; font-size: 0.8rem; width: 24px; height: 24px; border-radius: 50%; background: var(--ink); color: var(--paper); display: grid; place-items: center; }
.legend b { font-weight: 700; }
.rules { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px 32px; }
.rules > div { display: flex; flex-direction: column; gap: 6px; border-top: 2px solid var(--ink); padding-top: 12px; }
.rules p { font-size: 0.97rem; }

/* cast */
.cast { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 24px 20px; }
.card { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.card svg { display: block; width: 100%; height: auto; border-radius: 6px; }
.card .tag { display: flex; gap: 8px; flex-wrap: wrap; }
.card .tag b { color: var(--note-ink); background: var(--note); padding: 0 5px; border-radius: 3px; font-weight: 700; }
.card p { font-size: 0.92rem; }
.card q { font-style: italic; color: var(--ink-2); quotes: "\\201C" "\\201D"; }
.cast.small { grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); }
.sub { display: flex; flex-direction: column; gap: 14px; }

/* the week */
.day { display: flex; flex-direction: column; gap: 20px; border-top: 2px solid var(--ink); padding-top: 20px; }
.day-head { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 16px 32px; align-items: start; }
.day-name { display: flex; flex-direction: column; gap: 8px; }
.day-name .abbr { font-family: var(--font-display); font-weight: 800; font-size: clamp(2.6rem, 6vw, 3.8rem); letter-spacing: -0.04em; line-height: 0.9; }
.day-name .light { height: 10px; border-radius: 5px; border: 1.5px solid var(--ink); }
.day-name q { font-style: italic; font-size: 1.05rem; quotes: "\\201C" "\\201D"; }
.meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px 24px; }
.meta div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.meta dd { font-size: 0.93rem; }

/* endings */
.endings { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; }
.rn { background: var(--sheet); border: 2px solid var(--ink); border-radius: 6px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; font-family: var(--font-mono); font-size: 0.82rem; line-height: 1.5; min-width: 0; }
.rn h3 { font-family: var(--font-display); font-size: 1.3rem; }
.rn .ver { color: var(--ink-2); }
.rn ul { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.rn li { padding-left: 1.4em; text-indent: -1.4em; overflow-wrap: anywhere; }
.rn .plus::before { content: "+ "; color: var(--good); font-weight: 700; }
.rn .minus::before { content: "- "; color: var(--bad); font-weight: 700; }
.rn .how { font-family: var(--font-body); font-size: 0.9rem; color: var(--ink-2); border-top: 1px solid var(--rule); padding-top: 10px; }

/* controls */
.scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; min-width: 480px; font-size: 0.95rem; }
th, td { text-align: left; padding: 9px 14px 9px 0; border-bottom: 1px solid var(--rule); vertical-align: top; }
thead th { border-bottom: 2px solid var(--ink); }
kbd { font-family: var(--font-mono); font-size: 0.8rem; background: var(--sheet); border: 1.5px solid var(--ink); border-bottom-width: 3px; border-radius: 4px; padding: 0 6px; white-space: nowrap; }

/* look */
.moods { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 20px; }
.mood { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.mood .sw { height: 64px; border-radius: 6px; border: 2px solid var(--ink); }
.mood p { font-size: 0.9rem; color: var(--ink-2); }
.plain { padding-left: 1.2em; display: flex; flex-direction: column; gap: 8px; max-width: 72ch; }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 32px 48px; }
.two > div { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.decisions { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px 28px; }
.decisions li { background: var(--note); color: var(--note-ink); padding: 14px 16px; border-radius: 4px; font-size: 0.95rem; display: flex; flex-direction: column; gap: 4px; }
.decisions b { font-family: var(--font-display); font-size: 1.05rem; }
footer { border-top: 2px solid var(--ink); padding-top: 14px; color: var(--ink-2); font-size: 0.85rem; }

@media (max-width: 760px) {
  .title, .run, .day-head, .strip.four { grid-template-columns: minmax(0, 1fr); }
  .wrap { gap: 48px; padding-block: 24px 56px; }
}
"""

FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&family=JetBrains+Mono:wght@400..700&display=swap">'


def frame(num, slug, shot, inner, note, alt):
    n = f'<span class="num">{num}</span>' if num else ""
    return (f'<figure class="frame"><figcaption class="slug">{n}<span>{slug}</span><span class="shot">{shot}</span></figcaption>'
            f'<svg viewBox="0 0 320 180" role="img" aria-label="{E(alt)}">{inner}</svg><p class="note">{note}</p></figure>')


def card(key, name, tags, body, quote="", vb="0 0 120 104"):
    t = "".join(f"<b>{x[1:]}</b>" if x.startswith("!") else f"<span>{x}</span>" for x in tags)
    q = f"<p><q>{quote}</q></p>" if quote else ""
    return (f'<div class="card"><svg viewBox="{vb}" role="img" aria-label="{E(name)}">{S.CAST[key]()}</svg>'
            f'<h3>{name}</h3><div class="tag">{t}</div><p>{body}</p>{q}</div>')


def day(abbr, title, quote, light, meta, frames):
    m = "".join(f"<div><dt>{k}</dt><dd>{v}</dd></div>" for k, v in meta)
    return (f'<div class="day"><div class="day-head"><div class="day-name"><span class="abbr">{abbr}</span>'
            f'<div class="light" style="background:{light}"></div><h3>{title}</h3><q>{quote}</q></div>'
            f'<dl class="meta">{m}</dl></div><div class="strip">{"".join(frames)}</div></div>')


def body():
    o = GRADIENTS + '<div class="wrap">'

    # ---------------------------------------------------------------- title
    o += '<header class="title"><div class="title-text">'
    o += '<p class="eyebrow">Storyboard v0.1 · for review</p>'
    o += '<h1>Engineer <mark>99x</mark></h1>'
    o += ('<p class="logline">A 99x engineer can do almost anything alone. Shipping is the exception. '
          'Carry one feature from Monday kickoff to the Friday deploy, and pick up the last 1x from your team on the way.</p>')
    o += '<dl class="facts">'
    for k, v in [("Genre", "3-lane runner"), ("Length", "5-day story, about 7 minutes, then endless sprints"),
                 ("You play", "The Engineer and the PM, swapped at will"), ("Runs on", "Any browser, desktop or phone"),
                 ("Hosting", "Static files only. Zero Worker requests.")]:
        o += f"<div><dt>{k}</dt><dd>{v}</dd></div>"
    o += "</dl></div>"
    o += frame("", "Key art · Monday, open-plan office", "FRONT", S.hero(),
               "The whole pitch in one frame. The Engineer carries the feature, a VP tries to add to it, and the PM says no.",
               "The Engineer runs toward the camera carrying a tall stack of boxes. Beside them the PM blocks a box thrown by a VP on a Segway. Three teammates follow behind.")
    o += "</header>"

    # ---------------------------------------------------------------- run
    o += '<section id="run"><div class="sec-head"><p class="eyebrow">How a run plays</p><h2>The joke is the mechanic</h2>'
    o += ('<p class="lead">Scope creep is a physical stack that gets harder to carry. The 100x engineer is a team, so the number only gets there with everyone still running. '
          'This frame is the playing view, with the on-screen controls in place.</p></div>')
    o += '<div class="run">'
    o += frame("", "Playing view · Monday 11:20", "CHASE CAM", S.gameplay(),
               "The camera sits behind and above the squad. Everything the player needs is in this frame.",
               "Playing view from behind the Engineer and PM, with a standup ahead in their lane, a lit roadmap lane in the middle, a bug on the right, and the on-screen buttons.")
    o += '<ol class="legend">'
    for b, t in [("The stack.", "Three MVP boxes plus every ask that got through. Taller means more sway, and a stack that tips drops features."),
                 ("Team multiplier.", "99x on your own, plus 0.25x for each teammate still running with you."),
                 ("A standup in your lane.", "It burns out the Engineer. With the PM in front it pops."),
                 ("The roadmap.", "The PM lights the clearest lane a few metres ahead."),
                 ("A bug.", "Free points with the Engineer in front. A hit with the PM in front."),
                 ("Swap.", "Changes who leads. The Engineer always keeps the stack."),
                 ("No.", "The PM blocks one incoming ask. Three charges. Hold it to descope the top box.")]:
        o += f"<li><span><b>{b}</b> {t}</span></li>"
    o += "</ol></div>"
    o += '<div class="rules">'
    for h, t in [("One decision, over and over", "Read what is coming and put the right person in front. Engineer for bugs, PM for meetings. Everything else is lanes, jump and slide."),
                 ("Two ways to lose", "Burnout reaches 100 and the run ends. Or you reach the deploy door under 100x and the release slips to Monday."),
                 ("One way to win", "Arrive on Friday with the stack upright, the whole team beside you and burnout under control.")]:
        o += f"<div><h3>{h}</h3><p>{t}</p></div>"
    o += "</div></section>"

    # ---------------------------------------------------------------- crew
    o += '<section id="crew"><div class="sec-head"><p class="eyebrow">Cast</p><h2>The crew</h2>'
    o += '<p class="lead">One teammate joins each day. Each is worth 0.25x, and four of them turn 99x into 100x. Engineer and PM are playable. The other three help on their own.</p></div>'
    o += '<div class="cast">'
    o += card("eng", "Engineer 99x", ["Playable", "!99.00x"], "Carries the stack all week. In front, squashes bugs on contact. Badge number 099, from the original game.", "It's basically done.")
    o += card("pm", "The PM", ["Playable", "Joins Mon", "!+0.25x"], "In front, cancels meetings on contact. From anywhere: says no to asks, descopes the stack, lights the roadmap.", "Not this sprint.")
    o += card("des", "The Designer", ["Joins Tue", "!+0.25x"], "Brings the design system. Boxes snap square, so the stack sways far less.", "Can it breathe a little?")
    o += card("qa", "QA", ["Joins Wed", "!+0.25x"], "Flags bugs early with a ring of light, including the ones you cannot see in legacy code.", "Works on my machine is not a test plan.")
    o += card("ops", "DevOps", ["Joins Thu", "!+0.25x"], "Puts out any fire in the lane you are in, and carries the pager so you do not have to.", "It's always DNS.")
    o += "</div>"
    o += '<div class="sub"><h3>Stakeholders. They mean well.</h3><div class="cast small">'
    o += card("vp", "The VP", ["From Mon"], "Glides in on a Segway and lobs a box at the stack.", "One small ask.")
    o += card("sales", "Sales", ["From Thu"], "Arrives at a sprint with the biggest box in the game.", "I already sold it.")
    o += card("mkt", "Marketing", ["From Thu"], "Shouts from the side. Every shout speeds the next ask up.", "We announced it!")
    o += card("founder", "The Founder", ["Fri only"], "Appears once, right before the door, with the final ask.", "What if it also did AI?")
    o += "</div></div>"
    o += '<div class="sub"><h3>Hazards</h3><div class="cast small">'
    o += card("meeting", "Meetings", ["Burnout +20"], "Standup circles block a lane. Calendar invites fly at head height.")
    o += card("bug", "Bugs", ["Burnout +25"], "Crawl along a lane. From Wednesday, some are invisible until QA flags them.")
    o += card("storm", "Reply-all storm", ["Hides the track"], "A cloud of envelopes that covers the view for a few seconds.")
    o += card("debt", "Tech debt", ["Blocks a lane"], "Crates left in the corridor. Nobody can clear them. Go around.")
    o += card("fire", "Prod fire", ["Fri only"], "Instant burnout unless DevOps is still with you.")
    o += "</div></div></section>"

    # ---------------------------------------------------------------- PM
    o += '<section id="pm"><div class="sec-head"><p class="eyebrow">The PM</p><h2>Four ways the PM helps</h2>'
    o += '<p class="lead">The PM never adds to the stack. Asks come from stakeholders, and the PM is the reason most of them never land.</p></div>'
    o += '<div class="strip four">'
    o += frame("A", "Say no", "FRONT", S.pm_no(), "Tap No as an ask flies in and the PM steps across to block it. Three charges of political capital. Green merge tokens refill them. <q>Not this sprint.</q>",
               "The PM holds out a hand and a box thrown by the VP bounces off.")
    o += frame("B", "Move it to async", "FRONT", S.pm_async(), "With the PM in front, a meeting pops on contact and the invites scatter. No button needed. <q>Moved to async.</q>",
               "The PM runs through a standup, which bursts into flying calendar invites.")
    o += frame("C", "Descope", "FRONT", S.pm_descope(), "Hold No and the PM lifts the top box off a stack that is about to tip. You ship one feature fewer and keep running. <q>That one is v2.</q>",
               "The PM lifts the top box off the Engineer's badly leaning stack.")
    o += frame("D", "Light the roadmap", "CHASE CAM", S.pm_roadmap(), "The PM paints the clearest lane on the floor a few metres ahead. Brighter when the PM leads. Following it is optional. <q>Go right.</q>",
               "From behind, the PM points right and the right-hand lane glows with arrows, away from a crate and a bug.")
    o += "</div></section>"

    # ---------------------------------------------------------------- week
    o += '<section id="week"><div class="sec-head"><p class="eyebrow">Story</p><h2>The week</h2>'
    o += '<p class="lead">Five days, about 80 seconds each. Every day brings a new place, a new teammate and one new idea. Frames are numbered day, then shot.</p></div>'

    o += day("MON", "Kickoff", "It's just a small feature.", "linear-gradient(90deg,#A9D8FF,#FFE7BF,#FFD9A8)",
             [("Joins", "The PM. Team is 99.25x."), ("You learn", "Lanes, jump, slide, swap, and No."), ("Hazards", "Rolling chairs, calendar invites, the standup circle."), ("Light", "Warm morning sun through tall windows. Long shadows.")],
             [frame("1.1", "Mon 09:00 · Kickoff room", "FRONT", S.mon1(), "The PM hands over the MVP: three boxes. The multiplier ticks up for the first time. <q>It's just a small feature.</q>", "The PM gestures at three boxes the Engineer is holding."),
              frame("1.2", "Mon 10:30 · Open plan", "CHASE CAM", S.mon2(), "The tutorial, taught by the office. Slide under the invites, jump the chair, dodge the standup. The stack sways with every move.", "From behind: invites flying across the left lane, a chair in the middle lane and a standup in the right lane, each with a control hint."),
              frame("1.3", "Mon 16:00 · The first ask", "CHASE CAM", S.mon3(), "A VP glides in on a Segway. Time slows, the No button pulses, and the player uses it for the first time. <q>One small ask!</q>", "A VP on a Segway throws a box toward the stack while the No button pulses in the corner.")])

    o += day("TUE", "Design review", "Can we make it pop?", "linear-gradient(90deg,#FFFFFF,#BFEAE3,#59BDAE)",
             [("Joins", "The Designer. Team is 99.50x."), ("New idea", "The stack now sways for real. Sticky-note blizzards hide the track."), ("Hazards", "The bikeshed, whiteboards on wheels, one very long meeting."), ("Light", "Flat bright noon. Glass walls, whiteboards, colour everywhere.")],
             [frame("2.1", "Tue 10:00 · Design review", "FRONT", S.tue1(), "The Designer joins and rounds every corner. Boxes now snap into a tidy stack that sways less. <q>Can it breathe a little?</q>", "The Designer joins the Engineer and PM. The boxes in the stack now have rounded corners."),
              frame("2.2", "Tue 13:00 · The bikeshed", "CHASE CAM", S.tue2(), "A real bike shed fills two lanes while a crowd argues about its colour. The roadmap points left. <q>Blue.</q> <q>Teal.</q>", "A two-tone bike shed blocks the middle and right lanes with two people arguing in front of it. The squad heads for the lit left lane."),
              frame("2.3", "Tue 15:30 · The boardroom", "FRONT", S.tue3(), "Set piece: the meeting that could have been an email. The only way through is down the length of the table, in a blizzard of sticky notes. <q>Can you see my screen?</q>", "The PM, Engineer and Designer run along the top of a long meeting table past seated colleagues while sticky notes fill the air.")])

    o += day("WED", "Build", "It works on my machine.", "linear-gradient(90deg,#070B1C,#2C49B8,#3DFF8B)",
             [("Joins", "QA. Team is 99.75x."), ("New idea", "Invisible bugs. Only QA can see them coming."), ("Hazards", "Bugs, cable trip-wires, tech-debt crates, a merge conflict."), ("Light", "Cold server-room blue. Hundreds of blinking LEDs.")],
             [frame("3.1", "Wed 09:30 · Server room", "FRONT", S.wed1(), "QA joins with a headlamp. Bugs crawling out of the racks now show a warning ring long before they arrive. <q>Works on my machine is not a test plan.</q>", "QA joins in a dark server room. Three bugs in the background each have a dashed warning ring."),
              frame("3.2", "Wed 11:00 · Legacy mode", "SIDE, 2D", S.wed2(), "Set piece. For ten seconds the world drops into the original Engineer #099: side view, one button, black and white. Nobody has touched this code since v1.", "A black and white pixel-art side view copied from the original 2D game, with the pixel engineer carrying three boxes toward a bug and a meeting."),
              frame("3.3", "Wed 17:00 · Merge conflict", "CHASE CAM", S.wed3(), "Two corridors become one, and another engineer arrives with their own stack. Pick yours or theirs. The middle lane is a wall. <q>Mine was first.</q>", "The floor is marked yours on the left and theirs on the right. A second engineer with a stack runs in the right lane.")])

    o += day("THU", "Crunch", "We're so close.", "linear-gradient(90deg,#17113A,#7B3FD0,#FF6FB5)",
             [("Joins", "DevOps. Team is 100.00x, for now."), ("New idea", "Burnout rises on its own. Chai brings it down. Teammates can be pulled into meetings."), ("Hazards", "Sales, Marketing, pizza boxes, sleeping colleagues, the reply-all storm."), ("Light", "Night. Desk lamps, city lights, neon lane markings.")],
             [frame("4.1", "Thu 19:00 · Crunch", "FRONT", S.thu1(), "DevOps joins and the team hits 100x for the first time. The office has gone quiet and burnout starts climbing by itself. <q>It's always DNS.</q>", "The full team of five runs through the office at night past pizza boxes and a colleague asleep on a beanbag."),
              frame("4.2", "Thu 21:30 · Already sold", "FRONT", S.thu2(), "Sales and Marketing arrive together. The stack is eight boxes tall and leaning. The player has to choose between a No and a descope. <q>I already sold it.</q>", "Sales runs in holding a huge box marked sold while Marketing shouts through a megaphone. The Engineer's stack leans badly and the PM holds up a hand."),
              frame("4.3", "Thu 23:00 · Reply all", "CHASE CAM", S.thu3(), "An envelope storm covers the track, and QA gets pulled into a meeting room. The multiplier drops until the PM leads the squad past that door.", "Envelopes fill the air. On the right QA is being pulled through a door marked meeting, and the multiplier reads 99.75x.")])

    o += day("FRI", "Ship", "Never deploy on a Friday.", "linear-gradient(90deg,#2A070C,#E5282E,#FFB02E)",
             [("Joins", "Nobody. Keep the ones you have."), ("New idea", "Fires. Only DevOps can clear them, and only in your lane."), ("Hazards", "Prod on fire, falling ceiling tiles, sprinklers, the Founder."), ("Light", "Emergency red, smoke, and the glow of the deploy door.")],
             [frame("5.1", "Fri 09:00 · To prod", "CHASE CAM", S.fri1(), "Production is at the end of the corridor and the corridor is on fire. DevOps hoses whatever lane the squad is in. Ceiling tiles fall on the rest.", "The team runs down a burning corridor toward a distant door. DevOps sprays foam on a fire in their lane as a ceiling tile falls."),
              frame("5.2", "Fri 15:00 · The Founder", "FRONT", S.fri2(), "The last ask is the largest box in the game. If the player saved a No, this is where it goes. <q>What if it also did AI?</q>", "The Founder holds up a glowing box marked plus AI. The PM blocks it with a raised hand."),
              frame("5.3", "Fri 16:59 · The deploy door", "CHASE CAM", S.fri3(), "The door reads the multiplier. At 100x it turns green and the whole team hits the button together. One minute to spare.", "The five teammates cheer in front of a large door marked prod, with a display showing 100.00x and a big red button.")])
    o += "</section>"

    # ---------------------------------------------------------------- endings
    o += '<section id="endings"><div class="sec-head"><p class="eyebrow">Endings</p><h2>Every run ends in release notes</h2>'
    o += '<p class="lead">The end screen is written from what the player did, in the format every engineer and PM already knows. It is the part people will screenshot.</p></div>'
    o += '<div class="endings">'
    o += ('<div class="rn"><h3>Shipped</h3><span class="ver">v1.0.0 · Fri 16:59 · team 100.00x</span><ul>'
          '<li class="plus">Shipped 3 of 3 planned features</li><li class="plus">Also shipped 2 that nobody planned</li><li class="plus">Squashed 31 bugs</li>'
          '<li class="minus">Declined 9 asks. Stakeholders are aligned.</li><li class="minus">Moved 14 meetings to async</li><li>Known issues: yes</li></ul>'
          '<p class="how">Reach the door at 100x with burnout under 100.</p></div>')
    o += ('<div class="rn"><h3>Slipped to Monday</h3><span class="ver">v0.9.9 · Fri 17:00 · team 99.75x</span><ul>'
          '<li class="plus">Shipped 0 of 3 planned features</li><li class="minus">The door wanted 100x. You brought 99.75x.</li><li class="minus">QA is still in that meeting</li>'
          '<li>Marketing announced 22 features</li><li>Next steps: circle back</li></ul>'
          '<p class="how">Reach the door with a teammate missing.</p></div>')
    o += ('<div class="rn"><h3>Out of office</h3><span class="ver">Auto-reply · Thu 23:40</span><ul>'
          '<li>Engineer 99x is away until further notice.</li><li>The stack is where they left it.</li><li class="minus">Sat through 11 meetings</li>'
          '<li class="minus">Carried 9 boxes at once</li><li>For anything urgent, please do not.</li></ul>'
          '<p class="how">Burnout reaches 100 on any day.</p></div>')
    o += "</div>"
    o += ('<p class="lead">Shipping once unlocks <b>Next Sprint</b>, the endless mode. The week loops as Sprint 2, 3, 4 and so on, faster each time and with asks arriving sooner. '
          'The best sprint reached is saved in the browser and nowhere else.</p></section>')

    # ---------------------------------------------------------------- controls
    o += '<section id="controls"><div class="sec-head"><p class="eyebrow">Controls</p><h2>Two thumbs or one keyboard</h2></div>'
    o += '<div class="scroll"><table><thead><tr><th>Action</th><th>Keyboard</th><th>Phone</th></tr></thead><tbody>'
    for a, k, p in [("Change lane", "<kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd>", "Swipe left or right"),
                    ("Jump", "<kbd>↑</kbd>, <kbd>W</kbd> or <kbd>Space</kbd>", "Swipe up"),
                    ("Slide", "<kbd>↓</kbd> or <kbd>S</kbd>", "Swipe down"),
                    ("Swap who leads", "<kbd>Shift</kbd> or <kbd>E</kbd>", "Swap button, bottom left"),
                    ("Say no", "<kbd>Enter</kbd> or <kbd>F</kbd>", "No button, bottom right"),
                    ("Descope the top box", "Hold <kbd>Enter</kbd> or <kbd>F</kbd>", "Hold the No button"),
                    ("Pause", "<kbd>P</kbd> or <kbd>Esc</kbd>", "Pause icon, top right")]:
        o += f"<tr><td>{a}</td><td>{k}</td><td>{p}</td></tr>"
    o += "</tbody></table></div></section>"

    # ---------------------------------------------------------------- look
    o += '<section id="look"><div class="sec-head"><p class="eyebrow">Look and feel</p><h2>A miniature office, lit like a real one</h2>'
    o += ('<p class="lead">Characters are stylised and slightly toy-like. The realism comes from light: soft shadows, a glossy floor, glowing screens, '
          'and a gentle blur at the edges of the screen so the office reads like a tabletop model. Each day has its own mood.</p></div>')
    o += '<div class="moods">'
    for n, grad, d in [("Mon · Sunrise", "linear-gradient(135deg,#A9D8FF,#FFE7BF 55%,#F8ECD9)", "Warm low sun, long shadows across pale wood."),
                       ("Tue · Noon", "linear-gradient(135deg,#FFFFFF,#BFEAE3 60%,#59BDAE)", "Flat bright light, glass reflections, sticky-note colour."),
                       ("Wed · Server blue", "linear-gradient(135deg,#070B1C,#161F48 55%,#4D7CFF)", "Near dark. LEDs and QA's headlamp do the lighting."),
                       ("Thu · Neon night", "linear-gradient(135deg,#17113A,#28205A 55%,#FF6FB5)", "Desk-lamp pools, city lights, neon lane lines."),
                       ("Fri · Alarm", "linear-gradient(135deg,#2A070C,#7A1616 55%,#FFB02E)", "Emergency red, smoke, fire as the main light source.")]:
        o += f'<div class="mood"><div class="sw" style="background:{grad}"></div><h3>{n}</h3><p>{d}</p></div>'
    o += "</div>"
    o += '<div class="two"><div><h3>On screen</h3><ul class="plain">'
    for t in ["Rigged, animated characters with run, jump, slide, carry and cheer cycles. Free CC0 character packs where the licence allows, checked before anything is added.",
              "The stack is real physics. It leans into lane changes, lags behind jumps and topples box by box.",
              "The camera follows from behind, swings to the side for Legacy Mode and pulls wide for the table run and the deploy door.",
              "Sound is off until the first tap. One short music loop per day and a good thud for every box."]:
        o += f"<li>{t}</li>"
    o += '</ul></div><div><h3>Build guardrails</h3><ul class="plain">'
    for t in ["<b>Static files only.</b> three.js, Vite and TypeScript, built to plain HTML, JS and assets. Deployed as Cloudflare static assets with no Worker script, so a play costs zero Worker requests.",
              "<b>No backend.</b> Progress, settings and best sprint live in the browser. No accounts, no leaderboard server, no tracking calls.",
              "<b>Small first load.</b> Under 5 MB to reach Monday. Each later day loads while the one before it is being played.",
              "<b>Phones first.</b> 60 frames a second on a mid-range phone. Shadows and glow step down before the frame rate does."]:
        o += f"<li>{t}</li>"
    o += "</ul></div></div></section>"

    # ---------------------------------------------------------------- decisions
    o += '<section id="decisions"><div class="sec-head"><p class="eyebrow">For review</p><h2>Five calls I made that you can overturn</h2>'
    o += '<p class="lead">Everything else follows what we agreed. These are the choices the storyboard needed that we had not discussed.</p></div>'
    o += '<ul class="decisions">'
    for b, t in [("The door needs exactly 100x", "Losing a teammate to a meeting costs the good ending unless you get them back. It makes the team matter, and it is strict."),
                 ("Only two playable leads", "Engineer and PM swap. Designer, QA and DevOps help automatically. Five playable roles would be too much for one thumb."),
                 ("Legacy Mode on Wednesday", "Ten seconds of the original pixel game inside the new one. A callback for anyone who played the first version."),
                 ("Chai, not coffee", "The burnout pickup is a cup of chai. Easy to change if you want it more generic."),
                 ("Seven minutes for the week", "About 80 seconds a day. Short enough to finish in one sitting, long enough for the stack to get silly.")]:
        o += f"<li><b>{b}</b><span>{t}</span></li>"
    o += "</ul>"
    o += '<div class="sub"><h3>After sign-off, the build order</h3><ol class="plain">'
    for t in ["Grey-box runner: lanes, jump, slide, the swaying stack, swap and No. No art. Prove it is fun.",
              "Monday in full, with real characters, lighting and sound, as the quality bar for the rest.",
              "Tuesday to Friday, one day at a time, each with its teammate and set piece.",
              "Release notes, the three endings and Next Sprint.",
              "Phone performance pass, then deploy as static files."]:
        o += f"<li>{t}</li>"
    o += "</ol></div></section>"

    o += '<footer>Engineer 99x storyboard. Frames are drawn to explain the idea, not to set the final art. Built from <code>storyboard/build.py</code>.</footer>'
    o += "</div>"
    return o


def main():
    head = f'<title>Engineer 99x Storyboard</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n{FONTS}\n<style>{CSS}</style>\n'
    page = head + body()
    (HERE / "index.html").write_text(
        '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<style>body{margin:0}</style>\n' + head + "</head>\n<body>\n" + body() + "\n</body>\n</html>\n")
    print("wrote", HERE / "index.html", f"{(HERE / 'index.html').stat().st_size / 1024:.0f} KB")
    if len(sys.argv) > 1:
        Path(sys.argv[1]).write_text(page)
        print("wrote", sys.argv[1])


if __name__ == "__main__":
    main()
