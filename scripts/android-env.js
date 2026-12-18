/**
 * Finds Java (from Android Studio) and the Android SDK on Windows/macOS/Linux
 * so the build works without setting environment variables by hand.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const isWin = process.platform === 'win32';

function firstExisting(paths) {
  return paths.find((p) => p && fs.existsSync(p));
}

/** Android Studio installed in a custom folder one level below a drive root, e.g. D:\\Tools\\Android Studio. */
function customStudioJbr() {
  if (!isWin) return [];
  const out = [];
  for (const drive of ['C:\\', 'D:\\', 'E:\\']) {
    let entries = [];
    try {
      entries = fs.readdirSync(drive, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (e.isDirectory()) out.push(path.join(drive, e.name, 'Android Studio', 'jbr'));
    }
  }
  return out;
}

function findJavaHome() {
  if (process.env.JAVA_HOME && fs.existsSync(process.env.JAVA_HOME)) return process.env.JAVA_HOME;
  return firstExisting([
    isWin && 'C:\\Program Files\\Android\\Android Studio\\jbr',
    isWin && path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Android Studio', 'jbr'),
    process.platform === 'darwin' && '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
    '/opt/android-studio/jbr',
    ...customStudioJbr(),
  ]);
}

function findAndroidSdk() {
  const env = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (env && fs.existsSync(env)) return env;
  return firstExisting([
    isWin && path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'),
    process.platform === 'darwin' && path.join(os.homedir(), 'Library', 'Android', 'sdk'),
    path.join(os.homedir(), 'Android', 'Sdk'),
  ]);
}

function buildEnv() {
  const env = { ...process.env };
  const java = findJavaHome();
  const sdk = findAndroidSdk();
  if (java) {
    env.JAVA_HOME = java;
    env.PATH = `${path.join(java, 'bin')}${path.delimiter}${env.PATH}`;
  }
  if (sdk) {
    env.ANDROID_HOME = sdk;
    env.ANDROID_SDK_ROOT = sdk;
  }
  return { env, java, sdk };
}

function keytoolPath() {
  const java = findJavaHome();
  const exe = isWin ? 'keytool.exe' : 'keytool';
  return java && fs.existsSync(path.join(java, 'bin', exe)) ? path.join(java, 'bin', exe) : exe;
}

const gradlePropsFile = () => path.join(os.homedir(), '.gradle', 'gradle.properties');
const keystoreDir = () => path.join(os.homedir(), '.exlibris');

module.exports = { isWin, buildEnv, keytoolPath, gradlePropsFile, keystoreDir };
