#!/bin/bash
# capture.sh [screen ...]: take the pictures of the running app, one per screen at 120x40 and 80x24.
# Each scene runs in its own tmux server and temp folder. The binary comes from BOTS_UI or
# APP/target/release/bots-ui. Pictures go to ../pictures/<screen>-<size>.png, captures to
# ./captures/<screen>-<size>.{txt,ans}. Exits 1 when a screen never appeared.
# With CAP_TEXT_ONLY=1 it writes the captures alone, for a machine without the fonts, and
# render_wide.py draws each .ans file elsewhere.
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PH="$(cd "$HERE/.." && pwd)"
APP="$HERE/../../../../../../.skilled/skills/system-skilled-bots/app"
. "$HERE/tm.sh"

BOTS_UI="${BOTS_UI:-$APP/target/release/bots-ui}"
PICTURES="$PH/pictures"
CAPTURES="$HERE/captures"
mkdir -p "$CAPTURES"; [ -n "${CAP_TEXT_ONLY:-}" ] || mkdir -p "$PICTURES"

SCREENS="${@:-approve approve-send ask ask-many ask-many-send ask-send bots command done failed group group-open health queued run settings start}"

# The scene each screen starts with, and the bot the checkout names as last chatted with.
scene_of() {
  case "$1" in
    done|settings) echo "done" ;;
    group|group-open) echo "group" ;;
    command) echo "command" ;;
    queued) echo "queued" ;;
    failed) echo "failed" ;;
    ask|ask-send) echo "ask" ;;
    ask-many|ask-many-send) echo "askmany" ;;
    approve|approve-send) echo "approve" ;;
    bots) echo "bots" ;;
    health) echo "health" ;;
    run) echo "run" ;;
    start) echo "empty" ;;
    *) echo "done" ;;
  esac
}

# The keys that reach the screen from the page the app opens on, and the text that says
# the screen is there. Format: prewait:::keys:::waittext
# prewait is waited for before any key is sent (empty means no pre-wait).
# keys are sent one at a time with a settle wait between them (empty means no keys).
# waittext is waited for after the keys (the text that names the screen).
keys_for() {
  case "$1" in
    done)        echo "::: :::8 steps" ;;
    command)     echo "Running:::fold:::Running" ;;
    queued)      echo ":::The cart total is wrong when a code is entered twice. Find out why and fix it.|Enter|Then look at the receipt mail.|Enter:::(36s" ;;
    failed)      echo "::: :::Turn failed" ;;
    group)       echo "9 steps:::fold:::9 steps" ;;
    group-open)  echo "9 steps:::Escape|C-o|fold|to-failed:::Exit 1 (" ;;
    run)         echo ":::C-p|detail|Enter:::Run failed after" ;;
    start)       echo "::: :::has no conversation yet" ;;
    ask)         echo "::: :::Ask 1 question" ;;
    ask-send)    echo "Nothing is chosen yet:::1:::Enter to send" ;;
    ask-many)    echo "0 of 3 answered:::1|Tab:::1 of 3 answered" ;;
    ask-many-send) echo "0 of 3 answered:::1|Tab|2|Tab|1|Tab:::Enter to send" ;;
    approve)     echo "::: :::wants to delete" ;;
    approve-send) echo "Nothing is chosen yet:::2:::Enter to send" ;;
    bots)        echo "Ask 1 question:::M-s:::Bots (3)" ;;
    health)      echo "Ask 1 question:::/|health|Enter|Down|Down:::Health" ;;
    settings)    echo "Turn took:::/|settings|Enter:::Theme" ;;
    *)           echo "::: :::❯" ;;
  esac
}

# Send one key name through tmux. Letter keys go literally, named keys as tmux names them.
send_key() {
  case "$1" in
    Enter)  tm send-keys -t s Enter ;;
    Escape) tm send-keys -t s Escape ;;
    Tab)    tm send-keys -t s Tab ;;
    Up)     tm send-keys -t s Up ;;
    Down)   tm send-keys -t s Down ;;
    C-o)    tm send-keys -t s C-o ;;
    C-p)    tm send-keys -t s C-p ;;
    C-t)    tm send-keys -t s C-t ;;
    M-s)    tm send-keys -t s M-s ;;
    /)      tm send-keys -t s -l "/" ;;
    fold)   fold_edit ;;
    to-failed) to_failed ;;
    *)      tm send-keys -t s -l "$1" ;;
  esac
}

# One step of the mouse wheel over the transcript: 64 goes up and 65 goes down.
wheel() { tm send-keys -t s -l "$(printf '\033[<%d;6;6M' "$1")"; sleep 0.15; }

# The screen row that holds a text, counted from 1, or nothing.
row_of() { tm capture-pane -p -t s | grep -nF -- "$1" | tail -1 | cut -d: -f1; }

# Fold the edit of the page with one click on its row, as the proposals draw it. A row above the
# view is wheeled into it first, and the page goes back to its end after the click.
fold_edit() {
  local row n=0
  while row=$(row_of ' ● Edit '); [ -z "$row" ] && [ $n -lt 30 ]; do wheel 64; n=$((n+1)); done
  [ -n "$row" ] || return 0
  tm send-keys -t s -l "$(printf '\033[<0;6;%dM' "$row")"
  tm send-keys -t s -l "$(printf '\033[<0;6;%dm' "$row")"
  sleep 0.5; n=0
  while [ -n "$(row_of ' below · PgDn')" ] && [ $n -lt 40 ]; do wheel 65; n=$((n+1)); done
}

# The keys are on the page already, so no Escape goes first: there it opens the bots list.
# Move line by line until the failed run stands at the top of the view, as its proposal draws it.
to_failed() {
  local n=0
  while [ -z "$(row_of 'Exit 1 (')" ] && [ $n -lt 60 ]; do tm send-keys -t s Up; sleep 0.1; n=$((n+1)); done
  tm send-keys -t s Up; sleep 0.1
}

# Stop the tmux server for this capture and remove its socket file.
cleanup() {
  tm kill-server 2>/dev/null
  rm -f "/tmp/tmux-$(id -u)/$SOCK" 2>/dev/null
}

capture_one() {
  local screen="$1" cols="$2" rows="$3"
  local sc; sc=$(scene_of "$screen")
  local sock="cap-${screen}-${cols}-$$"
  local x; x=$(mktemp -d "/tmp/cap-${screen}-${cols}-XXXXXX")
  mkdir -p "$x/home" "$x/state" "$x/tmp" "$x/xdg" "$x/tree/.skilled/bin"
  cp "$HERE/stand-in.cjs" "$x/tree/.skilled/bin/bots.cjs"
  # The repo stands at $HOME/storefront on branch main, so the footer reads ~/storefront (main).
  mkdir -p "$x/home/storefront"
  echo '{"name":"storefront"}' > "$x/home/storefront/package.json"
  git -C "$x/home/storefront" init -q 2>/dev/null
  git -C "$x/home/storefront" checkout -q -b main 2>/dev/null
  git -C "$x/home/storefront" add -A 2>/dev/null
  git -C "$x/home/storefront" -c user.email=cap@example.com -c user.name=cap commit -q -m init 2>/dev/null

  local node_dir; node_dir=$(dirname "$(readlink -f "$(which node)")")
  local now; now=$(node -p 'Date.now()')

  OUT="$CAPTURES"
  up "$sock" "$cols" "$rows" "env -i HOME=$x/home XDG_STATE_HOME=$x/xdg XDG_CONFIG_HOME=$x/xdg SKILLED_BOTS_STATE_ROOT=$x/state TMPDIR=$x/tmp PATH=$node_dir:/usr/bin:/bin TERM=xterm-256color COLORTERM=truecolor LANG=en_US.UTF-8 SCENE=$sc SCENE_NOW=$now '$BOTS_UI' --repo '$x/home/storefront' --skilled-tree '$x/tree'"

  # Wait for the app to draw its first frame.
  local ready=0 i=0
  while [ $i -lt 50 ]; do
    if tm capture-pane -p -t s 2>/dev/null | grep -q '❯\|bots\|storefront'; then ready=1; break; fi
    sleep 0.1; i=$((i+1))
  done
  if [ "$ready" != 1 ]; then
    echo "FAIL $screen-$cols: app never drew"
    cleanup
    rm -rf "$x"
    return 1
  fi

  # Wait for the repo branch to reach the footer, so captures are stable.
  i=0
  while [ $i -lt 50 ]; do
    if tm capture-pane -p -t s 2>/dev/null | grep -q '(main)'; then break; fi
    sleep 0.1; i=$((i+1))
  done

  # Wait for the pre-wait text (the screen the keys start from), then send keys,
  # then wait for the screen's own text.
  local spec; spec=$(keys_for "$screen")
  local prewait="${spec%%:::*}"
  local rest="${spec#*:::}"
  local keys="${rest%%:::*}"
  local wait_text="${rest##*:::}"

  # Wait for the pre-wait text, up to 10 seconds.
  if [ -n "$prewait" ]; then
    local pre=0; i=0
    while [ $i -lt 50 ]; do
      if tm capture-pane -p -t s 2>/dev/null | grep -qF -- "$prewait"; then pre=1; break; fi
      sleep 0.1; i=$((i+1))
    done
    if [ "$pre" != 1 ]; then
      echo "FAIL $screen-$cols: pre-wait never showed: $prewait"
      tm capture-pane -p -t s > "$CAPTURES/$screen-$cols.txt" 2>/dev/null
      cleanup
      rm -rf "$x"
      return 1
    fi
    sleep 2.0
  fi

  # Send the keys that reach the screen.
  if [ -n "$keys" ] && [ "$keys" != " " ]; then
    IFS='|' read -ra key_list <<< "$keys"
    for k in "${key_list[@]}"; do
      [ -z "$k" ] && continue
      send_key "$k"
      sleep 0.8
    done
  fi

  # Wait for the screen's text. The queued scene
  # is taken in the 36th second of its turn, as the proposal draws it.
  local found=0; i=0
  while [ $i -lt 450 ]; do
    if tm capture-pane -p -t s 2>/dev/null | grep -qF -- "$wait_text"; then found=1; break; fi
    sleep 0.1; i=$((i+1))
  done

  if [ "$found" != 1 ]; then
    echo "FAIL $screen-$cols: never showed: $wait_text"
    tm capture-pane -p -t s > "$CAPTURES/$screen-$cols.txt" 2>/dev/null
    cleanup
    rm -rf "$x"
    return 1
  fi

  # Let the frame settle, then capture. The queued scene shows a clock, so it is taken at once.
  [ "$screen" = queued ] || sleep 1.5
  snap "${screen}-${cols}"
  [ -n "${CAP_TEXT_ONLY:-}" ] || mv "$CAPTURES/${screen}-${cols}.png" "$PICTURES/${screen}-${cols}.png"
  echo "OK $screen-$cols"

  cleanup
  rm -rf "$x"
  return 0
}

# The two sizes of one screen run side by side, each in its own tmux server and
# temp folder, so the whole set stays inside two minutes.
FAIL=0
for screen in $SCREENS; do
  capture_one "$screen" 120 40 &
  p1=$!
  capture_one "$screen" 80 24 &
  p2=$!
  wait $p1 || FAIL=1
  wait $p2 || FAIL=1
done

exit $FAIL
