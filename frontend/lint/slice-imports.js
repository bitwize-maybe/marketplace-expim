import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url));
const layers = ['shared', 'entities', 'features', 'widgets', 'pages', 'app'];
const location = file => relative(sourceRoot, file).split(sep);

export const sliceImports = {
  meta: { type: 'problem', schema: [], messages: {
    direction: 'Import only from lower layers or from within this slice.',
    publicApi: 'Import this slice through its public index.',
  } },
  create(context) {
    const [layer, slice] = location(context.filename);
    function check(node) {
      const specifier = node.source?.value;
      if (typeof specifier !== 'string') return;
      let file;
      if (specifier.startsWith('.')) file = resolve(dirname(context.filename), specifier);
      else if (specifier.startsWith('/src/')) file = resolve(sourceRoot, specifier.slice(5));
      else return;

      const [targetLayer, targetSlice, ...internal] = location(file);
      if (layer === targetLayer && (layer === 'app' || slice === targetSlice)) return;
      const sharedSegments = layer === 'shared' && targetLayer === 'shared';
      if (!layers.includes(targetLayer) || (!sharedSegments && layers.indexOf(targetLayer) >= layers.indexOf(layer))) {
        context.report({ node, messageId: 'direction' });
      } else if (!targetSlice || internal.length > 0) {
        context.report({ node, messageId: 'publicApi' });
      }
    }
    return { ImportDeclaration: check, ExportNamedDeclaration: check, ExportAllDeclaration: check, ImportExpression: check };
  },
};
