# Token count

What a fresh Mistral 5 Flash agent at high effort read, wrote and got back for a board of 160 phases. Bytes divided by four, from the journal of its runtime, as in phase 014.

## The command is typed

A runtime hands the text of a typed command to the agent. That text is counted too, about 415 tokens.

| Run | New board | Unchanged live board |
| --- | --- | --- |
| First | 1,967 | 1,293 |
| Second | 1,234 | 961 |

Two of the four runs first called the script from the wrong folder and repeated the call. All four gave the right state.

## The agent is told to read the command file

| Run | New board | Unchanged live board |
| --- | --- | --- |
| First | 5,664 | 4,678 |
| Second | 2,377 | 4,875 |
| Third | 4,858 | 5,129 |

Every one of these agents listed the packet folder in the same moment it opened the command file, which is up to 3,400 tokens for 160 phases. The command says not to, but the agent reads that too late. The run of phase 014 did not list the folder and cost 1,710.
