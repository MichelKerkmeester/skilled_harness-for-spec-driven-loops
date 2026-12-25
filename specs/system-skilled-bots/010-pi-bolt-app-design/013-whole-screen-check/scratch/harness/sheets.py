"""Lays each picture of the app beside the Pi and the mock picture of the same state and writes
pictures/index.md. Run after capture.sh, from any folder: python3 sheets.py"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
PICS = os.path.join(HERE, '..', '..', 'pictures')
OLD = os.path.join(HERE, '..', '..', '..', '006-research-pi-chat-ux-parity', 'pictures')
# state, words, then Pi and mock per width: (pi120, mock120, pi80, mock80)
G = [
 ('The input', [
  ('g1-empty', 'A bot without a conversation', '120-01-empty', '120-01-empty', None, '80-empty'),
  ('g1-typing', 'A draft of one line', None, None, None, None),
  ('g1-multiline', 'A draft of two lines', None, '120-15-multiline-typed', None, '80-multiline'),
  ('g1-slash', 'The slash list', '120-09-slash', '120-11-slash', None, '80-slash'),
  ('g1-slash-filter', 'The slash list filtered by `re`', '120-10-slash-filter', '120-12-slash-filter', None, None)]),
 ('A run at work', [
  ('g2-thinking', 'A live thought', '120-08-thinking-live', '120-02-work', None, '80-work'),
  ('g2-grouped', 'Calls folded into one group', '120-02-grouped', None, None, None),
  ('g2-grouped-open', 'The same group opened', None, None, None, None),
  ('g2-command', 'A command with its output so far', '120-05-command-running', '120-07-command', None, '80-command'),
  ('g2-queued', 'A line being sent and a second one waiting', '120-06-steering', '120-09-steer', None, None)]),
 ('A finished turn', [
  ('g3-done', 'The whole turn read back', '120-03-done', '120-03-rest', '80-02-done', '80-rest'),
  ('g3-expanded', 'The same with its output open', '120-04-expanded', '120-04-rest-open', None, None),
  ('g3-failed', 'A failed run', None, '120-10-failed', '80-01-failed', '80-failed'),
  ('g3-diff', 'An edit with its diff', None, '120-06-edit', None, '80-edit'),
  ('g3-long', 'The page behind a long question that was put off', None, None, None, None)]),
 ('A question', [
  ('g4-single', 'One question, nothing chosen', '120-20-ask-single', '120-30-ask-one', '80-03-ask', '80-ask-one'),
  ('g4-choice', 'The mark moved with an arrow', '120-21-ask-move', '120-30-ask-one', None, None),
  ('g4-sendline', 'The answer on the send line', None, '120-31-ask-one-confirm-a', None, None),
  ('g4-words', 'Own words typed', '120-22-ask-note', None, None, None),
  ('g4-words-sendline', 'Own words on the send line', '120-23-ask-note-saved', '120-35-ask-one-note', None, None),
  ('g4-sent', 'After sending', '120-29-ask-sent', '120-33-ask-one-sent', None, None),
  ('g4-folded', 'The question folded away', None, '120-27-ask-folded', '80-05-ask-collapsed', None),
  ('g4-long', 'Six long options', None, None, None, None),
  ('g4-preview', 'A permission that shows its command', '120-27-ask-preview', '120-40-approve', '80-04-ask-preview', '80-approve')]),
 ('Permissions and other bots', [
  ('g5-approve', 'A permission, nothing chosen', None, '120-40-approve', None, '80-approve'),
  ('g5-approve-highlight', 'The mark moved with an arrow', None, None, None, None),
  ('g5-approve-sendline', 'A standing yes on the send line', None, '120-41-approve-confirm', None, '80-approve-confirm'),
  ('g5-approve-standing', 'After a standing yes', None, '120-44-approve-sent', None, None),
  ('g5-approve-sent', 'After a yes for one time', None, '120-44-approve-sent', None, None),
  ('g5-approve-deny', 'A no with words', None, '120-43-approve-deny-typed', None, None),
  ('g5-approve-deny-sendline', 'A no with words on the send line', None, None, None, None),
  ('g5-masked', 'A command with a hidden part', None, None, None, None),
  ('g5-expired', 'A question whose wait ran out', None, None, None, None),
  ('g5-switch', 'The bots list over the page', None, '120-50-bots-a', None, '80-bots'),
  ('g5-switch-page', 'The page of another bot', None, None, None, None),
  ('g5-attention', 'Another bot asks', None, '120-52-other-asks', None, None)]),
]
FONT = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 28)
os.makedirs(os.path.join(PICS, 'compare'), exist_ok=True)

def sheet(name, parts):
    images = [(label, Image.open(path).convert('RGB')) for label, path in parts]
    high = min(900, max(one.height for _, one in images))
    images = [(label, one.resize((round(one.width * high / one.height), high))) for label, one in images]
    page = Image.new('RGB', (sum(one.width for _, one in images) + 20 * (len(images) - 1), high + 48), '#d8d8d8')
    x = 0
    for label, one in images:
        ImageDraw.Draw(page).text((x + 10, 8), label, fill='#111111', font=FONT)
        page.paste(one, (x, 48))
        x += one.width + 20
    page.save(os.path.join(PICS, 'compare', name + '.png'), optimize=True)

out = ['# Pictures', '', 'Every picture comes from the real app in a real terminal, beside a stand-in with invented bots. 120 is 120 columns by 40 rows and 80 is 80 by 24. The text of each screen stands beside its picture as a `.txt` file.', '',
 'A sheet in `compare/` shows the app, then Pi, then the approved mock, each where it has that state. No sheet means that neither has it.', '']
missing = []
for title, rows in G:
    out += [f'## {title}', '', '| State | What it shows | 120 by 40 | 80 by 24 | Beside Pi and the mock |', '|---|---|---|---|---|']
    for state, words, pi120, mock120, pi80, mock80 in rows:
        links = []
        for width, pi, mock in ((120, pi120, mock120), (80, pi80, mock80)):
            app = os.path.join(PICS, f'{width}-{state}.png')
            if not os.path.exists(app):
                missing.append(f'{width}-{state}')
                continue
            parts = [('The app', app)]
            if pi: parts.append(('Pi', os.path.join(OLD, 'pi', f'pi-{pi}.png')))
            if mock: parts.append(('The mock', os.path.join(OLD, 'mock', f'mock-{mock}.png')))
            if len(parts) > 1:
                sheet(f'{width}-{state}', parts)
                links.append(f'`compare/{width}-{state}.png`')
        out.append(f'| {state} | {words} | `120-{state}.png` | `80-{state}.png` | {" ".join(links) or "-"} |')
    out.append('')
open(os.path.join(PICS, 'index.md'), 'w').write('\n'.join(out).rstrip() + '\n')
listed = {f'{w}-{r[0]}.png' for _, rows in G for r in rows for w in (120, 80)}
print('states', len(listed) // 2, 'missing', missing, 'not listed', sorted({f for f in os.listdir(PICS) if f.endswith('.png')} - listed))
