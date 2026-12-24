# Rebuilds every sheet in pictures/compare from the single pictures. Usage: all-sheets.sh
cd "$(dirname "$0")/../../pictures" || exit 1
S=../scratch/harness/side.py; T="Today"; I="Pi"; M="Mock, not built"
s(){ python3 $S compare/$1.png "${@:2}" || echo "failed: $1"; }
s 01-finished-turn "$T=today/today-120-rest.png" "$I=pi/pi-120-03-done.png" "$M=mock/mock-120-03-rest.png" &
s 02-bot-at-work "$T=today/today-120-work.png" "$I=pi/pi-120-02-grouped.png" "$M=mock/mock-120-02-work.png" &
s 03-edit-with-diff "$T=today/today-120-edit.png" "$I=pi/pi-120-03-done.png" "$M=mock/mock-120-06-edit.png" &
s 04-running-command "$T=today/today-120-command.png" "$I=pi/pi-120-05-command-running.png" "$M, folded as in Pi=mock/mock-120-07-command.png" "$M, five live lines=mock/mock-120-07b-command-tail.png" &
s 05-question "$T=today/today-120-ask.png" "$I=pi/pi-120-20-ask-single.png" "$M=mock/mock-120-20-ask-single.png" &
s 06-slash-commands "$T=today/today-120-slash.png" "$I=pi/pi-120-09-slash.png" "$M=mock/mock-120-11-slash.png" & wait
s 07-approval "$T=today/today-120-approve.png" "$M, nothing chosen=mock/mock-120-40-approve.png" "$M, second step=mock/mock-120-41-approve-confirm.png" &
s 08-small-window-edit "$T=today/today-80-edit.png" "$I=pi/pi-80-02-done.png" "$M=mock/mock-80-edit.png" &
s 09-small-window-question "$T=today/today-80-ask.png" "$I=pi/pi-80-03-ask.png" "$M=mock/mock-80-ask.png" &
s 10-choice-other-bots "A, list on demand (mock)=mock/mock-120-50-bots-a.png" "B, panel that stays (mock)=mock/mock-120-51b-bots-b-chat.png" &
s 11-choice-one-question "A, short send line (mock)=mock/mock-120-31-ask-one-confirm-a.png" "B, full review (mock)=mock/mock-120-32-ask-one-confirm-b.png" &
s 12-choice-old-thoughts "A, open (mock)=mock/mock-120-03-rest.png" "B, folded (mock)=mock/mock-120-05-rest-thoughts-folded.png" &
s 13-question-steps "1 (mock)=mock/mock-120-20-ask-single.png" "2 (mock)=mock/mock-120-23-ask-multi-checked.png" "3 (mock)=mock/mock-120-24-ask-preview.png" "4 (mock)=mock/mock-120-25-ask-review.png" & wait
