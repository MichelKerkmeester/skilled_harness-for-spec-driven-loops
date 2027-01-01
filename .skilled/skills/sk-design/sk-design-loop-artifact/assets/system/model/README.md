# Model

The board data as words, lists and what the reader has chosen.

## 1. OVERVIEW

![The six states an item can have](../atoms/icon/icon.png)

| Fact | Value |
|---|---|
| Layer | Beside the layers. Every view reads it |
| Code | [`words.js`](./words.js), [`board-data.js`](./board-data.js), [`view-state.js`](./view-state.js) |
| Picture | The six states this model gives an item |

---

## 2. WHAT IT HOLDS

### `words.js`

| Name | Gives |
|---|---|
| `formatDate` | A date as day and month |
| `openBoxWords` | How many boxes a done item still has open |
| `unknownReason` | Why a state is unknown, as one sentence |

### `board-data.js`

| Name | Gives |
|---|---|
| `D` | The data of this board, filled in by the generator |
| `D.trees` | The files of each spec folder and how many were left out |
| `docs` | The texts of the documents. Only a local page holds them |
| `packet` | The path of the opened folder |
| `groups`, `items` | The lists every view reads |
| `itemById` | An item by its id |
| `folderName`, `shortPath` | The last folder of a path, and a path from the packet on |
| `recordedState` | The state from the record, trouble when a flag stands on it |

### `view-state.js`

| Name | Gives |
|---|---|
| `statesAt` | The state of every item, now or after a step |
| `stateOf`, `countState` | The state of one item, and how many have a state |
| `openBefore`, `reachedFrom` | What an item waits for, and all that waits for it |
| `longestChain`, `criticalPath` | The longest chain from an item, and the longest of all |
| `nextItem` | The item to do next |
| `filter`, `matchesFilter` | What the reader has chosen, and whether an item passes |
| `shownItems`, `itemsInGroup` | The items that pass, and those of the chosen group |
| `scrollBehavior` | A smooth move, or a jump when the reader asked for less motion |
| `troubleReason` | Why an item is in trouble |
| `VIEWS` | The views by their name in the address |

---

## 3. RULES

- A missing field gets its default in `board-data.js`, so no view asks again.
- An open item is ready when all it waits for is done, else it waits.
- More than 40 items with numbers as id are split into ranges of 20.
- All scripts share one scope. Give a new name in whole words, so it never meets another.

---

## 4. CHANGE IT SAFELY

1. Read who uses the name, with a search in `assets/system/`.
2. Change it here and in each part that reads it.
3. Build the previews and run the tests in [`scripts/README.md`](../../../scripts/README.md).
