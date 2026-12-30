import * as vscode from 'vscode';
import { ageInDays, blame, blockMarks, dustLevel, LineInfo } from './blame';

const OPACITIES = ['0.8', '0.65', '0.5', '0.38'];
const DEFAULT_THRESHOLDS = [180, 365, 730, 1095];
const EDIT_DELAY_MS = 600;

interface Measurement {
  version: number;
  lines: LineInfo[];
}

export function activate(context: vscode.ExtensionContext): void {
  const gutter = (name: string) => {
    const icon = (theme: string) => ({
      gutterIconPath: vscode.Uri.joinPath(context.extensionUri, 'media', `${name}-${theme}.svg`),
      gutterIconSize: 'contain',
    });
    return vscode.window.createTextEditorDecorationType({ dark: icon('oscuro'), light: icon('claro') });
  };
  const fades = OPACITIES.map((opacity) => vscode.window.createTextEditorDecorationType({ opacity }));
  const icons = OPACITIES.map((_, i) => gutter(`nivel-${i + 1}`));
  // Es un borde y no un icono: VS Code no deja poner breakpoints con clic donde hay un icono en el margen.
  const blockLine = vscode.window.createTextEditorDecorationType({
    isWholeLine: true,
    borderStyle: 'solid',
    borderWidth: '0 0 0 2px',
    borderColor: new vscode.ThemeColor('editorLineNumber.foreground'),
  });
  const details = vscode.window.createTextEditorDecorationType({});
  const decorations = [...fades, ...icons, blockLine, details];
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 90);
  status.command = 'gitDusted.goToOldest';

  const measurements = new Map<string, Measurement>();
  const running = new Map<string, AbortController>();
  const timers = new Map<string, NodeJS.Timeout>();
  let warnedAboutGit = false;

  const config = () => vscode.workspace.getConfiguration('gitDusted');
  const thresholds = () => {
    const value = config().get<number[]>('thresholdDays');
    const valid = Array.isArray(value) && value.length === OPACITIES.length && value.every(Number.isFinite);
    return valid ? [...value].sort((a, b) => a - b) : DEFAULT_THRESHOLDS;
  };

  function clear(editor: vscode.TextEditor): void {
    for (const type of decorations) {
      editor.setDecorations(type, []);
    }
  }

  function currentMeasurement(document: vscode.TextDocument): Measurement | undefined {
    const found = measurements.get(document.uri.toString());
    return found?.version === document.version ? found : undefined;
  }

  function render(editor: vscode.TextEditor): void {
    const { document } = editor;
    const measurement = currentMeasurement(document);
    if (!measurement || !config().get('enabled')) {
      return;
    }

    const now = Date.now();
    const limits = thresholds();
    const lit = new Set<number>();
    if (config().get('flashlight')) {
      for (const { start, end } of editor.selections) {
        for (let i = start.line; i <= end.line; i++) {
          lit.add(i);
        }
      }
    }

    const faded: vscode.Range[][] = fades.map(() => []);
    const hovers: vscode.DecorationOptions[] = [];
    const levels: (number | undefined)[] = [];
    const count = Math.min(document.lineCount, measurement.lines.length);
    for (let i = 0; i < count; i++) {
      const info = measurement.lines[i];
      const textLine = document.lineAt(i);
      if (!info || textLine.isEmptyOrWhitespace) {
        levels.push(undefined);
        continue;
      }
      const days = ageInDays(info, now);
      const level = dustLevel(days, limits);
      levels.push(level);
      if (level > 0) {
        hovers.push({ range: textLine.range, hoverMessage: describe(info, days) });
        if (!lit.has(i)) {
          faded[level - 1].push(textLine.range);
        }
      }
    }

    const { starts, rest } = config().get('icons') ? blockMarks(levels) : { starts: [], rest: [] };
    const lineStart = (line: number) => new vscode.Range(line, 0, line, 0);
    const fade = config().get('fade');
    fades.forEach((type, i) => editor.setDecorations(type, fade ? faded[i] : []));
    icons.forEach((type, i) => editor.setDecorations(type, starts.filter((s) => s.level === i + 1).map((s) => lineStart(s.line))));
    editor.setDecorations(blockLine, rest.map(lineStart));
    editor.setDecorations(details, hovers);
  }

  function updateStatus(): void {
    const document = vscode.window.activeTextEditor?.document;
    const measurement = document && currentMeasurement(document);
    if (!measurement || !config().get('enabled')) {
      status.hide();
      return;
    }
    const now = Date.now();
    const limits = thresholds();
    const lines = measurement.lines.filter((l, i) => l && i < document.lineCount && !document.lineAt(i).isEmptyOrWhitespace);
    const dusty = lines.filter((l) => dustLevel(ageInDays(l, now), limits) > 0).length;
    const percent = lines.length ? Math.round((dusty / lines.length) * 100) : 0;
    status.text = vscode.l10n.t('🕸️ {0}% dust', percent);
    status.tooltip = vscode.l10n.t('{0} of {1} lines are dusty. Click to go to the oldest.', dusty, lines.length);
    status.show();
  }

  function renderAll(document: vscode.TextDocument): void {
    vscode.window.visibleTextEditors.filter((e) => e.document === document).forEach(render);
    updateStatus();
  }

  async function measure(document: vscode.TextDocument): Promise<void> {
    if (document.uri.scheme !== 'file' || !config().get('enabled')) {
      return;
    }
    if (currentMeasurement(document)) {
      renderAll(document);
      return;
    }
    const key = document.uri.toString();
    running.get(key)?.abort();
    const controller = new AbortController();
    running.set(key, controller);
    const version = document.version;
    try {
      const contents = document.isDirty ? await unsavedText(document) : undefined;
      const lines = await blame(document.uri.fsPath, contents, controller.signal);
      if (controller.signal.aborted || document.isClosed || document.version !== version) {
        return;
      }
      measurements.set(key, { version, lines });
      renderAll(document);
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      // Lo normal aquí: el archivo no está en git. Se queda sin polvo.
      measurements.delete(key);
      vscode.window.visibleTextEditors.filter((e) => e.document === document).forEach(clear);
      updateStatus();
      if ((error as NodeJS.ErrnoException).code === 'ENOENT' && !warnedAboutGit) {
        warnedAboutGit = true;
        void vscode.window.showWarningMessage(vscode.l10n.t('Git Dusted could not run git. Check that it is in your PATH.'));
      }
    } finally {
      if (running.get(key) === controller) {
        running.delete(key);
      }
    }
  }

  function measureVisible(): void {
    new Set(vscode.window.visibleTextEditors.map((e) => e.document)).forEach((d) => void measure(d));
    updateStatus();
  }

  function forget(document: vscode.TextDocument): void {
    const key = document.uri.toString();
    clearTimeout(timers.get(key));
    timers.delete(key);
    running.get(key)?.abort();
    measurements.delete(key);
  }

  context.subscriptions.push(
    ...decorations,
    status,
    { dispose: () => {
      timers.forEach((t) => clearTimeout(t));
      running.forEach((c) => c.abort());
    } },
    vscode.window.onDidChangeVisibleTextEditors(measureVisible),
    vscode.window.onDidChangeActiveTextEditor(updateStatus),
    vscode.window.onDidChangeTextEditorSelection((e) => {
      // El cursor solo cambia algo cuando la linterna quita la opacidad.
      if (config().get('fade') && config().get('flashlight')) {
        render(e.textEditor);
      }
    }),
    vscode.workspace.onDidCloseTextDocument(forget),
    vscode.workspace.onDidChangeTextDocument(({ document, contentChanges }) => {
      if (!contentChanges.length || !vscode.window.visibleTextEditors.some((e) => e.document === document)) {
        return;
      }
      const key = document.uri.toString();
      clearTimeout(timers.get(key));
      timers.set(key, setTimeout(() => {
        timers.delete(key);
        void measure(document);
      }, EDIT_DELAY_MS));
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('gitDusted')) {
        if (!config().get('enabled')) {
          vscode.window.visibleTextEditors.forEach(clear);
        }
        measureVisible();
      }
    }),
    vscode.commands.registerCommand('gitDusted.toggle', () =>
      config().update('enabled', !config().get('enabled'), vscode.ConfigurationTarget.Global)),
    vscode.commands.registerCommand('gitDusted.refresh', () => {
      measurements.clear();
      measureVisible();
    }),
    vscode.commands.registerCommand('gitDusted.goToOldest', () => {
      const editor = vscode.window.activeTextEditor;
      const lines = editor && currentMeasurement(editor.document)?.lines;
      if (!editor || !lines) {
        void vscode.window.showInformationMessage(vscode.l10n.t('There is no dust to measure in this file.'));
        return;
      }
      let oldest = -1;
      lines.forEach((line, i) => {
        if (i < editor.document.lineCount && !line.uncommitted && !editor.document.lineAt(i).isEmptyOrWhitespace
          && (oldest < 0 || line.time < lines[oldest].time)) {
          oldest = i;
        }
      });
      if (oldest >= 0) {
        const position = new vscode.Position(oldest, 0);
        editor.selection = new vscode.Selection(position, position);
        editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
      }
    }),
  );

  measureVisible();
}

/** VS Code quita el BOM de getText(); sin él, git creería que cambió la primera línea. */
async function unsavedText(document: vscode.TextDocument): Promise<string> {
  const disk = await vscode.workspace.fs.readFile(document.uri);
  const hasBom = disk[0] === 0xef && disk[1] === 0xbb && disk[2] === 0xbf;
  return (hasBom ? '\uFEFF' : '') + document.getText();
}

function describe(info: LineInfo, days: number): vscode.MarkdownString {
  const age = days >= 365
    ? vscode.l10n.t('{0} years', (days / 365).toLocaleString(vscode.env.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }))
    : vscode.l10n.t('{0} days', days);
  const date = new Date(info.time * 1000).toLocaleDateString(vscode.env.language, { dateStyle: 'medium' });
  // appendText escapa el contenido: autor y mensaje vienen del repositorio.
  return new vscode.MarkdownString()
    .appendText(`${vscode.l10n.t('🕸️ Nobody has touched this line in {0}', age)}\n`)
    .appendText(`${info.author}, ${date} (${info.commit.slice(0, 8)})\n`)
    .appendText(info.summary);
}
