# My Little Library

Sabina Aryal's portfolio as a bookshelf: seven books on a shelf that you scroll
along, each one sliding out and opening into a scrapbook with turning pages.
Built from the "A Story Still Being Written" design (the *My Little Library*
page).

## Run it

It is a static site with no build step. Serve the folder with any web server:

```powershell
python -m http.server 8420
```

Then open http://localhost:8420.

## Files

| Path | What it holds |
| --- | --- |
| `index.html` | The page, and all markup for the shelf and the seven books, in `<template id="library-template">` |
| `css/library.css` | Every style: room, shelf, spines, covers, book pages, project screens, responsive rules |
| `js/library.js` | State and behaviour: scrolling the shelf, opening and closing books, page turns, project details |
| `js/template.js` | A small binding layer that applies `renderVals()` to the template and patches it in place |
| `js/main.js` | Mounts the page; its `settings` object holds the room and book options (wall tone, wood, page speed and more) |
| `assets/images/` | Portraits, artwork and project screenshots |

## Editing content

Text lives in `index.html`. Book 04's project write-ups (BizVue, Punch In / Out,
CCC of NY, TOSSD, ReliaMed, Catalyst Legal) are in `js/library.js`, in the list
under `P:`.

Template syntax: `{{name}}` reads a value from `renderVals()`;
`<sc-if value="{{x}}">` shows its contents while `x` is truthy;
`<sc-for list="{{xs}}" as="item">` repeats them; `onClick="{{fn}}"` and other
`on*` attributes attach listeners.
