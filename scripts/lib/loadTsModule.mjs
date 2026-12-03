import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const cache = new Map();

/**
 * Transpiles and evaluates a local TypeScript module in Node so build scripts
 * share the exact runtime logic from src/ without duplicating regexes or helpers.
 */
export function loadTsModule(filePath) {
  const absPath = path.resolve(filePath);
  if (cache.has(absPath)) {
    return cache.get(absPath);
  }

  const source = fs.readFileSync(absPath, 'utf-8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  cache.set(absPath, mod.exports);

  const dir = path.dirname(absPath);
  const localRequire = (specifier) => {
    if (specifier.startsWith('.')) {
      const candidate = path.resolve(dir, specifier);
      for (const ext of ['', '.ts', '.tsx', '.js', '.mjs']) {
        const withExt = `${candidate}${ext}`;
        if (fs.existsSync(withExt) && fs.statSync(withExt).isFile()) {
          if (withExt.endsWith('.ts') || withExt.endsWith('.tsx')) {
            return loadTsModule(withExt);
          }
          return require(withExt);
        }
      }
    }
    return require(specifier);
  };

  const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', outputText);
  fn(mod.exports, localRequire, mod, absPath, dir);
  cache.set(absPath, mod.exports);
  return mod.exports;
}
