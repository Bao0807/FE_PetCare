// Compare apiRequest calls to a local Spring OpenAPI export without making any API calls.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { API_ENDPOINTS } from '../src/common/constants/apiEndpoints.ts';

if (!process.argv[2]) throw new Error('Usage: node scripts/check-api.mjs openapi.json');
const { paths } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const normalize = value => value.replace(/\{[^}]*\}/g, '{}');
const server = new Set(Object.entries(paths).flatMap(([url, operations]) =>
  Object.keys(operations).map(method => method.toUpperCase() + ' ' + normalize(url))));
const client = new Set();
const src = path.resolve(import.meta.dirname, '../src');

for (const file of fs.readdirSync(src, { recursive: true }).filter(f => /\.tsx?$/.test(f))) {
  const text = fs.readFileSync(path.join(src, file), 'utf8');
  if (!text.includes('apiRequest')) continue;
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const constants = new Map();
  // Resolve literal pieces of the URL. A runtime ID or slug is one path segment.
  function resolve(node, flags) {
    if (ts.isParenthesizedExpression(node)) return resolve(node.expression, flags);
    if (ts.isConditionalExpression(node))
      return resolve(flags[node.condition.getText()] ? node.whenTrue : node.whenFalse, flags);
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken)
      return resolve(node.left, flags) + resolve(node.right, flags);
    if (ts.isTemplateExpression(node))
      return node.head.text + node.templateSpans.map(span =>
        resolve(span.expression, flags) + span.literal.text).join('');
    const name = (ts.isCallExpression(node) ? node.expression : node).getText();
    if (name.startsWith('API_ENDPOINTS.')) {
      const [, group, key] = name.split('.');
      const entry = API_ENDPOINTS[group][key];
      return typeof entry === 'function' ? entry('{}') : entry;
    }
    if (constants.has(name)) return resolve(constants.get(name), flags);
    if (name === 'searchParams') return '?';
    if (name === 'path' && file.endsWith('supportChatApi.ts'))
      return resolve(constants.get(flags.staff ? 'SUPPORT_INBOX' : 'CUSTOMER_CHAT'), flags) +
        (flags.staff ? '/{}' : '');
    return '{}';
  }

  function check(call) {
    const [url, options] = call.arguments;
    // Reuse the same branch for a conditional path and its corresponding HTTP method.
    const conditions = new Set();
    function collect(n) {
      if (ts.isConditionalExpression(n)) conditions.add(n.condition.getText());
      ts.forEachChild(n, collect);
    }
    collect(url);
    if (options && ts.isConditionalExpression(options)) conditions.add(options.condition.getText());
    const method = options?.properties?.find(p => p.name?.getText() === 'method');
    if (method?.initializer) collect(method.initializer);
    const isAssignment = url.getText().includes("'/assignment'");
    if (file.endsWith('supportChatApi.ts') && /^path\b/.test(url.getText())) {
      conditions.add('staff');
    }
    for (const flags of [...conditions].reduce((variants, key) =>
      variants.flatMap(v => [{ ...v, [key]: false }, { ...v, [key]: true }]), [{}])) {
      // changeAssignment is called by the support inbox only.
      if (isAssignment && flags.staff === false) continue;
      let opts = options;
      if (opts && ts.isConditionalExpression(opts))
        opts = flags[opts.condition.getText()] ? opts.whenTrue : opts.whenFalse;
      const field = opts?.properties?.find(p => p.name?.getText() === 'method');
      const method = field ? resolve(field.initializer, flags) : 'GET';
      const endpoint = resolve(url, flags).split('?')[0];
      const key = method + ' /api' + normalize(endpoint);
      client.add(key);
      if (!server.has(key)) {
        console.error(file, tree.getLineAndCharacterOfPosition(call.getStart()).line + 1, key);
        process.exitCode = 1;
      }
    }
  }

  function visit(node) {
    if (ts.isVariableStatement(node) && node.parent === tree)
      for (const d of node.declarationList.declarations)
        if (d.initializer) constants.set(d.name.getText(), d.initializer);
    if (ts.isCallExpression(node) && node.expression.getText() === 'apiRequest') check(node);
    ts.forEachChild(node, visit);
  }
  visit(tree);
}
if (!client.size) throw new Error('No apiRequest calls found');
console.log(client.size, 'apiRequest method/path pairs checked');
console.log('Outside apiRequest:', [...server].filter(key => !client.has(key)).sort());
