# Sources read for the private access parts

Pages read on 2026-12-26 before any command was written into the guide.

- Tailscale Linux install page: https://tailscale.com/docs/install/linux
  It gives the install script command and the `sudo tailscale up` start step. It states that `tailscale ip` prints the device addresses and that `tailscale status` checks the connection. It also warns that disabling key expiry lowers security when a device or key is compromised.
- Tailscale package pages: https://pkgs.tailscale.com/stable/
  This page lists the per-distribution package steps behind the install script. The guide uses the install script named on the Linux install page so that the reader needs no second page to pick a distribution name.
- Tailscale download page: https://tailscale.com/download
  This page offers the app for macOS and for iOS. The guide sends the reader there for the device in hand rather than naming a store search.
- Tailscale SSH page: https://tailscale.com/docs/features/tailscale-ssh
  This page says that a host can also run a standard SSH server over the tailnet as the network layer. The guide uses that plain form. It keeps the existing SSH keys in use and it leaves the SSH bootstrap that Mosh needs untouched.
- Tailscale CLI reference: https://tailscale.com/docs/reference/tailscale-cli
  This page gives the `tailscale ip -4` form with its example output. It also gives the `tailscale status` table shape. It states that Funnel serves content and local servers to the internet.
- Mosh home page: https://mosh.org/
  This page states the UDP port range from 60000 to 61000 in its usage part. Its question part states the narrower first free port range from 60001 to 60999. Its question part also states that both sides need a UTF-8 locale and that only the visible screen state is synchronised so a scrollback buffer stays incomplete without a multiplexer on the server side.
- Mosh release note for mouse support: the home page news item dated July 23, 2015 states that version 1.2.5 added support for mouse modes.

Nothing on these pages was run against a live tailnet in this trial. Steps that need an account or a rented server carry the words `Documented, not run here` in the guide.
