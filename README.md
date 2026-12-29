# Git Dusted 🕸️

[Español](README.es.md)

Lines nobody has touched in a while look faded. The oldest ones grow cobwebs.

![C# file with old lines faded and covered in cobwebs, and recent lines in full color](media/screenshot.png)

- Editing a line cleans it.
- The line under the cursor is shown without dust, as if lit by a flashlight.
- Hover over a dusty line to see its age, author and commit.
- The status bar shows the percentage of dust. Click it to go to the oldest line.

Age comes from `git blame`, ignoring whitespace-only changes. Files outside git have no dust.

## Levels

| Level | Days without changes |
| --- | --- |
| 1 | 180 |
| 2 | 365 |
| 3 | 730 |
| 4, with cobwebs | 1095 |

Change them with `gitDusted.thresholdDays`. For a young project, try `[1, 7, 30, 60]`.

The interface is in English, or in Spanish when VS Code is in Spanish.

## Development

1. `npm install`
2. Open this folder in VS Code and press F5.
3. In the new window, open a project with git history.

`npm test` runs the tests and `npm run package` builds the `.vsix`.
