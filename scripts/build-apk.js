#!/usr/bin/env node
/**
 * Builds a signed release APK locally (no cloud service):
 *   npm run build:apk            -> build with the current versionCode
 *   npm run build:apk -- --bump  -> increase android.versionCode in app.json first (needed for every update)
 * Result: dist/ExLibris-<version>-<versionCode>.apk
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { isWin, buildEnv, gradlePropsFile } = require('./android-env');

const root = path.resolve(__dirname, '..');
const appJsonPath = path.join(root, 'app.json');

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

function run(cmd, args, opts) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: isWin, ...opts });
  if (r.status !== 0) fail(`Befehl fehlgeschlagen: ${cmd} ${args.join(' ')}`);
}

// 1) Signing configured?
const props = fs.existsSync(gradlePropsFile()) ? fs.readFileSync(gradlePropsFile(), 'utf8') : '';
if (!/^\s*EXLIBRIS_STORE_FILE\s*=/m.test(props)) {
  fail(`Kein Signierschlüssel eingerichtet. Einmalig ausführen: npm run keystore\n  (erwartet EXLIBRIS_* in ${gradlePropsFile()})`);
}

// 2) Optional versionCode bump
const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
if (process.argv.includes('--bump')) {
  appJson.expo.android.versionCode = (appJson.expo.android.versionCode || 1) + 1;
  fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`);
  console.log(`versionCode erhöht auf ${appJson.expo.android.versionCode}`);
}
const { version } = appJson.expo;
const { versionCode } = appJson.expo.android;

// 3) Java + SDK
const { env, java, sdk } = buildEnv();
if (!java) fail('Java nicht gefunden. Bitte Android Studio installieren (enthält Java) oder JAVA_HOME setzen.');
if (!sdk) fail('Android SDK nicht gefunden. Android Studio einmal starten und den SDK-Assistenten abschließen.');
console.log(`Java: ${java}\nAndroid SDK: ${sdk}`);

// 4) Generate native project and build
run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], { cwd: root, env: { ...env, CI: '1', EXPO_NO_GIT_STATUS: '1' } });
fs.writeFileSync(path.join(root, 'android', 'local.properties'), `sdk.dir=${sdk.replace(/\\/g, '\\\\')}\n`);
const gradlew = isWin ? 'gradlew.bat' : './gradlew';
run(gradlew, ['assembleRelease', '--no-daemon'], { cwd: path.join(root, 'android'), env });

// 5) Copy result
const apk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!fs.existsSync(apk)) fail(`APK nicht gefunden: ${apk}`);
const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const target = path.join(distDir, `ExLibris-${version}-${versionCode}.apk`);
fs.copyFileSync(apk, target);
console.log(`\n✔ Fertig: ${target}\n  Auf das Handy kopieren und dort öffnen (siehe README, Abschnitt „Installieren“).\n`);
