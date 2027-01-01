// The loader half of scripts/lib/site-modules.mjs. Runs on Node's hooks thread.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

let root = process.cwd();
export function initialize(data) { root = data.root; }

const isFile = p => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.mjs', '.json', '/index.ts', '/index.js'];

export async function resolve(specifier, context, next) {
  let base = null;
  if (specifier.startsWith('@/')) base = path.join(root, specifier.slice(2));
  else if (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith('file:')) {
    base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  }
  if (base) {
    const hit = EXTENSIONS.map(e => base + e).find(isFile);
    if (hit) {
      const url = pathToFileURL(hit).href;
      return hit.endsWith('.json') && context.conditions?.includes('import')
        ? { url: `${url}?module`, shortCircuit: true }
        : { url, shortCircuit: true };
    }
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url.endsWith('.json?module')) {
    const file = fileURLToPath(url.slice(0, -'?module'.length));
    return {
      format: 'module',
      shortCircuit: true,
      source: `import fs from 'node:fs'; export default JSON.parse(fs.readFileSync(${JSON.stringify(file)}, 'utf8'));`,
    };
  }
  if (url.startsWith('file:') && /\.tsx?$/.test(url)) {
    const { outputText } = ts.transpileModule(fs.readFileSync(fileURLToPath(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    });
    return { format: 'module', shortCircuit: true, source: outputText };
  }
  return next(url, context);
}
