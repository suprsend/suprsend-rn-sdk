const path = require('path');
const { getConfig } = require('react-native-builder-bob/babel-config');
const pkg = require('../package.json');

const root = path.resolve(__dirname, '..');

module.exports = getConfig(
  {
    presets: ['module:@react-native/babel-preset'],
    plugins: [
      // Makes the values in .env importable from '@env' (see src/env.d.ts).
      [
        'module:react-native-dotenv',
        {
          moduleName: '@env',
          path: path.resolve(__dirname, '.env'),
          allowUndefined: true,
          quiet: true,
        },
      ],
    ],
  },
  { root, pkg }
);
