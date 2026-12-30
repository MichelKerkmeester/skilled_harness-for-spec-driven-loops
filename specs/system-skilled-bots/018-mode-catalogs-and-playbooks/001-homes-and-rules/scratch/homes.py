"""The one home of every page of the two hub packages, as data the mover and the counter share."""
import os

HUB = '.skilled/skills/system-skilled-bots'
CATALOG, PLAYBOOK = 'feature-catalog', 'manual-testing-playbook'
MODES = {
    'cloud': 'skilled-bot-cloud', 'creation': 'skilled-bot-creation', 'execution': 'skilled-bot-execution',
    'scheduling': 'skilled-bot-scheduling', 'status': 'skilled-bot-status',
}
ROOT = ''

# The home of each group. A group that is split names its exceptions below.
GROUPS = {
    CATALOG: {
        'activity': 'status', 'apps': 'execution', 'cloud': 'cloud', 'conversations': 'execution', 'definition': 'creation',
        'factory': ROOT, 'foundations': ROOT, 'hub-routing': ROOT, 'memory': 'execution', 'operator-loop': 'execution',
        'requests': 'execution', 'routines': 'scheduling', 'runs': 'execution', 'scheduling': 'scheduling', 'skills': 'execution',
        'status': 'status', 'terminal-screen': ROOT, 'vault': 'execution', 'working-place': 'execution',
    },
    PLAYBOOK: {
        'activity': 'status', 'apps': 'execution', 'bot-authoring': 'creation', 'bot-identity': 'execution', 'channels': 'execution',
        'cloud-work': 'cloud', 'conversations': 'execution', 'factory': ROOT, 'foundations': ROOT, 'hub-routing': ROOT,
        'manual-run': 'execution', 'memory': 'execution', 'request-queue': 'execution', 'routines': 'scheduling',
        'run-control': 'execution', 'schedule-lifecycle': 'scheduling', 'skills': 'execution', 'status-and-inbox': 'status',
        'terminal-screen': ROOT, 'vault': 'execution', 'working-place': 'execution', 'worktree-and-delivery': 'execution',
    },
}

# A page that differs from its group: (home, group it stands in there).
PAGES = {
    # Pausing and disabling are verbs of the schedule mode.
    (CATALOG, 'operator-loop/stop-switches'): ('scheduling', 'operator-loop'),
    # Reads, not run control.
    (PLAYBOOK, 'run-control/activity-explains-each-row'): ('status', 'status-and-inbox'),
    (PLAYBOOK, 'run-control/runs-show-one-run'): ('status', 'status-and-inbox'),
    (PLAYBOOK, 'run-control/status-counts-items-elsewhere'): ('status', 'status-and-inbox'),
    # The screen's own switches and the maintainer report belong to no mode.
    (PLAYBOOK, 'run-control/ui-bell-failed-passthrough'): (ROOT, 'terminal-screen'),
    (PLAYBOOK, 'status-and-inbox/capability-report-rows'): (ROOT, 'foundations'),
}
# Conversations played in the terminal app stay with the app at the hub root.
SCREEN_CHAT = [
    'chat-failed-line-stays-with-its-conversation', 'chat-failed-send', 'chat-first-send-and-reply', 'chat-fixture-transcripts-render',
    'chat-long-markdown-reply', 'chat-markdown-links', 'chat-multi-turn-and-history', 'chat-refused-send', 'chat-scroll-and-jump-to-bottom',
    'chat-select-and-copy-reply', 'chat-switch-bot', 'chat-working-then-reply', 'live-bot-first-conversation', 'live-bot-multi-turn-markdown',
]
for name in SCREEN_CHAT:
    PAGES[(PLAYBOOK, 'conversations/' + name)] = (ROOT, 'conversations')


def home(package, page):
    """The (mode key, group) of a page named `<group>/<name>`. A page of an unknown group raises."""
    if (package, page) in PAGES:
        return PAGES[(package, page)]
    group, name = page.split('/')
    if package == PLAYBOOK and group == 'bot-identity' and name.startswith('screen-'):
        return ROOT, group
    return GROUPS[package][group], group


def new_path(package, page):
    """The hub-relative path of a page in its home."""
    mode, group = home(package, page)
    base = f'{MODES[mode]}/{package}' if mode else package
    return f"{base}/{group}/{page.split('/')[1]}.md"


def root_pages(repo, package):
    """Every page that stands at the hub root now, as `<group>/<name>`."""
    base = os.path.join(repo, HUB, package)
    return sorted(f'{g}/{f[:-3]}' for g in os.listdir(base) if os.path.isdir(os.path.join(base, g))
                  for f in os.listdir(os.path.join(base, g)) if f.endswith('.md'))
