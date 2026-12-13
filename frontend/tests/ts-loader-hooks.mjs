import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function resolveFileWithExtensions(candidatePath) {
  const tryOrder = [
    candidatePath,
    `${candidatePath}.ts`,
    `${candidatePath}.tsx`,
    `${candidatePath}.js`,
    `${candidatePath}.mjs`,
    path.join(candidatePath, "index.ts"),
    path.join(candidatePath, "index.tsx"),
    path.join(candidatePath, "index.js"),
  ];

  for (const target of tryOrder) {
    if (fs.existsSync(target) && fs.statSync(target).isFile()) {
      return pathToFileURL(target).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/link") {
    return {
      shortCircuit: true,
      url: pathToFileURL(
        path.join(ROOT_DIR, "tests", "mocks", "next-link.tsx"),
      ).href,
    };
  }

  if (specifier === "next/navigation") {
    return {
      shortCircuit: true,
      url: pathToFileURL(
        path.join(ROOT_DIR, "tests", "mocks", "next-navigation.ts"),
      ).href,
    };
  }

  if (specifier === "next/image") {
    return {
      shortCircuit: true,
      url: pathToFileURL(
        path.join(ROOT_DIR, "tests", "mocks", "next-image.tsx"),
      ).href,
    };
  }

  if (specifier.startsWith("@/")) {
    const resolved = resolveFileWithExtensions(
      path.join(ROOT_DIR, specifier.slice(2)),
    );
    if (resolved) {
      return { shortCircuit: true, url: resolved };
    }
  }

  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL
  ) {
    const parentFile = fileURLToPath(context.parentURL);
    const parentDir = path.dirname(parentFile);
    if (!parentFile.includes(`${path.sep}node_modules${path.sep}`)) {
      const resolved = resolveFileWithExtensions(
        path.resolve(parentDir, specifier),
      );
      if (resolved) {
        return { shortCircuit: true, url: resolved };
      }
    }
  }

  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (
    url.startsWith("file://") &&
    !url.includes("/node_modules/") &&
    (url.endsWith(".ts") || url.endsWith(".tsx"))
  ) {
    const filename = fileURLToPath(url);
    const source = await fs.promises.readFile(filename, "utf8");
    const transpiled = ts.transpileModule(source, {
      fileName: filename,
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
        isolatedModules: true,
      },
    });
    return {
      format: "module",
      shortCircuit: true,
      source: transpiled.outputText,
    };
  }

  return nextLoad(url, context);
}
