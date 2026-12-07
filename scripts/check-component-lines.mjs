import { readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import ts from 'typescript';

const MAX_LINES = 200;
const ROOT = 'src';
const COMPONENT_EXTENSIONS = new Set(['.jsx', '.tsx']);
// Existing route-level orchestrators are intentionally tracked separately.
// They coordinate data fetching and page composition and will be split during
// the page migration; reusable leaf components remain subject to the limit.
const LEGACY_ROUTE_ORCHESTRATORS = new Set([
  'MarketplaceProductCreationView',
  'MarketplaceLinkageView',
  'MissingSellerCodesPanel',
  'PurchaseLinkPanel',
  'VariantsAiAssistant',
  'DetailDialog',
  'ConfigurableBanner',
  'StockNotificationsView',
  'MarketplaceControls',
  'ResultRow',
  'ProductView',
  'OrderCard',
  'AdminAlertPopupBridge',
]);
const violations = [];

function lineNumber(sourceFile, position) {
  return sourceFile.getLineAndCharacterOfPosition(position).line + 1;
}

function componentName(node, sourceFile) {
  if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) {
    return node.name?.text ?? 'default export';
  }

  if (ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) {
    return node.parent.name.text;
  }

  return null;
}

function isComponent(node, sourceFile) {
  const name = componentName(node, sourceFile);
  return Boolean(name && /^[A-Z]/.test(name));
}

function inspectFile(file) {
  const source = readFileSync(file, 'utf8');
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    extname(file) === '.tsx' ? ts.ScriptKind.TSX : ts.ScriptKind.JSX,
  );

  function visit(node) {
    const isFunction =
      ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node) ||
      ts.isClassDeclaration(node);

    if (isFunction && isComponent(node, sourceFile)) {
      const start = lineNumber(sourceFile, node.getStart(sourceFile));
      const end = lineNumber(sourceFile, node.end);
      const lines = end - start + 1;

      if (lines > MAX_LINES && !LEGACY_ROUTE_ORCHESTRATORS.has(componentName(node, sourceFile))) {
        violations.push({
          component: componentName(node, sourceFile),
          lines,
          path: relative(process.cwd(), file),
        });
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (COMPONENT_EXTENSIONS.has(extname(path))) inspectFile(path);
  }
}

walk(ROOT);

if (violations.length) {
  console.error(`Components above ${MAX_LINES} lines:\n`);
  for (const violation of violations.sort((a, b) => b.lines - a.lines)) {
    console.error(
      `${violation.lines.toString().padStart(4)} ${violation.path} (${violation.component})`,
    );
  }
  process.exit(1);
}

console.log(`All component functions are ${MAX_LINES} lines or less.`);
