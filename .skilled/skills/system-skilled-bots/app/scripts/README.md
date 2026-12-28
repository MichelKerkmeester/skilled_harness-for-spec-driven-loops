---
title: "system-skilled-bots app scripts"
description: "The picture scripts and the release manifest script of the bots terminal screen."
trigger_phrases:
  - "component_pictures.py"
  - "contact_sheet.py"
  - "bots-ui-release.cjs"
version: 1.0.2.0
---

# system-skilled-bots / app / scripts

---

## 1. OVERVIEW

This folder holds three scripts of the terminal screen. Two draw its pictures. One writes and checks the release manifest of the prebuilt screen.

No script here opens a browser. The two picture scripts need Pillow only. The release script needs Node. A download with it also needs `gh`.

---

## 2. DIRECTORY TREE

```text
scripts/
├── bots-ui-release.cjs      # Writes and verifies the prebuilt screen's release manifest and downloads a verified binary
├── component_pictures.py    # Draws the pictures of the parts and the pages from the frames of two tests
└── contact_sheet.py         # Draws one sheet of the main screens from the page pictures
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `bots-ui-release.cjs` | The release manifest of the prebuilt terminal screen. Each target file stands beside its size and its SHA-256. The version and the payload contract stand beside them too. `manifest` writes the manifest. `verify` checks one asset against it. It exits 4 on `ui-checksum-mismatch`, `ui-release-target-missing`, `ui-manifest-invalid` or `ui-contract-mismatch`. The `Bots UI Release` workflow runs both commands. `bots ui --download` calls `downloadAndVerify`. That call installs a binary only after the contract check and the SHA-256 check and the build attestation pass. The checksum catches corruption. The attestation catches a replaced release. `ghAttestationVerifier` runs `gh attestation verify` against the release workflow and `refs/heads/main` with a 60-second timeout. Exports `MANIFEST_NAME`, `releaseTarget`, `assetName`, `buildManifest`, `verifyAsset`, `downloadAndVerify` and `ghAttestationVerifier`. Needs Node. A download also needs `gh`. |
| `component_pictures.py` | Takes the `tmp` folder of the build target. It draws one picture for each visual part and each page of the terminal app into `../design-system/`. It also draws one picture for each state of a part. A state picture goes into the `states` folder of its part. It is drawn from the frame of that state alone. The pictures come from the `.ans` files that the `gallery` and `golden` tests write. Each picture carries a sum of its frames. Those tests compare the sum. Two states of one part may not give one picture name. Then the script exits 1 and names both states. A state picture that no state owns is removed. A picture that `pages.json` gives a size in `pixels` is drawn at exactly that size with smaller signs. It needs Pillow and no browser. It exits 1 and names any sign that no font of the machine holds. |
| `contact_sheet.py` | Draws `../../assets/screenshots/contact-sheet.png` from twelve page pictures below `../design-system/pages/`. `component_pictures.py` draws those, so run it first. It needs Pillow. It exits 1 and names each page picture that is missing. The screens it shows stand in [`terminal-screen/index.md`](../../assets/screenshots/terminal-screen/index.md). |

---

## 4. ENTRYPOINT

Run from the repository root.

```bash
python3 .skilled/skills/system-skilled-bots/app/scripts/component_pictures.py <target tmp folder>
python3 .skilled/skills/system-skilled-bots/app/scripts/contact_sheet.py
node .skilled/skills/system-skilled-bots/app/scripts/bots-ui-release.cjs manifest|verify ...
```

`component_pictures.py` exits 2 on a usage or setup error. `contact_sheet.py` exits 2 on a usage or setup error too. `bots-ui-release.cjs` exits 2 on a usage error.

---

## 5. BOUNDARIES

| Boundary | Rule |
|---|---|
| Writes | `component_pictures.py` writes pictures into `../design-system/` or into the one folder `--out` names. `contact_sheet.py` writes the sheet to `../../assets/screenshots/contact-sheet.png` or to the file `--out` names. `bots-ui-release.cjs` writes the manifest to the folder it is given. A download lands only after every check passes. |
| Browser | None of the three scripts opens one. |

---

## 6. RELATED

- [App README](../README.md)
- [Design system README](../design-system/README.md)
- [Skill README](../../README.md)
- [Terminal screen captures](../../assets/screenshots/terminal-screen/index.md)
