// Writes dist/index.html: the whole game in one readable page, nothing shortened, for hosts that want a single file.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { join, dirname, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), done = new Map(), out = [];
const nameOf = (f) => 'm_' + f.slice(root.length + 1).replace(/\W/g, '_');
function add(file) {
  if (done.has(file)) return; done.set(file, true);
  let code = readFileSync(file, 'utf8'); const names = [];
  if (file.includes('/vendor/')) { // the 3D library, as it comes, with only its import and export lines rewritten
    code = code.replace(/import\s*\{([^}]*)\}\s*from\s*"(\.[^"]+)";?/g, (_, what, from) => { const f = resolve(dirname(file), from); add(f); return `const {${what.replace(/([\w$]+) as ([\w$]+)/g, '$1: $2')}} = ${nameOf(f)};`; });
    let out2 = ''; code = code.replace(/export\s*\{([^}]*)\}(?:\s*from\s*"(\.[^"]+)")?;?/g, (_, what, from) => { const src = from ? nameOf((add(resolve(dirname(file), from)), resolve(dirname(file), from))) : ''; out2 += what.split(',').map((w) => { const [a, b] = w.trim().split(' as '); return a ? `${b || a}: ${src ? `${src}.${a}` : a}` : ''; }).filter(Boolean).join(', ') + ', '; return ''; });
    out.push(`// ===== ${file.slice(root.length + 1)}\nconst ${nameOf(file)} = (() => {\n${code}\nreturn { ${out2} };\n})();\n`); return;
  }
  code = code.replace(/^import \* as (\w+) from '([^']+)';\n/gm, (_, name, from) => { const f = resolve(dirname(file), from); add(f); return `const ${name} = ${nameOf(f)};\n`; });
  code = code.replace(/^import \{([^}]+)\} from '([^']+)';\n/gm, (_, what, from) => { const f = resolve(dirname(file), from); add(f); return `const {${what.replace(/ as /g, ': ')}} = ${nameOf(f)};\n`; });
  code = code.replace(/^export (const|function|class) (.+)$/gm, (line, kind, rest) => {
    if (kind === 'const' && !/^\w+ = [^,]*$|^\w+ = .*[({]/.test(rest) || /^\w+ = [^,(]+, \w+ = /.test(rest)) for (const m of rest.matchAll(/(\w+) = /g)) names.push(m[1]); else names.push(rest.match(/^\w+/)[0]);
    return `${kind} ${rest}`;
  });
  if (/^(import|export) /m.test(code)) throw new Error(`left over import or export in ${file}`);
  out.push(`// ===== ${file.slice(root.length + 1)}\nconst ${nameOf(file)} = (() => {\n${code}return { ${names.join(', ')} };\n})();\n`);
}
add(join(root, 'src/app/main.js'));
let html = readFileSync(join(root, 'index.html'), 'utf8');
const put = (from, to) => { if (!html.includes(from)) throw new Error(`missing ${from}`); html = html.replace(from, () => to); };
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, ''); // the host of a single file sets its own
put('<link rel="stylesheet" href="css/game.css">', `<style>\n${readFileSync(join(root, 'css/game.css'), 'utf8')}</style>`);
put('<script type="module" src="src/app/main.js"></script>', `<script type="module">\nglobalThis.FRACTURED_ONE_FILE = true; // this copy can't reach other screens, so it points to the web page\n${out.join('\n')}</script>`);
mkdirSync(join(root, 'dist'), { recursive: true }); writeFileSync(join(root, 'dist/index.html'), html); console.log(`dist/index.html, ${(html.length / 1024).toFixed(0)} KB`);
