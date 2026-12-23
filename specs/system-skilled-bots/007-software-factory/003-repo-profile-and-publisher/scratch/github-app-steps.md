# GitHub App steps (task T027, done once by hand)

The App goes on one repository only: `MichelKerkmeester/skilled-factory-probe`.

## Create the App

1. Sign in to github.com as `MichelKerkmeester`.
2. Click your profile picture at the top right.
3. Click **Settings**.
4. Click **Developer settings** at the bottom of the left sidebar.
5. Click **GitHub Apps**.
6. Click **New GitHub App**.
7. In **GitHub App name** type `skilled-factory-probe-app`. Add a few characters if GitHub says the name is taken.
8. In **Homepage URL** type `https://github.com/MichelKerkmeester/skilled-factory-probe`.
9. Under **Webhook** clear the **Active** box.
10. Under **Permissions** open **Repository permissions**.
11. Set **Actions** to **Read-only**.
12. Set **Checks** to **Read-only**.
13. Set **Commit statuses** to **Read-only**.
14. Set **Contents** to **Read and write**.
15. Set **Issues** to **Read and write**.
16. Set **Pull requests** to **Read and write**.
17. Leave every other permission at **No access**. GitHub sets **Metadata** to **Read-only** by itself.
18. Under **Where can this GitHub App be installed?** select **Only on this account**.
19. Click **Create GitHub App**.
20. Write down the **App ID** shown on the page that opens.

## Get the key file

21. In the left sidebar click **Credentials**. On an older page skip to step 23.
22. Click **Key pairs**.
23. Click **New key** (older pages: **Generate a private key**).
24. Find the downloaded file in `~/Downloads`. Its name ends in `.private-key.pem`.

## Install the App

25. In the left sidebar click **Install App**.
26. Click **Install** next to `MichelKerkmeester`.
27. Select **Only select repositories**.
28. Pick `skilled-factory-probe` and nothing else.
29. Click **Install**.
30. Write down the **installation ID**: the number at the end of the address bar (`.../settings/installations/NUMBER`).

## Store the key in the login keychain

Use one Terminal window for steps 31 to 35.

31. Set the factory folder.

```bash
F="$HOME/.local/state/system-skilled-bots/factory/michelkerkmeester/skilled-factory-probe"
```

32. Set the key file name. Replace `FILE` with the real name.

```bash
KEY="$HOME/Downloads/FILE.private-key.pem"
```

33. Convert the key and store it. Paste the whole block.

```bash
openssl rsa -in "$KEY" -outform DER | base64 | tr -d '\n' \
  | SKILLED_BOTS_STATE_ROOT="$F/bots-state" node /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/bin/bots.cjs secret set github-app-key --store keychain --repo "$F/clone"
```

You should see `writing RSA key` then `bots: secret github-app-key stored (keychain)`.

34. Check it. This prints the name and never the key.

```bash
SKILLED_BOTS_STATE_ROOT="$F/bots-state" node /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/bin/bots.cjs secret list --repo "$F/clone"
```

You should see a line that starts with `github-app-key keychain`.

35. Delete the downloaded key file.

```bash
rm "$KEY"
```

36. Give the **App ID** and the **installation ID** to the session that does the next task. Neither one is a secret. Do not send the key.

## Undo everything

1. Set the factory folder again with the command of step 31.
2. Remove the key from the keychain.

```bash
SKILLED_BOTS_STATE_ROOT="$F/bots-state" node /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/bin/bots.cjs secret forget github-app-key --repo "$F/clone"
```

3. On github.com click your profile picture then **Settings**.
4. Click **Developer settings**.
5. Click **GitHub Apps**.
6. Click **Edit** next to `skilled-factory-probe-app`.
7. Click **Advanced** in the left sidebar.
8. Click **Delete GitHub App**.
9. Type the name of the App in the box.
10. Click **I understand the consequences, delete this GitHub App**. This also uninstalls it and ends its keys.
11. Delete any `.private-key.pem` file of this App still in `~/Downloads`. Empty the Trash if you moved it there.
