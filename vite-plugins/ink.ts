import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Compiler, CompilerOptions } from 'inkjs/full';
import type { IFileHandler } from 'inkjs/compiler/IFileHandler';
import type { Plugin } from 'vite';

/** Valores de ErrorType en inkjs (engine/Error): 1 = advertencia, 2 = error. */
const INK_WARNING = 1;
const INK_ERROR = 2;

export interface InkCompileResult {
  readonly json: string;
  readonly warnings: readonly string[];
}

export class InkCompileError extends Error {
  override name = 'InkCompileError';
}

/** Resuelve los INCLUDE del guion solo dentro de su propia carpeta (sin salir con ../). */
function storyFileHandler(rootDir: string): IFileHandler {
  const root = path.resolve(rootDir);
  return {
    ResolveInkFilename: (filename) => {
      const resolved = path.resolve(root, filename);
      if (resolved !== root && !resolved.startsWith(root + path.sep)) {
        throw new InkCompileError(`INCLUDE fuera de la carpeta del guion: ${filename}`);
      }
      return resolved;
    },
    LoadInkFileContents: (filename) => readFileSync(filename, 'utf8'),
  };
}

/**
 * Compila un guion ink a JSON con el mismo motor (inkjs) que lo ejecuta en el juego.
 * `filePath` sirve para los mensajes de error y para resolver INCLUDE relativos.
 */
export function compileInk(source: string, filePath: string): InkCompileResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fileName = path.basename(filePath);
  const options = new CompilerOptions(
    fileName,
    [],
    false,
    (message, type) => {
      if (type === INK_ERROR) errors.push(message);
      else if (type === INK_WARNING) warnings.push(message);
    },
    storyFileHandler(path.dirname(path.resolve(filePath))),
  );
  let json: string | void | undefined;
  try {
    json = new Compiler(source, options).Compile()?.ToJson();
  } catch (cause) {
    // El compilador informa los errores al manejador y luego lanza un error genérico.
    if (errors.length === 0) throw cause;
  }
  if (errors.length > 0 || typeof json !== 'string') {
    throw new InkCompileError(`No se pudo compilar ${fileName}:\n${errors.join('\n')}`);
  }
  return { json, warnings };
}

/** Permite `import story from '../story/archivo.ink'`: el guion llega compilado al bundle. */
export function inkPlugin(): Plugin {
  return {
    name: 'tdn-ink',
    enforce: 'pre',
    transform(source, id) {
      if (!id.endsWith('.ink')) return null;
      const { json, warnings } = compileInk(source, id);
      for (const warning of warnings) this.warn(warning);
      return { code: `export default ${JSON.stringify(json)};`, map: null };
    },
  };
}
