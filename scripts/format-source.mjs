/** Format JS/TS source with the pinned TypeScript compiler already installed.
 * Never edits canonical data, release bytes, generated assets, lockfiles or docs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
// Keep the host lookup independent of host OS for Windows regression tests.
export function tenruslFormatPath(name, base, pathApi = path, caseSensitive = ts.sys.useCaseSensitiveFileNames) {
  const value = pathApi.resolve(base, name).replace(/\\/g, '/');
  return caseSensitive ? value : value.toLowerCase();
}
// TypeScript canonicalizes filenames to forward slashes, including on Windows.
const root = fileURLToPath(new URL('../', import.meta.url));
const normalize = name => tenruslFormatPath(name, root);
function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some(x => x !== '--check')) throw Error('Usage: npm run format [-- --check]');
  const check = args.includes('--check');
  const files = ['vitest.config.ts'];
  function walk(dir) {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isSymbolicLink()) throw Error(`Unsafe source entry: ${rel}`);
      if (entry.isDirectory()) { if (!['node_modules', '__pycache__', 'dist', 'coverage'].includes(entry.name)) walk(rel); continue; }
      if (entry.isFile() && /\.(?:[cm]?[jt]s)$/.test(rel) && rel !== 'src/core/frontend-inventory.ts') files.push(rel);
    }
  }
  for (const dir of ['src', 'adapters', 'scripts', 'tests', 'frontend/assets/js']) walk(dir);
  const settings = { indentSize: 2, tabSize: 2, convertTabsToSpaces: true, newLineCharacter: '\n', insertSpaceAfterCommaDelimiter: true, insertSpaceAfterSemicolonInForStatements: true, insertSpaceBeforeAndAfterBinaryOperators: true, insertSpaceAfterKeywordsInControlFlowStatements: true, insertSpaceAfterOpeningAndBeforeClosingNonemptyBraces: true, placeOpenBraceOnNewLineForFunctions: false, placeOpenBraceOnNewLineForControlBlocks: false, semicolons: ts.SemicolonPreference.Ignore };
  const pending = [];
  let changed = 0;
  for (const rel of files.sort()) {
    const file = path.join(root, rel), stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) throw Error(`Unsafe source file: ${rel}`);
    const text = fs.readFileSync(file, 'utf8');
    // TypeScript formatting can require a second pass for indentation after a
    // whitespace edit. Compute a fixed point before touching the real file.
    let next = text, stable = false;
    for (let pass = 0; pass < 5; pass++) {
      const snapshot = next;
      const scriptName = file.replace(/\\/g, '/');
      const canonicalName = normalize(scriptName);
      const host = { getCompilationSettings: () => ({ allowJs: true, noLib: true, target: ts.ScriptTarget.Latest }), getScriptFileNames: () => [scriptName], getScriptVersion: () => '0', getScriptSnapshot: name => normalize(name) === canonicalName ? ts.ScriptSnapshot.fromString(snapshot) : undefined, getCurrentDirectory: () => root.replace(/\\/g, '/'), getDefaultLibFileName: () => '', useCaseSensitiveFileNames: () => ts.sys.useCaseSensitiveFileNames, fileExists: ts.sys.fileExists, readFile: ts.sys.readFile };
      const service = ts.createLanguageService(host);
      try {
        const errors = service.getSyntacticDiagnostics(scriptName); if (errors.length) throw Error(`Syntax error before formatting: ${rel}`);
        const edits = service.getFormattingEditsForDocument(scriptName, settings).sort((a, b) => b.span.start - a.span.start);
        for (const edit of edits) next = next.slice(0, edit.span.start) + edit.newText + next.slice(edit.span.start + edit.span.length);
      } finally { service.dispose(); }
      if (next === snapshot) { stable = true; break; }
    }
    if (!stable) throw Error(`Formatter did not converge: ${rel}`);
    if (next !== text) { changed++; if (!check) pending.push({ file, next }); }
  }
  // Complete validation before writing any file.
  for (const { file, next } of pending) fs.writeFileSync(file, next, 'utf8');
  console.log(`TenRusl ${check ? 'format check' : 'format'}: ${files.length} JS/TS source files; ${changed} ${check ? 'need formatting' : 'formatted'}`);
  if (check && changed) process.exitCode = 1;
}
if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) main();
