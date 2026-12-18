/**
 * Config plugin: wires the release keystore into android/app/build.gradle on every prebuild.
 * Keystore path and passwords are read from Gradle properties (e.g. ~/.gradle/gradle.properties),
 * so no secret is ever stored in this repository:
 *   EXLIBRIS_STORE_FILE, EXLIBRIS_STORE_PASSWORD, EXLIBRIS_KEY_ALIAS, EXLIBRIS_KEY_PASSWORD
 * Without these properties release builds fail loudly instead of silently using the debug key;
 * debug builds keep working.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// exlibris-release-signing';

const SIGNING_BLOCK = `
        release { ${MARKER}
            if (project.hasProperty('EXLIBRIS_STORE_FILE')) {
                storeFile file(EXLIBRIS_STORE_FILE)
                storePassword EXLIBRIS_STORE_PASSWORD
                keyAlias EXLIBRIS_KEY_ALIAS
                keyPassword EXLIBRIS_KEY_PASSWORD
            }
        }`;

// Fails release tasks (not debug builds) when the keystore is not configured.
const GUARD = `
// ${MARKER.slice(3)}-guard
gradle.taskGraph.whenReady { graph ->
    def wantsRelease = graph.allTasks.any { it.project == project && it.name.toLowerCase().contains('release') && (it.name.startsWith('assemble') || it.name.startsWith('bundle') || it.name.startsWith('package')) }
    if (wantsRelease && !project.hasProperty('EXLIBRIS_STORE_FILE')) {
        throw new GradleException("Release-Signierung fehlt: EXLIBRIS_STORE_FILE und Passwoerter in %USERPROFILE%\\\\.gradle\\\\gradle.properties eintragen (siehe README).")
    }
}
`;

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
  return `${gradle}${GUARD}`;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = applySigning(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.applySigning = applySigning;
