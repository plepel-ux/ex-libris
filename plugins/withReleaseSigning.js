/**
 * Config plugin: wires the release keystore into android/app/build.gradle on every prebuild.
 * Keystore path and passwords are read from Gradle properties (e.g. ~/.gradle/gradle.properties),
 * so no secret is ever stored in this repository:
 *   EXLIBRIS_STORE_FILE, EXLIBRIS_STORE_PASSWORD, EXLIBRIS_KEY_ALIAS, EXLIBRIS_KEY_PASSWORD
 * Without these properties the release build fails loudly instead of silently using the debug key.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// exlibris-release-signing';

const SIGNING_BLOCK = `
        release { ${MARKER}
            if (!project.hasProperty('EXLIBRIS_STORE_FILE')) {
                throw new GradleException("Release-Signierung fehlt: EXLIBRIS_STORE_FILE in ~/.gradle/gradle.properties setzen (siehe README).")
            }
            storeFile file(EXLIBRIS_STORE_FILE)
            storePassword EXLIBRIS_STORE_PASSWORD
            keyAlias EXLIBRIS_KEY_ALIAS
            keyPassword EXLIBRIS_KEY_PASSWORD
        }`;

function applySigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;
  // 1) add a release signing config next to the debug one
  gradle = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING_BLOCK}`);
  // 2) make the release build type use it (template uses signingConfigs.debug)
  gradle = gradle.replace(
    /(release\s*\{[^}]*?)signingConfig\s+signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release'
  );
  if (!gradle.includes('signingConfig signingConfigs.release')) {
    throw new Error('withReleaseSigning: could not patch release buildType in build.gradle');
  }
  return gradle;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = applySigning(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.applySigning = applySigning;
