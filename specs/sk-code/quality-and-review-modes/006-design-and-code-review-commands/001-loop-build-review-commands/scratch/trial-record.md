# Trial record

Each line names one real run of a review command in OpenCode, in its own small checkout repository outside this one. The model was deepseek-v4.1-flash at variant high. All four runs used the same command text.

PASS design with-folder session=ses_d2cb026b9ffeXayYH6C2uBmwIR
PASS design no-folder session=ses_d2cb02c2fffetJYU30NlPVuDZD
PASS code with-folder session=ses_d2cb02975ffeF9chXEPN082Baz
PASS code no-folder session=ses_d2cb02edcffeccWEzWFjn265fR

The Figma link of the design run with a folder was made up, so its reader made one real read attempt and returned a NOT RUN line. A read of a real Figma file was not tested.

An earlier round of the same four runs had one failure: the design command saved its report through the shell. The save step now names the Write tool, and all four runs were repeated after that change.
