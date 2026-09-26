# Plexar Notes

A note taker for plain Markdown files in a folder you choose. Your notes stay as `.md`
files on your own disk: no cloud, no accounts, no plugins, and nothing to export because
there is no other format to export from. Point it at a folder and start writing.

## Run it

You need Node.js. There is no build step and no `npm install`.

    node server.js                          # serves ./notes on http://localhost:3000
    node server.js path/to/your/folder      # serves the folder you name instead
    node --test                             # runs the tests

The default `./notes` folder is created with a `Welcome.md` file when it does not exist
yet. Set the `PORT` environment variable to listen on a different port.

## What it does

- **Folder tree**: browse the files and subfolders of your notes folder in a sidebar.
- **Reading view**: Markdown rendered to HTML, with syntax-highlighted code blocks.
- **Edit mode with autosave**: switch to a plain text editor and your changes are written
  back to the file as you type.
- **`[[Note name]]` links with backlinks**: link notes to each other by name and see
  which notes link to the one you are reading.
- **Quick open**: press Ctrl+P and type part of a file name to jump to it.
- **Full-text search**: find every line in every file that matches what you type.

## Keyboard shortcuts

| Shortcut     | Action                     |
| ------------ | -------------------------- |
| Ctrl+P       | Quick open a file          |
| Ctrl+Shift+F | Full-text search           |
| Ctrl+E       | Toggle between edit and read |
| Ctrl+S       | Save now                   |

## Third-party code

`vendor/` holds the two libraries the app uses, [marked](https://github.com/markedjs/marked)
for Markdown and [highlight.js](https://github.com/highlightjs/highlight.js) for code
blocks, committed as plain files alongside their licences. Nothing is fetched at runtime.
See `vendor/README.md` for versions and sources.

## How it was built

A small notes app, built end to end by agents under the
[Plexar Framework](https://github.com/NovemberFalls/plexar-framework): a long-form goal
went in, a planner sliced it into tasks with checks, a named human approved the plan once,
agents did each task on its own branch, a deterministic gate and a review chain judged the
work, and a human gave the final verdict.

`showcase/` holds the record of how it was built: the goal as typed, the plan, every task's
check before and after, each reviewer's verdict, screenshots, and the framework's own logs.
