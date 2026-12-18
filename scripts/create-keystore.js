#!/usr/bin/env node
/**
 * One-time setup: creates the release signing key OUTSIDE the repository
 * (%USERPROFILE%\.exlibris\release.keystore) and stores path + password in
 * %USERPROFILE%\.gradle\gradle.properties. Never commit either file.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { keytoolPath, gradlePropsFile, keystoreDir } = require('./android-env');

const ALIAS = 'exlibris';
const keystore = path.join(keystoreDir(), 'release.keystore');

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
      else rl.output.write('*');
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

(async () => {
  if (fs.existsSync(keystore)) {
    console.log(`Es gibt bereits einen Schlüssel: ${keystore}\nNicht überschreiben – sonst sind keine Updates mehr möglich. Abbruch.`);
    process.exit(1);
  }
  console.log('Lege ein Passwort für den Signierschlüssel fest (mind. 8 Zeichen).');
  console.log('WICHTIG: Passwort und die Datei release.keystore zusätzlich sicher aufbewahren (Passwortmanager + USB-Stick).\n');
  const pw = await askHidden('Passwort: ');
  const pw2 = await askHidden('Passwort wiederholen: ');
  if (pw !== pw2) return console.error('Die Passwörter stimmen nicht überein.'), process.exit(1);
  if (pw.length < 8) return console.error('Das Passwort ist zu kurz.'), process.exit(1);
  if (/[\\\r\n]/.test(pw)) return console.error('Bitte keinen Backslash im Passwort verwenden.'), process.exit(1);

  fs.mkdirSync(keystoreDir(), { recursive: true });
  const r = spawnSync(
    keytoolPath(),
    ['-genkeypair', '-v', '-storetype', 'PKCS12', '-keystore', keystore, '-alias', ALIAS, '-keyalg', 'RSA', '-keysize', '2048',
      '-validity', '10000', '-storepass', pw, '-keypass', pw, '-dname', 'CN=Ex Libris, O=Privat, C=DE'],
    { stdio: ['ignore', 'inherit', 'inherit'] },
  );
  if (r.status !== 0) {
    console.error('keytool fehlgeschlagen. Ist Android Studio installiert?');
    process.exit(1);
  }

  const file = gradlePropsFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const cleaned = existing.split(/\r?\n/).filter((l) => !/^\s*EXLIBRIS_/.test(l)).join('\n').trim();
  const esc = (s) => s.replace(/\\/g, '\\\\');
  const lines = [
    '# Ex Libris release signing (never commit this file)',
    `EXLIBRIS_STORE_FILE=${esc(keystore)}`,
    `EXLIBRIS_STORE_PASSWORD=${pw}`,
    `EXLIBRIS_KEY_ALIAS=${ALIAS}`,
    `EXLIBRIS_KEY_PASSWORD=${pw}`,
  ];
  fs.writeFileSync(file, `${cleaned ? `${cleaned}\n\n` : ''}${lines.join('\n')}\n`);
  console.log(`\n✔ Schlüssel erstellt: ${keystore}\n✔ Einstellungen gespeichert in: ${file}\n\nJetzt sichern: Datei ${keystore} + Passwort.\n`);
})();
