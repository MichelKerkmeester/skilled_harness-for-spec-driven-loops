# The image holds tools and not the repository.
# The checkout, the state and the logins live on volumes at run time.
# Every download is checked against the checksum in versions.env.

ARG NODE_VERSION
ARG RUST_VERSION

# The terminal screen is a Rust binary, so a host without cargo could not run it.
# It builds in its own stage, so a tool update never builds it again.
FROM rust:${RUST_VERSION}-bookworm AS bots-ui-builder
WORKDIR /src/bots-tui
COPY app/Cargo.toml app/Cargo.lock ./
RUN mkdir -p src \
    && printf 'fn main() {}\n' > src/main.rs \
    && printf '' > src/lib.rs \
    && cargo build --release --locked \
    && rm -rf src target
COPY app/src ./src
COPY app/tests ./tests
RUN cargo build --release --locked \
    && ./target/release/bots-ui --version

FROM node:${NODE_VERSION}-trixie-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        bubblewrap \
        ca-certificates \
        chromium \
        curl \
        fonts-dejavu-core \
        fonts-liberation \
        git \
        procps \
        python3 \
        python3-pip \
        python3-venv \
        ripgrep \
        tini \
        tzdata \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd -g 10001 bots \
    && useradd -u 10001 -g bots -m -d /home/bots -s /bin/sh bots \
    && mkdir -p /srv/bots/checkout /srv/bots/state /srv/agents /srv/bots-tools /opt/bots/image-tools \
    && chown -R bots:bots /srv/bots /srv/agents /srv/bots-tools /home/bots

ARG TARGETARCH

ENV HOME=/home/bots \
    SKILLED_BOTS_STATE_ROOT=/srv/bots/state \
    SKILLED_BOTS_SCHEDULER=serve \
    BOTS_UI_BINARY=/usr/local/bin/bots-ui \
    AGENT_BROWSER_EXECUTABLE_PATH=/opt/bots/start-chromium.sh \
    DISABLE_AUTOUPDATER=1 \
    OPENCODE_DISABLE_AUTOUPDATE=1 \
    PIBOLT_NO_AUTO_UPDATE=1

ARG CLAUDE_VERSION
ARG CLAUDE_SHA256_ARM64
ARG CLAUDE_SHA256_AMD64
RUN set -eu \
    && case "$TARGETARCH" in \
        arm64) asset="claude-linux-arm64.tar.gz" && sha="$CLAUDE_SHA256_ARM64" ;; \
        amd64) asset="claude-linux-x64.tar.gz" && sha="$CLAUDE_SHA256_AMD64" ;; \
        *) printf 'unsupported architecture %s\n' "$TARGETARCH" >&2 && exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/tool.tar.gz "https://github.com/anthropics/claude-code/releases/download/v${CLAUDE_VERSION}/${asset}" \
    && printf '%s  %s\n' "$sha" /tmp/tool.tar.gz | sha256sum -c - \
    && mkdir -p /opt/claude-code \
    && tar -xzf /tmp/tool.tar.gz -C /opt/claude-code \
    && chmod 755 /opt/claude-code/claude \
    && ln -s /opt/claude-code/claude /opt/bots/image-tools/claude \
    && /opt/bots/image-tools/claude --version \
    && rm -f /tmp/tool.tar.gz

ARG CODEX_VERSION
ARG CODEX_SHA256_ARM64
ARG CODEX_SHA256_AMD64
RUN set -eu \
    && case "$TARGETARCH" in \
        arm64) asset="codex-package-aarch64-unknown-linux-musl.tar.gz" && sha="$CODEX_SHA256_ARM64" ;; \
        amd64) asset="codex-package-x86_64-unknown-linux-musl.tar.gz" && sha="$CODEX_SHA256_AMD64" ;; \
        *) printf 'unsupported architecture %s\n' "$TARGETARCH" >&2 && exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/tool.tar.gz "https://github.com/openai/codex/releases/download/rust-v${CODEX_VERSION}/${asset}" \
    && printf '%s  %s\n' "$sha" /tmp/tool.tar.gz | sha256sum -c - \
    && mkdir -p /opt/codex \
    && tar -xzf /tmp/tool.tar.gz -C /opt/codex \
    && chmod 755 /opt/codex/bin/codex /opt/codex/codex-resources/bwrap \
    && ln -s /opt/codex/bin/codex /opt/bots/image-tools/codex \
    && /opt/bots/image-tools/codex --version \
    && rm -f /tmp/tool.tar.gz

ARG OPENCODE_VERSION
ARG OPENCODE_SHA256_ARM64
ARG OPENCODE_SHA256_AMD64
RUN set -eu \
    && case "$TARGETARCH" in \
        arm64) asset="opencode-linux-arm64.tar.gz" && sha="$OPENCODE_SHA256_ARM64" ;; \
        amd64) asset="opencode-linux-x64.tar.gz" && sha="$OPENCODE_SHA256_AMD64" ;; \
        *) printf 'unsupported architecture %s\n' "$TARGETARCH" >&2 && exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/tool.tar.gz "https://github.com/anomalyco/opencode/releases/download/v${OPENCODE_VERSION}/${asset}" \
    && printf '%s  %s\n' "$sha" /tmp/tool.tar.gz | sha256sum -c - \
    && mkdir -p /opt/opencode \
    && tar -xzf /tmp/tool.tar.gz -C /opt/opencode \
    && chmod 755 /opt/opencode/opencode \
    && ln -s /opt/opencode/opencode /opt/bots/image-tools/opencode \
    && /opt/bots/image-tools/opencode --version \
    && rm -f /tmp/tool.tar.gz

ARG PI_BOLT_VERSION
ARG PI_BOLT_SHA256_ARM64
ARG PI_BOLT_SHA256_AMD64
RUN set -eu \
    && case "$TARGETARCH" in \
        arm64) asset="pi-bolt-linux-arm64.tar.gz" && sha="$PI_BOLT_SHA256_ARM64" && folder="pi-bolt-linux-arm64" ;; \
        amd64) asset="pi-bolt-linux-x64.tar.gz" && sha="$PI_BOLT_SHA256_AMD64" && folder="pi-bolt-linux-x64" ;; \
        *) printf 'unsupported architecture %s\n' "$TARGETARCH" >&2 && exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/tool.tar.gz "https://github.com/opensec-git/Pi-Bolt/releases/download/pi-bolt-v${PI_BOLT_VERSION}/${asset}" \
    && printf '%s  %s\n' "$sha" /tmp/tool.tar.gz | sha256sum -c - \
    && mkdir -p /opt/pi \
    && tar -xzf /tmp/tool.tar.gz -C /opt/pi \
    && chmod 755 "/opt/pi/$folder/pi-start" \
    && ln -s "/opt/pi/$folder/pi-start" /opt/bots/image-tools/pi \
    && /opt/bots/image-tools/pi --version \
    && rm -f /tmp/tool.tar.gz

ARG VIBE_VERSION
ARG VIBE_SHA256_ARM64
ARG VIBE_SHA256_AMD64
ARG VIBE_WHEEL_URL_ARM64
ARG VIBE_WHEEL_URL_AMD64
RUN set -eu \
    && case "$TARGETARCH" in \
        arm64) wheel_url="$VIBE_WHEEL_URL_ARM64" && sha="$VIBE_SHA256_ARM64" ;; \
        amd64) wheel_url="$VIBE_WHEEL_URL_AMD64" && sha="$VIBE_SHA256_AMD64" ;; \
        *) printf 'unsupported architecture %s\n' "$TARGETARCH" >&2 && exit 1 ;; \
    esac \
    && wheel_file="$(basename "$wheel_url")" \
    && case "$wheel_file" in \
        *"-${VIBE_VERSION}-"*) ;; \
        *) printf 'the vibe wheel %s does not carry version %s\n' "$wheel_file" "$VIBE_VERSION" >&2 && exit 1 ;; \
    esac \
    && curl -fsSL -o "/tmp/$wheel_file" "$wheel_url" \
    && printf '%s  %s\n' "$sha" "/tmp/$wheel_file" | sha256sum -c - \
    && python3 -m venv /opt/vibe \
    && /opt/vibe/bin/pip install --no-cache-dir "/tmp/$wheel_file" \
    && ln -s /opt/vibe/bin/vibe /usr/local/bin/vibe \
    && vibe --version \
    && rm -f "/tmp/$wheel_file"

ARG AGE_VERSION
ARG AGE_SHA256_ARM64
ARG AGE_SHA256_AMD64
RUN set -eu \
    && case "$TARGETARCH" in \
        arm64) asset="age-v${AGE_VERSION}-linux-arm64.tar.gz" && sha="$AGE_SHA256_ARM64" ;; \
        amd64) asset="age-v${AGE_VERSION}-linux-amd64.tar.gz" && sha="$AGE_SHA256_AMD64" ;; \
        *) printf 'unsupported architecture %s\n' "$TARGETARCH" >&2 && exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/tool.tar.gz "https://github.com/FiloSottile/age/releases/download/v${AGE_VERSION}/${asset}" \
    && printf '%s  %s\n' "$sha" /tmp/tool.tar.gz | sha256sum -c - \
    && mkdir -p /opt/age \
    && tar -xzf /tmp/tool.tar.gz -C /opt/age \
    && chmod 755 /opt/age/age/age /opt/age/age/age-keygen \
    && ln -s /opt/age/age/age /usr/local/bin/age \
    && ln -s /opt/age/age/age-keygen /usr/local/bin/age-keygen \
    && age --version \
    && rm -f /tmp/tool.tar.gz

ARG CLOUDFLARED_VERSION
ARG CLOUDFLARED_SHA256_ARM64
ARG CLOUDFLARED_SHA256_AMD64
RUN set -eu \
    && case "$TARGETARCH" in \
        arm64) asset="cloudflared-linux-arm64" && sha="$CLOUDFLARED_SHA256_ARM64" ;; \
        amd64) asset="cloudflared-linux-amd64" && sha="$CLOUDFLARED_SHA256_AMD64" ;; \
        *) printf 'unsupported architecture %s\n' "$TARGETARCH" >&2 && exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/cloudflared "https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_VERSION}/${asset}" \
    && printf '%s  %s\n' "$sha" /tmp/cloudflared | sha256sum -c - \
    && install -m 0755 /tmp/cloudflared /usr/local/bin/cloudflared \
    && cloudflared --version \
    && rm -f /tmp/cloudflared

ARG AGENT_BROWSER_VERSION
ARG AGENT_BROWSER_SHA256_ARM64
ARG AGENT_BROWSER_SHA256_AMD64
ARG AGENT_BROWSER_MAIN_SHA256
RUN set -eu \
    && case "$TARGETARCH" in \
        arm64) platform_pkg="cli-linux-arm64-gnu" && sha="$AGENT_BROWSER_SHA256_ARM64" && native_name="agent-browser-linux-arm64" ;; \
        amd64) platform_pkg="cli-linux-x64-gnu" && sha="$AGENT_BROWSER_SHA256_AMD64" && native_name="agent-browser-linux-x64" ;; \
        *) printf 'unsupported architecture %s\n' "$TARGETARCH" >&2 && exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/agent-browser.tgz "https://registry.npmjs.org/agent-browser/-/agent-browser-${AGENT_BROWSER_VERSION}.tgz" \
    && printf '%s  %s\n' "$AGENT_BROWSER_MAIN_SHA256" /tmp/agent-browser.tgz | sha256sum -c - \
    && curl -fsSL -o /tmp/agent-browser-platform.tgz "https://registry.npmjs.org/@agent-browser/${platform_pkg}/-/${platform_pkg}-${AGENT_BROWSER_VERSION}.tgz" \
    && printf '%s  %s\n' "$sha" /tmp/agent-browser-platform.tgz | sha256sum -c - \
    && mkdir -p /opt/agent-browser/platform \
    && tar -xzf /tmp/agent-browser.tgz -C /opt/agent-browser --strip-components=1 \
    && tar -xzf /tmp/agent-browser-platform.tgz -C /opt/agent-browser/platform --strip-components=1 \
    && install -m 0755 "/opt/agent-browser/platform/bin/agent-browser" "/opt/agent-browser/bin/${native_name}" \
    && rm -rf /opt/agent-browser/platform \
    && chmod 0755 /opt/agent-browser/bin/agent-browser.js \
    && ln -s "/opt/agent-browser/bin/${native_name}" /usr/local/bin/agent-browser \
    && agent-browser --version \
    && rm -f /tmp/agent-browser.tgz /tmp/agent-browser-platform.tgz

COPY --from=bots-ui-builder /src/bots-tui/target/release/bots-ui /usr/local/bin/bots-ui
RUN chmod 755 /usr/local/bin/bots-ui \
    && bots-ui --version \
    && node --version \
    && ps --version

COPY docker/start.sh /opt/bots/start.sh
COPY docker/start-agents.sh /opt/bots/start-agents.sh
COPY docker/update-agent-tools.cjs /opt/bots/update-agent-tools.cjs
# These four tools update each day, so their place on PATH picks the release.
COPY --chmod=0755 docker/start-tool.sh /usr/local/bin/claude
COPY --chmod=0755 docker/start-tool.sh /usr/local/bin/codex
COPY --chmod=0755 docker/start-tool.sh /usr/local/bin/opencode
COPY --chmod=0755 docker/start-tool.sh /usr/local/bin/pi
COPY backend/browser/start-chromium.sh /opt/bots/start-chromium.sh
COPY docker/chromium-policy.json /etc/chromium/policies/managed/bots.json
COPY docker/chromium-policy.json /opt/bots/chromium-policy.json
RUN chmod 0755 /opt/bots/start.sh /opt/bots/start-agents.sh /opt/bots/start-chromium.sh \
    && chmod 0644 /etc/chromium/policies/managed/bots.json /opt/bots/chromium-policy.json

# The install probes above run as root and some tools write helper state
# under HOME. Hand every file there to the bots user or it can neither
# run its tools from the home volume nor renew its logins in it.
RUN chown -R bots:bots /home/bots /srv/bots /srv/agents

USER bots
WORKDIR /srv/bots/checkout
ENTRYPOINT ["/usr/bin/tini", "--", "/opt/bots/start.sh"]
