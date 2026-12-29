// Загрузчик для тестов: учит Node понимать исходники приложения как есть.
//  - JSON-импорты без import attributes (constants.js, data.js и т.п.);
//  - JSX в cover.jsx (sucrase, автоматический рантайм react/jsx-runtime);
//  - ?test-exports=a,b — дописать экспорт внутренних функций модуля ради теста
//    (код приложения при этом не меняется).
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transform } from 'sucrase';

const ROOT = new URL('../', import.meta.url).href;

registerHooks({
  load(url, context, nextLoad) {
    if (!url.startsWith(ROOT)) return nextLoad(url, context);
    const u = new URL(url);
    const path = decodeURIComponent(u.pathname);

    if (path.endsWith('.json')) {
      const json = readFileSync(fileURLToPath(u), 'utf8');
      return { format: 'module', source: `export default ${json};`, shortCircuit: true };
    }

    if (path.endsWith('.jsx')) {
      const code = readFileSync(fileURLToPath(u), 'utf8');
      const out = transform(code, {
        transforms: ['jsx'],
        jsxRuntime: 'automatic',
        filePath: path,
      });
      return { format: 'module', source: out.code, shortCircuit: true };
    }

    const extra = u.searchParams.get('test-exports');
    if (extra) {
      const code = readFileSync(fileURLToPath(u), 'utf8');
      return { format: 'module', source: `${code}\nexport { ${extra} };\n`, shortCircuit: true };
    }

    return nextLoad(url, context);
  },
});
