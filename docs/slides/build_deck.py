"""Builds RehabXR-pitch.pptx. Needs python-pptx; run from anywhere: python docs/slides/build_deck.py

Edit the words here, not in PowerPoint, if the deck will be built again. Every figure has its source
in SOURCES; no accuracy figure goes in until it has been measured.
"""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

HERE = Path(__file__).resolve().parent
INK, BRAND, TINT, MUTED, PAGE, WHITE, RED = (
    RGBColor.from_string(value) for value in ("12262B", "0F766E", "E6F4F2", "4A5F66", "F4F7F7", "FFFFFF", "B91C1C")
)
SOURCES = [
    'World Health Organization, fact sheet "Rehabilitation", 22 April 2024: '
    "https://www.who.int/news-room/fact-sheets/detail/rehabilitation",
    'World Health Organization, "Global estimates of the need for rehabilitation" (Global Burden of Disease 2019, '
    "published in The Lancet): https://www.who.int/teams/noncommunicable-diseases/disability-and-rehabilitation/"
    "global-estimates-of-the-need-for-rehabilitation",
]

deck = Presentation()
deck.slide_width, deck.slide_height = Inches(13.333), Inches(7.5)


def slide(title, notes, background=PAGE, colour=INK):
    page = deck.slides.add_slide(deck.slide_layouts[5])  # "Title Only", so every title is a real title
    page.background.fill.solid()
    page.background.fill.fore_color.rgb = background
    heading = page.shapes.title
    heading.left, heading.top, heading.width, heading.height = Inches(0.7), Inches(0.4), Inches(11.9), Inches(1.0)
    heading.text_frame.word_wrap = True
    heading.text_frame.margin_left = heading.text_frame.margin_right = 0
    heading.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    heading.text = title
    style(heading.text_frame.paragraphs[0], 36, colour, bold=True)
    heading.text_frame.paragraphs[0].alignment = PP_ALIGN.LEFT
    page.notes_slide.notes_text_frame.text = notes
    return page


def style(paragraph, size, colour, bold=False):
    paragraph.font.size = Pt(size)
    paragraph.font.color.rgb = colour
    paragraph.font.bold = bold
    paragraph.font.name = "Calibri"


def text(page, x, y, w, h, lines, size=20, colour=INK, bold=False, gap=10, align=PP_ALIGN.LEFT):
    frame = page.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)).text_frame
    frame.word_wrap = True
    frame.margin_left = frame.margin_right = 0
    for index, line in enumerate(lines):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.text = line
        paragraph.alignment = align
        paragraph.space_after = Pt(gap)
        style(paragraph, size, colour, bold)


def picture(page, name, x, y, w, h, described):
    """Fits the picture inside the box, keeping its shape."""
    image = page.shapes.add_picture(str(HERE / "img" / f"{name}.png"), Inches(x), Inches(y))
    scale = min(Inches(w) / image.width, Inches(h) / image.height)
    image.width, image.height = int(image.width * scale), int(image.height * scale)
    image._element.nvPicPr.cNvPr.set("descr", described)
    return image


def panel(page, x, y, w, h, fill):
    shape = page.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.adjustments[0] = 0.06
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    shape.line.fill.background()
    shape.shadow.inherit = False


# 1. Name
page = slide("RehabXR", "0:00 to 0:20\nWe are building physiotherapy at home that the therapist can see. "
             "It needs a laptop and a webcam, no headset.", background=INK, colour=WHITE)
page.shapes.title.top, page.shapes.title.height = Inches(2.2), Inches(1.3)
style(page.shapes.title.text_frame.paragraphs[0], 72, WHITE, bold=True)
text(page, 0.7, 3.7, 11.9, 0.8, ["Physiotherapy at home that the therapist can see"], size=30, colour=WHITE)
text(page, 0.7, 5.9, 11.9, 0.9, ["Realms 2.0 XR Hackathon, problem MED-01", "Prototype. Not a medical device."], size=18, colour=TINT, gap=4)

# 2. The problem
page = slide("Far more people need rehabilitation than get it",
             "0:20 to 0:50\nThese three figures are from the World Health Organization. Then the point: between two "
             "physio visits nobody knows whether the exercise was done, or done right.\n\nSources:\n" + "\n".join(SOURCES))
for x, figure, meaning in [
    (0.7, "2.4 billion", "people live with a health condition that may benefit from rehabilitation"),
    (4.8, "Over half", "of those who need it don't receive it, in some low- and middle-income countries"),
    (8.9, "+63%", "growth in that need from 1990 to 2019"),
]:
    panel(page, x, 1.8, 3.75, 3.4, WHITE)
    text(page, x + 0.3, 2.15, 3.2, 1.1, [figure], size=48, colour=BRAND, bold=True)
    text(page, x + 0.3, 3.45, 3.2, 1.6, [meaning], size=18)
text(page, 0.7, 5.65, 11.9, 0.9, ["Between two physio visits, nobody sees whether the exercise was done, or done right."], size=24, bold=True)
text(page, 0.7, 6.75, 11.9, 0.4, ["Source: World Health Organization (details on the last slide)"], size=12, colour=MUTED)

# 3. How it works
page = slide("The target is drawn on the patient's own body",
             "0:50 to 1:15\nThe camera finds the arm or the hand. The target and the safe limit are drawn around the "
             "patient's own shoulder. A person beside the picture shows the movement, male or female as the patient chooses. This is mock mode.")
for y, head, body in [
    (1.85, "Finds the arm or hand", "An ordinary webcam. Nothing to wear."),
    (3.25, "Draws where to go", "The target and the safe limit, on the body."),
    (4.65, "Shows and coaches", "A person demonstrates beside you. Reps and warnings, by voice too."),
]:
    text(page, 0.7, y, 3.6, 0.5, [head], size=22, colour=BRAND, bold=True)
    text(page, 0.7, y + 0.5, 3.6, 0.8, [body], size=18)
picture(page, "exercise", 4.6, 1.7, 8.1, 4.8, "Exercise screen in mock mode: a demonstration figure on the left, and an arc from the shoulder with the target and the safe limit")
text(page, 4.6, 6.4, 8.1, 0.4, ["Shown in mock mode, with a pretend patient"], size=12, colour=MUTED)

# 4. Large movements and fingers
page = slide("From the shoulder to the fingertips",
             "1:15 to 1:30\nThe same app for a large shoulder movement and for the fingers: it checks each finger "
             "while the hand opens. Don't call it a measure of dexterity.")
for x, name, head, body, described in [
    (0.7, "arm", "Arm", "Reach against the therapist's target, in degrees",
     "Mock mode: an arc from the shoulder filled up to the 120 degree target"),
    (6.9, "hand", "Hand", "Each of five fingers ticks as it reaches the target",
     "Mock mode: a cyan hand with a tick on each of the five fingertips"),
]:
    text(page, x, 1.6, 5.7, 0.5, [head], size=26, colour=BRAND, bold=True)
    text(page, x, 2.15, 5.7, 0.4, [body], size=18)
    picture(page, name, x, 2.75, 5.7, 3.9, described)
text(page, 0.7, 6.8, 11.9, 0.4, ["Both shown in mock mode, with a pretend patient"], size=12, colour=MUTED)

# 5. Live demo
page = slide("Live demo",
             "1:30 to 3:20\nAsk the judge first: any shoulder or arm pain? Please stop whenever you like. If yes, a team "
             "member does the reps. Ask before ticking 'Save movement replay'. If tracking fails for 10 seconds, switch "
             "to mock mode and say so. If the laptop fails, play the video.", background=BRAND, colour=WHITE)
for index, step in enumerate([
    "Dr. Priya opens her day: who needs attention, and why",
    "She sets the plan: exercises, days, target and safe limit",
    "You do three repetitions",
    "Rate the pain, leave a comment, save",
    "Dr. Priya sees it, replays it and prints it",
]):
    y = 1.85 + index * 0.95
    text(page, 0.7, y, 0.7, 0.6, [str(index + 1)], size=30, colour=TINT, bold=True)
    text(page, 1.5, y + 0.05, 10.8, 0.6, [step], size=26, colour=WHITE)

# 6. The therapist's list
page = slide("The therapist sees who needs attention, and why",
             "3:20 to 3:28\nIf the demo worked, pass quickly. Meena is on top because pain rose and reach dropped. "
             "Each row shows what is done today. These are sample patients.")
picture(page, "list", 0.9, 1.65, 11.5, 5.2, "Patient list: Meena under Needs attention with her reasons, Ramesh and Arjun on track")

# 7. The plan
page = slide("The therapist controls the plan",
             "3:28 to 3:42\nSeveral exercises, the days, and a pause. A higher target is only ever a suggestion. "
             "Reviewing an alert clears the list; it does not delete anything.")
text(page, 0.7, 1.75, 4.6, 5.0, [
    "Several exercises, in their order",
    "Exercise days, and a pause",
    "Suggests 5 degrees more; the therapist decides",
    "Marks an alert as reviewed",
    "Sees what changed and when",
    "Sends the patient a message",
], size=20, gap=20)
picture(page, "plan", 5.8, 1.65, 6.85, 5.2, "The Plan tab: pause button, two exercises in order with their targets and safe limits, and a suggestion of 125 degrees")

# 8. The patient's day
page = slide("The patient knows what to do today",
             "3:42 to 3:55\nToday's list, then the next exercise. The pain score carries over. The pictures are at "
             "phone width in a desktop browser; say that the app runs on the laptop.")
text(page, 0.7, 1.75, 5.6, 5.0, [
    "Today's list, and Next to the following exercise",
    "Pain carries over; at 7 or more it advises stopping",
    "A message from the therapist, a comment back",
    "My progress, with no alarms",
    "Fits a phone-size screen",
], size=20, gap=20)
picture(page, "phone_today", 7.0, 1.6, 2.6, 5.25, "Today screen at phone width: the therapist's message, one of two exercises done, and the pain scale")
picture(page, "phone_progress", 10.0, 1.6, 2.6, 5.25, "My progress at phone width: the last seven days and a chart of best reach against the target")
text(page, 7.0, 6.95, 5.6, 0.4, ["At phone width in a desktop browser; not tried on a real phone"], size=12, colour=MUTED)

# 9. Report and replay
page = slide("One page to print, and the movement to replay",
             "3:55 to 4:05\nOne A4 page for the file. The replay is joint positions only: no video exists. It is saved "
             "only when the patient agrees. The movement shown here is a sample.")
picture(page, "report", 0.7, 1.65, 4.2, 5.3, "A one-page report: alerts, plan, a chart of best reach, the last sessions and space for notes")
picture(page, "replay", 5.3, 1.65, 7.4, 4.6, "Replay screen: a moving skeleton with a timeline of the angle")
text(page, 5.3, 6.4, 7.4, 0.5, ["Sample patient and sample movement, not a recording"], size=12, colour=MUTED)

# 10. Safety and privacy
page = slide("Safety and privacy",
             "4:05 to 4:20\nThe safe limit warns; it cannot stop a movement. It supports a therapist and does not "
             "replace one. There is no login yet, which is why we use sample patients only.")
for x, head, lines in [
    (0.7, "Safety", [
        "Warns on screen and by voice at the therapist's safe limit",
        "Never raises a target by itself",
        "Asks about pain before and after",
        "The therapist can pause the plan",
        "Pretend (mock) results are never saved",
    ]),
    (6.8, "Privacy", [
        "No video or sound is stored or sent",
        "Movement is saved only if the patient ticks the box",
        "Everything stays on the laptop and works without internet",
        "Messages and comments stay on the laptop too",
        "Sample patients only: no login yet",
    ]),
]:
    panel(page, x, 1.8, 5.85, 4.7, WHITE)
    text(page, x + 0.35, 2.1, 5.2, 0.6, [head], size=26, colour=BRAND, bold=True)
    text(page, x + 0.35, 2.85, 5.2, 3.5, lines, size=19, gap=12)

# 11. Measured and not
page = slide("What we have checked, and what we haven't",
             "4:20 to 4:40\nSay it plainly. When the accuracy readings exist, put the measured error and the number of "
             "readings here; until then it stays 'not yet measured'.")
text(page, 0.7, 1.7, 5.8, 0.5, ["Checked"], size=26, colour=BRAND, bold=True)
text(page, 0.7, 2.45, 5.8, 4.4, [
    "246 automated tests pass",
    "Runs with the internet blocked",
    "Safety rules, saving and recovery, with a simulated camera",
    "One person tried all four exercises, the finger ticks and two exercises in a row with a real camera; no numbers recorded",
], size=20, gap=18)
text(page, 6.9, 1.7, 5.8, 0.5, ["Not yet"], size=26, colour=RED, bold=True)
text(page, 6.9, 2.45, 5.8, 4.4, [
    "Angle accuracy against a goniometer: not yet measured",
    "Counted results for wrong and short repetitions",
    "Finger scale set from measurements",
    "A physiotherapist's review",
    "The phone-size screens on a real phone",
    "Any use with patients",
], size=20, gap=18)

# 12. Next
page = slide("What comes next",
             "4:40 to 5:00\nEnd on the pilot.\n\nLikely questions\nIs this XR? The arc and target are fixed to the body in "
             "live video, so it is camera-based AR. Headsets are a later option.\nCan it hurt someone? It never raises a "
             "target by itself, warns at the limit and asks about pain.\nWhat about privacy? No video is saved or sent.\n"
             "Why not a video or a paper sheet? They can't see the patient or tell the therapist anything.\nClinically "
             "validated? No. That is the next step.")
text(page, 0.7, 1.75, 5.8, 0.5, ["Next"], size=26, colour=BRAND, bold=True)
text(page, 0.7, 2.5, 5.8, 2.6, [
    "Measure accuracy against a goniometer",
    "Review of thresholds by a physiotherapist",
    "Login and consent",
    "A pilot with one clinic",
], size=20, gap=14)
text(page, 6.9, 1.75, 5.8, 0.5, ["Business plan, untested"], size=26, colour=BRAND, bold=True)
text(page, 6.9, 2.5, 5.8, 2.0, ["Clinics subscribe", "Patients use the laptop they already have"], size=20, gap=14)
text(page, 0.7, 5.35, 11.9, 0.4, ["Sources"], size=16, bold=True)
text(page, 0.7, 5.8, 11.9, 1.3, SOURCES, size=12, colour=MUTED, gap=6)

deck.save(HERE / "RehabXR-pitch.pptx")
print("slides:", len(deck.slides))
