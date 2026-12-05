// Run after `npx cap sync`. Sets the version from ../VERSION + the CI run number and, when a
// keystore is supplied (env KEYSTORE_PATH / KEYSTORE_PASSWORD / KEY_ALIAS / KEY_PASSWORD),
// wires release signing into android/app/build.gradle.
const fs = require('fs');
const path = require('path');

const gradlePath = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
let g = fs.readFileSync(gradlePath, 'utf-8');

const versionName = fs.readFileSync(path.join(__dirname, '..', 'VERSION'), 'utf-8').trim();
const versionCode = parseInt(process.env.VERSION_CODE || '1', 10);
g = g.replace(/versionCode\s*=?\s*\d+/, `versionCode ${versionCode}`);
g = g.replace(/versionName\s*=?\s*"[^"]*"/, `versionName "${versionName}"`);

if (process.env.KEYSTORE_PATH) {
  const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const signing = `    signingConfigs {
        release {
            storeFile file('${esc(process.env.KEYSTORE_PATH)}')
            storePassword '${esc(process.env.KEYSTORE_PASSWORD)}'
            keyAlias '${esc(process.env.KEY_ALIAS)}'
            keyPassword '${esc(process.env.KEY_PASSWORD)}'
        }
    }
`;
  g = g.replace(/(buildTypes\s*\{\s*release\s*\{)/, `$1\n            signingConfig signingConfigs.release`);
  if (!g.includes('signingConfigs {')) g = g.replace(/(\n\s*)buildTypes\s*\{/, `\n${signing}$1buildTypes {`);
}
fs.writeFileSync(gradlePath, g);

// @capacitor/background-runner ships a local .aar that the app module must also be able to resolve.
const aar = path.join(__dirname, '..', 'node_modules', '@capacitor', 'background-runner', 'android', 'src', 'main', 'libs', 'android-js-engine-release.aar');
if (fs.existsSync(aar)) {
  const libs = path.join(__dirname, '..', 'android', 'app', 'libs');
  fs.mkdirSync(libs, { recursive: true });
  fs.copyFileSync(aar, path.join(libs, 'android-js-engine-release.aar'));
  console.log('[patch-gradle] copied android-js-engine-release.aar into app/libs');
}
console.log(`[patch-gradle] version ${versionName} (${versionCode})${process.env.KEYSTORE_PATH ? ', release signing on' : ', unsigned/debug'}`);
