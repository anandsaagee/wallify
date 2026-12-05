const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const cache = new Map();

/**
 * Transpiles and evaluates a local TypeScript module in Node so CommonJS and ESM
 * build/feed scripts share the exact runtime logic from src/.
 */
function loadTsModule(filePath) {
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
      for (const ext of ['', '.ts', '.tsx', '.js', '.cjs']) {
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

module.exports = { loadTsModule };
