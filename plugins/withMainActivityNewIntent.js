const { withFinalizedMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '// @musclog main-activity-new-intent';

function addNewIntent(contents) {
  if (contents.includes(MARKER)) {
    return contents;
  }

  const importAnchor = '\nimport android.os.Build\n';
  const methodAnchor = '    super.onCreate(null)\n  }\n';
  if (!contents.includes(importAnchor) || !contents.includes(methodAnchor)) {
    throw new Error('withMainActivityNewIntent: could not find the MainActivity anchors');
  }

  const withImport = contents.replace(
    importAnchor,
    '\nimport android.content.Intent\nimport android.os.Build\n'
  );

  return withImport.replace(
    methodAnchor,
    `${methodAnchor}\n  ${MARKER}\n  override fun onNewIntent(intent: Intent) {\n    if (reactDelegate?.currentReactContext == null) {\n      setIntent(intent)\n    }\n    super.onNewIntent(intent)\n  }\n`
  );
}

module.exports = function withMainActivityNewIntent(config) {
  return withFinalizedMod(config, [
    'android',
    (mod) => {
      const target = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/java',
        ...mod.android.package.split('.'),
        'MainActivity.kt'
      );
      fs.writeFileSync(target, addNewIntent(fs.readFileSync(target, 'utf8')));

      return mod;
    },
  ]);
};

module.exports.addNewIntent = addNewIntent;
