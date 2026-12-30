# Git Dusted 🕸️

[Español](README.es.md)

[![CI](https://github.com/wilsonvargas/git-dusted/actions/workflows/ci.yml/badge.svg)](https://github.com/wilsonvargas/git-dusted/actions/workflows/ci.yml)

Code nobody has changed in a while gets an icon in the margin: first dust, then cobwebs. The code itself stays in full color.

![C# file with dust and cobweb icons in the margin next to old code](media/screenshot.png)

- Editing a line cleans it.
- A thin line beside the code shows where each block of old code ends.
- Hover over a dusty line to see its age, author and commit.
- The status bar shows the percentage of dust. Click it to go to the oldest line.

Age comes from `git blame`, ignoring whitespace-only changes. Files outside git have no dust.

## Levels

| Level | Icon | Days without changes |
| --- | --- | --- |
| 1 | Specks of dust | 180 |
| 2 | Pile of dust | 365 |
| 3 | Corner cobweb | 730 |
| 4 | Full web with a spider | 1095 |

Old does not mean unused: git knows when a line changed, not whether it runs.

Change them with `gitDusted.thresholdDays`. For a young project, try `[1, 7, 30, 60]`.

## Display

- `gitDusted.icons`: icons in the margin. On by default. They need `editor.glyphMargin`, which VS Code turns on by default. On a line with an icon, set breakpoints with F9: VS Code ignores clicks there.
- `gitDusted.fade`: also fades old lines. Off by default, because VS Code fades unused code too.
- `gitDusted.flashlight`: with fading on, shows the line under the cursor in full color.

The interface is in English, or in Spanish when VS Code is in Spanish.

## Development

1. `npm install`
2. Open this folder in VS Code and press F5.
3. In the new window, open a project with git history.

See [CONTRIBUTING.md](CONTRIBUTING.md) to take part.

`npm test` runs the tests and `npm run package` builds the `.vsix`.
