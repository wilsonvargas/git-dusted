# Contributing

Issues and pull requests are welcome, in English or Spanish. For a large change, open an issue first.

## Setup

You need Git and Node.js 24.

1. `npm ci`
2. Open the folder in VS Code and press F5.
3. In the new window, open a project with git history.

## Code

- `src/blame.ts`: runs git and computes ages, levels and blocks. It does not depend on VS Code, so it has tests.
- `src/extension.ts`: draws the result in the editor.
- `package.nls*.json` and `l10n/`: texts in English and Spanish. A test fails if one is missing.

Avoid putting more icons in the editor margin: VS Code ignores breakpoint clicks on those lines.

## Pull requests

1. Create a branch and make your change.
2. Run `npm test`.
3. Open a pull request against `master`. It can be merged once CI passes, as a single squashed commit.

## Releases

1. In a pull request, run `npm version <minor|patch> --no-git-tag-version` and update `CHANGELOG.md`.
2. After merging, run `npm run package` on `master` and publish the `.vsix` to the Marketplace.
3. Tag that commit as `v<version>`. Version tags cannot be moved or deleted.
