# Throwaway image for the browser test. Never shipped, never published.
FROM node:22-bookworm
ARG TARGETARCH
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
  bubblewrap chromium fonts-liberation fonts-dejavu-core xvfb xauth git procps util-linux strace && rm -rf /var/lib/apt/lists/*
COPY bladebro-4.11.0.sha256 /tmp/sums
RUN set -e; [ "$TARGETARCH" = amd64 ] && a=x64 || a=arm64; cd /tmp; \
  curl -fsSLo bladebro-linux-$a https://github.com/dondai44423/bladebro/releases/download/v4.11.0/bladebro-linux-$a; \
  grep " bladebro-linux-$a\$" sums | sha256sum -c -; install -m 755 bladebro-linux-$a /usr/local/bin/bladebro; rm bladebro-linux-$a sums
