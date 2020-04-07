import fs from 'fs';
import path from 'path';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import replace from '@rollup/plugin-replace';
import babel from 'rollup-plugin-babel';

const cssChunks = new Map();

function collectCssPlugin(emitAssets = false) {
  return {
    name: 'collect-scoped-css',
    transform(code, id) {
      if (!id.endsWith('.css')) {
        return null;
      }
      cssChunks.set(id, code);
      return {
        code: 'export default "";',
        map: { mappings: '' }
      };
    },
    generateBundle() {
      if (!emitAssets) {
        return;
      }
      const combinedCss = Array.from(cssChunks.values()).join('\n');
      this.emitFile({
        type: 'asset',
        fileName: 'styles.css',
        source: combinedCss
      });
      const htmlPath = path.resolve(__dirname, 'container/public/index.html');
      this.emitFile({
        type: 'asset',
        fileName: 'index.html',
        source: fs.readFileSync(htmlPath, 'utf8')
      });
    }
  };
}

function createBundleConfig(input, outputName, globalName, emitAssets = false) {
  return {
    input,
    output: {
      file: `dist/${outputName}.js`,
      format: 'iife',
      name: globalName,
      exports: 'named',
      sourcemap: false
    },
    plugins: [
      collectCssPlugin(emitAssets),
      replace({
        preventAssignment: true,
        'process.env.NODE_ENV': JSON.stringify('production')
      }),
      resolve({
        extensions: ['.js', '.jsx']
      }),
      babel({
        exclude: 'node_modules/**',
        presets: [
          [
            '@babel/preset-env',
            {
              modules: false,
              targets: { browsers: ['>0.25%', 'not dead', 'not ie 11'] }
            }
          ],
          '@babel/preset-react'
        ]
      }),
      commonjs({
        namedExports: {
          'node_modules/react/index.js': [
            'Component',
            'Fragment',
            'createElement',
            'useEffect',
            'useState'
          ],
          'node_modules/react-dom/index.js': ['render', 'unmountComponentAtNode']
        }
      })
    ]
  };
}

export default [
  createBundleConfig('apps/header/src/index.js', 'header', 'MicroAppHeader'),
  createBundleConfig('apps/catalog/src/index.js', 'catalog', 'MicroAppCatalog'),
  createBundleConfig('apps/orders/src/index.js', 'orders', 'MicroAppOrders'),
  createBundleConfig('container/src/index.js', 'container', 'MicroAppContainer', true)
];
