# Scripts

The scripts that keep this folder true. Run them from the root of the repository.

| Script | What it does |
|---|---|
| [component-pages.py](component-pages.py) | Writes the generated blocks and runs the link check. Check mode names a missing state picture. |
| [component-links.py](component-links.py) | Keeps the folders and links of parts, pages and token files. State pictures are known files. With `--older` it lists pictures older than their code. |
| [check-readme-shape.py](check-readme-shape.py) | Checks that documents stay short and that every link leads somewhere. A part with states must hold the state pictures block. |
| [generate_catalogue.py](generate_catalogue.py) | Writes the HTML catalogue from the manifests. |
| [generate_glyphs.py](generate_glyphs.py) | Writes the glyph list and the glyph table from the token export. |

## Run

```bash
DS=.skilled/skills/system-skilled-bots/app/design-system
python3 $DS/scripts/component-pages.py --apply
python3 $DS/scripts/component-pages.py --check
python3 $DS/scripts/check-readme-shape.py
python3 $DS/scripts/component-links.py --older
python3 $DS/scripts/generate_catalogue.py
python3 $DS/scripts/generate_glyphs.py
```

Each `test_` file holds the tests of the script it names.
