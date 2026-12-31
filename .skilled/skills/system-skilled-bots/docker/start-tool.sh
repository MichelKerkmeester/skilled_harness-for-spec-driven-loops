#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: TOOL START
# ───────────────────────────────────────────────────────────────
# Stands in /usr/local/bin under the name of one AI tool and starts the
# release the daily update brought, or the fixed one of the image when
# there is none. A schedule keeps the folder its tool was found in, so
# this place must stay the same when the version moves.
# Installed as a copy per tool and never as a link, because a caller that
# resolves links would lose the name.

set -uo pipefail

name=${0##*/}
newer="/srv/bots-tools/.local/bin/$name"
if [ -x "$newer" ]; then
    exec "$newer" "$@"
fi
exec "/opt/bots/image-tools/$name" "$@"
