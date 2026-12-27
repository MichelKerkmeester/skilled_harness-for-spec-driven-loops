---
title: "Implementation Summary: Private access guide"
description: "The state of the phase private access guide: built and landed."
trigger_phrases:
  - "private access guide implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/002-private-access-guide"
    last_updated_at: "2026-12-27T00:10:06Z"
    last_updated_by: "template-author"
    recent_action: "Closed the phase with a strict validation"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-private-access-guide"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-private-access-guide |
| **Completed** | 2026-12-27 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The install guide now holds two optional parts at the end of section 3.12.
The Tailscale part lets the operator reach the server over a private network with no public SSH port.
The reader installs Tailscale on the server and on the work device.
The reader opens a second SSH session over the tailnet before the public session closes.
The reader then removes the public SSH rule from the provider firewall.
The reader checks the public port from a network outside the tailnet.
The check must exit non-zero and must print `Connection timed out` or `Connection refused`.
The part says Tailscale does not replace the tunnel for WhatsApp and webhooks.
The part says to leave Funnel off.
The part says to keep every bots port on `127.0.0.1`.
The part says a bots port on the server Tailscale address fails the `host:loopback` row.
The part names a host firewall allowance on the `tailscale0` interface only.
The allowance covers TCP 22 for SSH over the tailnet.
The ufw form stands in the guide.

The Mosh part adds Mosh as a second step on top of SSH over the private network only.
The server uses UDP 60000 to 61000 for the Mosh session.
The guide adds no public UDP rule for that range.
Both sides need a UTF-8 locale.
The device shell locale decides the Mosh refusal.
The guide gives a device fix for macOS and a device fix for a Linux device.
The server prefix alone is marked as optional extra text after the device export.

The guide states what the container trial saw.
Colours in 256 colour and truecolour reached the Mosh client in the trial.
Synthetic mouse reports acted on a bots list row and on a footer button through Mosh.
A copy drag ended with an OSC 52 toast in the app.
The sequence emerged from the Mosh client in a protocol probe.
Only the visible screen reached the client in the trial.
A draft survived an 8 second freeze of the Mosh server process.
Roaming was not tried.

The user guide now points from section 6.1 to the two parts in section 3.12 of the install guide.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Tailscale part at line 595 and Mosh part at line 640 |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Pointer line at line 1338 |
| `scratch/sources.md` | Pages read for the two parts |
| `scratch/mosh-check.md` | Container trial record for the terminal app in Mosh |
| `scratch/read-through.md` | Command by command read-through of the two parts |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker built tasks T001 to T006 and left T007 to the lead.
The work landed on main as commit `0c5aff5a33d`.
The commit changed the two guides and the three scratch files only.
A first review found one P1 fault and four P2 faults.
Repair run 2 fixed those faults.
A second review found one P2 fault.
Repair run 3 fixed that fault.
A third review found no P0 fault and no P1 fault.
That review left one P2 wording fault in the locale check.
The lead repaired it afterwards.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Tailscale and Mosh stay optional guide steps | No bots verb installs either tool and D1 in `goal.md` freezes that choice |
| Plain SSH over the tailnet carries the connection | Existing SSH keys stay in use and the SSH bootstrap for Mosh stays untouched |
| Public SSH session stays open until the tailnet session works | An early close can lock the operator out and the provider console is the way back |
| Outside check runs from a network outside the tailnet | A pass from inside the tailnet proves nothing about the public port |
| Bots ports stay on `127.0.0.1` | The `host:loopback` check fails a bots port bound to the Tailscale address |
| Device locale fix leads the Mosh remedy | The refusal follows the locale the client supplies and a server prefix alone does not fix a device with a `C` locale |
| Host firewall allowance names `tailscale0` only | A host firewall on the VM can block the tailnet interface at the host |
| Account steps carry `Documented, not run here` | No live tailnet run stands in the trial record |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Sources count | `rg -c 'https://' scratch/sources.md` printed 6 |
| Tailscale count | `rg -c -i 'tailscale' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` printed 21 |
| Outside check | .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:630 to 636 hold the command and the expected exit and wording |
| Mosh count | `rg -c -i 'mosh' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` printed 24 |
| UDP ports and locale | .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:703 names UDP 60000 to 61000 and line 652 names the UTF-8 locale |
| Not run here marks | .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:595 and 640 carry the words at the head of each part |
| User guide pointer | .skilled/skills/system-skilled-bots/USER-GUIDE.md:1338 holds the pointer in section 6.1 |
| Container trial record | scratch/mosh-check.md:40 to 46 and 59 to 67 hold the app results and the label lines |
| Read-through verdict | scratch/read-through.md:52 to 54 state that every command in the two parts exists |
| Host loopback code | .skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts:917 marks only 127 addresses as loopback and line 972 fails a bots port outside loopback |
| Landing commit file list | Commit `0c5aff5a33d` changed the two guides and the three scratch files only |
| Locale check wording | .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:686 now says that no line contains `Cannot set` |
| Guide link check | `check-markdown-links.cjs` on `main` exits 0 with 0 broken links on 2026-12-27 |
| Folder validation | `RESULT: PASSED` on 2026-12-27 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Tailscale steps stay documented.** No live account run and no tailnet connection stands in the trial record. The timed out wording for a dropped packet was not reproduced on a real firewall. A host firewall of another kind needs its own allowance form.
2. **Mosh mouse results rest on synthetic reports.** No physical mouse click was tried in a real terminal. The footer button and the bots list row acted on synthetic press and release reports through Mosh.
3. **Copying stops at the Mosh client.** The OSC 52 sequence emerged from the Mosh client. Landing on a real clipboard was not tried.
4. **The trial ran the built binary.** The built `bots-ui` binary ran through Mosh in the container. The `bots ui` wrapper verb was not run end to end in the container.
5. **Roaming and real packet loss stay not tried.** The stall test froze the Mosh server process for 8 seconds. No network change was made in the trial.
<!-- /ANCHOR:limitations -->

---
