import { relative, resolve, sep } from "node:path";
import ts from "typescript";

function onlyTypes(bindings) {
  return (
    bindings?.elements?.length > 0 &&
    bindings.elements.every((item) => item.isTypeOnly)
  );
}

function collectImports(node, add) {
  if (ts.isImportDeclaration(node)) {
    const clause = node.importClause;
    add(
      node.moduleSpecifier,
      clause?.isTypeOnly || (!clause?.name && onlyTypes(clause?.namedBindings)),
    );
  } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
    add(node.moduleSpecifier, node.isTypeOnly || onlyTypes(node.exportClause));
  } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    add(node.argument.literal, true);
  } else if (
    ts.isImportEqualsDeclaration(node) &&
    ts.isExternalModuleReference(node.moduleReference)
  ) {
    add(node.moduleReference.expression, node.isTypeOnly);
  } else if (
    ts.isCallExpression(node) &&
    (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === "require"))
  ) {
    add(node.arguments[0], false);
  }
  ts.forEachChild(node, (child) => collectImports(child, add));
}

function directives(file) {
  const values = new Set();
  for (const statement of file.statements) {
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isStringLiteral(statement.expression)
    )
      break;
    values.add(statement.expression.text);
  }
  return values;
}

export function sourceGraph(root = process.cwd()) {
  const src = resolve(root, "src");
  const config = ts.readConfigFile(
    resolve(root, "tsconfig.json"),
    ts.sys.readFile,
  );
  if (config.error) throw new Error(config.error.messageText);
  const { options, errors } = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    root,
  );
  if (errors.length) throw new Error(errors[0].messageText);

  const localPath = (file) => relative(src, file).split(sep).join("/");
  const graph = new Map();
  for (const path of ts.sys.readDirectory(src, [
    ".ts",
    ".tsx",
    ".mts",
    ".cts",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
  ])) {
    const name = localPath(path);
    if (
      /\.test\.[cm]?[jt]sx?$/.test(name) ||
      name === "lib/templates/pdf-fixtures.ts"
    )
      continue;
    const file = ts.createSourceFile(
      path,
      ts.sys.readFile(path),
      ts.ScriptTarget.Latest,
    );
    const imports = new Map();
    const markers = new Set();
    collectImports(file, (literal, typeOnly) => {
      if (!literal || !ts.isStringLiteralLike(literal)) return;
      const specifier = literal.text;
      if (
        !typeOnly &&
        (["server-only", "client-only", "next/headers"].includes(specifier) ||
          specifier.startsWith("node:"))
      ) {
        markers.add(specifier);
      }
      if (!specifier.startsWith(".") && !specifier.startsWith("@/")) return;
      if (specifier.endsWith(".css")) return;
      const { resolvedModule } = ts.resolveModuleName(
        specifier,
        path,
        options,
        ts.sys,
      );
      if (!resolvedModule)
        throw new Error("Unresolved dependency: " + name + " -> " + specifier);
      const target = localPath(resolvedModule.resolvedFileName);
      // One value use makes the pair reachable at runtime, even alongside type imports.
      imports.set(target, Boolean(typeOnly) && imports.get(target) !== false);
    });
    graph.set(name, { imports, markers, directives: directives(file) });
  }
  if (!graph.size) throw new Error("No source files found under src");
  return graph;
}
