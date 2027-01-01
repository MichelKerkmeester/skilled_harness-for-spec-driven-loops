# Files

The tree of a spec folder and the reader for its documents.

## 1. OVERVIEW

![File tree](./files.png)
![Reader](./reader.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Code | [`files.css`](./files.css), [`files.js`](./files.js), [`markdown.js`](./markdown.js) |
| Width | The width of the panel |

---

## 2. WHEN TO USE IT

### Use it for

- The documents of a spec folder, inside the panel of an item.

### Use something else

- The details of an item: [Panel](../panel/README.md).

---

## 3. ANATOMY

| Slot | Holds | Class |
|---|---|---|
| Tree | The files and folders, each level behind a guide line | `.ftree` |
| Folder row | A button that folds, with its caret and the number of files | `.frow` |
| File row | A button when the page holds the text, else plain text | `.frow` |
| More line | How many files the list left out | `.fmore` |
| Note line | The way to the documents when the page holds no texts | `.fnote` |
| Reader head | The folder, the file path, Back and close | `.phead` |
| Document | The text as elements, or preformatted when it is not Markdown | `.doc`, `.docpre` |

---

## 4. STATES

| State | What changes |
|---|---|
| Big tree | More than 12 files starts with its folders closed |
| Files left out | The last line says how many |
| No texts on the page | The note line names the local board.html |
| File without a text | Plain text, readable, not a button |

---

## 5. BEHAVIOUR

- A folder opens and closes on a press and keeps its state.
- A file with a text opens the reader in the same panel.
- Back returns to the item at the same scroll place, with the focus on the file.
- The panel is wider while it shows a document.

---

## 6. KEYBOARD AND SCREEN READER

- `Tab`: moves through the folders and the files. `Return` opens one.
- A folder says whether it is open, with `aria-expanded`.
- The focus goes to the head of the reader. `Esc` closes the panel.

---

## 7. FUNCTIONS

| Function | Gives |
|---|---|
| `fileTree` | The tree of an item, with a callback for the files that open |
| `treeNode` | A list of paths as folders that hold files and folders |
| `treeSort` | Nothing. It puts the main documents first and the rest by name |
| `treeCount` | How many files a folder holds, all the way down |
| `fileRow` | One file as a row |
| `folderRow` | One folder as a row that folds, with the rows it holds |
| `showReader` | Nothing. It fills the panel with one document |
| `markdown` | The text of a Markdown document as elements |
| `mdClean` | The lines of a document without its HTML comments |
| `mdBlocks` | The blocks of a document: heads, lists, tables, code and paragraphs |
| `mdBlockStart` | Whether a line starts a block of its own |
| `mdList` | One list with its nesting, and the first line after it |
| `mdListNode` | The items of one level of a list |
| `mdCells` | The cells of a table row |
| `mdSep` | Whether a line is the one under a table head |
| `mdInlines` | Bold, italic, code and links inside one text |
| `mdLink` | A link, or its label when nothing can open it |
| `mdDocKey` | The key of a linked document, when the page holds it |

---

## 8. MORE CLASSES

| Class | Use it for |
|---|---|
| `.fname` | A name that may wrap anywhere |
| `.doclink` | A link to another document of the same folder |
| `.taskmark` | The static mark of a task box |

---

## 9. WHERE IT IS USED

- [Panel](../panel/README.md)
