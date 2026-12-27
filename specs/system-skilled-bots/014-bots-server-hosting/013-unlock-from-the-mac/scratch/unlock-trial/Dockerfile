FROM tailscale/tailscale:latest AS ts
FROM ubuntu:24.04 AS base
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update -qq && apt-get install -y -qq openssh-client iproute2 iptables ca-certificates curl python3 procps >/dev/null
COPY --from=ts /usr/local/bin/tailscale /usr/local/bin/tailscaled /usr/local/bin/
FROM base AS mac
COPY mac/ /usr/local/bin/
RUN chmod 755 /usr/local/bin/*
FROM base AS host
RUN apt-get install -y -qq openssh-server sudo docker.io docker-compose-v2 docker-buildx cryptsetup-bin e2fsprogs git tzdata >/dev/null
COPY host/entry.sh /entry.sh
