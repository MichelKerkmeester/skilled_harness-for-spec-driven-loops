# Decisions

What waits for your answer, what is decided and what was found.

![Decisions](./decisions.png)

## Overview

| Fact | Value |
|---|---|
| Layer | Page |
| Code | [`decisions.css`](./decisions.css), [`decisions.js`](./decisions.js) |
| Address | `#decisions` |

## What you can do

- Read each question with its advice.
- Look up what is decided.
- Read what was found on the way.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Questions for you | One card per question | [Line](../../molecules/line/README.md) |
| Decided | The answer and its date | [Line](../../molecules/line/README.md) |
| Found on the way | Findings from the work | [Line](../../molecules/line/README.md) |

## In light and on a phone

| Light | Phone |
|---|---|
| ![Decisions in light](./decisions-light.png) | ![Decisions on a phone](./decisions-phone.png) |

## States

- The filter row is left out here.

## Keyboard and screen reader

- The page is text. It takes no key of its own.

## Where it is used

- [Router](../router/README.md)
