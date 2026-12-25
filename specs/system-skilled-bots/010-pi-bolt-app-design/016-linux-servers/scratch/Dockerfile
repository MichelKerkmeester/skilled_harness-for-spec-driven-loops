# A plain Linux server with Node and the pinned Rust toolchain, and a user without root rights.
FROM node:22-bookworm AS node
FROM rust:1.92-bookworm
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
 && apt-get update -q && apt-get install -y -q --no-install-recommends git procps ripgrep zsh python3 systemd bubblewrap locales ca-certificates tmux lsof expect \
 && rustup component add clippy rustfmt \
 && useradd -m -s /bin/bash dev && mkdir -p /work /target && chown dev:dev /work /target && chmod -R a+rwX /usr/local/cargo
USER dev
ENV LANG=C.UTF-8 TERM=xterm-256color CARGO_TARGET_DIR=/target CI=1
RUN git config --global user.name dev && git config --global user.email dev@example.invalid && git config --global init.defaultBranch main
WORKDIR /work
