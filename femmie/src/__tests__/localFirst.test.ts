/**
 * Source-text guards: the dead sync layer stays gone, the Supabase client is reachable
 * from five files only, the backup code never logs, and no screen or copy module makes a
 * claim the app can't back up.
 */
import fs from 'fs';
import path from 'path';
import * as backupStatus from '../lib/backupStatus';
import * as privacyCopyModule from '../lib/privacyCopy';
import { privacyCopyText } from '../lib/privacyCopy';

const root = path.join(__dirname, '../..');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(e.name) ? [full] : [];
  });
}

const read = (f: string) => fs.readFileSync(f, 'utf8');
const rel = (f: string) => path.relative(root, f).split(path.sep).join('/');

describe('local-first start', () => {
  const files = [...sourceFiles(path.join(root, 'src')), path.join(root, 'App.tsx')];

  it.each(['services/cloudSync', 'services/sqlite', './sqlite', './cloudSync', 'Step2Auth', 'expo-sqlite'])(
    'nothing imports %s',
    (name) => {
      const bare = name.replace(/^\.\//, '');
      const offenders = files.filter((f) => {
        const src = read(f);
        return src.includes(`'${name}'`) || src.includes(`/${bare}'`);
      });
      expect(offenders).toEqual([]);
    },
  );

  it('ships without expo-sqlite', () => {
    const pkg = JSON.parse(read(path.join(root, 'package.json')));
    expect(pkg.dependencies['expo-sqlite']).toBeUndefined();
    expect(read(path.join(root, 'app.json'))).not.toContain('expo-sqlite');
  });

  it('only the five allowed files import services/supabase', () => {
    const allowed = [
      'src/services/authService.ts',
      'src/services/backupAccount.ts',
      'src/services/backupSync.ts',
      'src/services/accountDeletion.ts',
      'src/context/AuthContext.tsx',
    ];
    const importers = files
      .filter((f) => /from '(\.\.?\/)+(services\/)?supabase'|from '\.\/supabase'/.test(read(f)))
      .map(rel);
    expect(importers.sort()).toEqual(allowed.sort());
  });

  it('fetch( appears in src only in services/supabase.ts', () => {
    const offenders = files.filter((f) => /\bfetch\(/.test(read(f))).map(rel);
    expect(offenders).toEqual(['src/services/supabase.ts']);
  });

  it('no backup service or store file logs', () => {
    const backupFiles = files.filter((f) => /backup[A-Za-z]*\.ts$/.test(path.basename(f)));
    expect(backupFiles.length).toBeGreaterThanOrEqual(5);
    for (const f of backupFiles) expect(read(f)).not.toContain('console.');
  });

  it('the Backup screens never log, hold no colour literals and use no emoji', () => {
    const screens = sourceFiles(path.join(root, 'src/components/Backup'));
    expect(screens.length).toBeGreaterThanOrEqual(8);
    for (const f of [...screens, path.join(root, 'src/lib/backupFlow.ts')]) {
      const src = read(f);
      expect(src).not.toContain('console.');
      expect(src).not.toMatch(/#[0-9A-Fa-f]{6}\b/);
      expect(src).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it('the recovery code is shared with Share only, never copied to the clipboard or stored', () => {
    const step = read(path.join(root, 'src/components/Backup/RecoveryCodeStep.tsx'));
    expect(step).toContain('Share.share');
    for (const f of sourceFiles(path.join(root, 'src/components/Backup'))) {
      expect(read(f)).not.toMatch(/Clipboard|AsyncStorage|SecureStore|setItem/);
    }
  });

  it('the screens that turn backup on ask for consent, and the record never leaves the phone', () => {
    for (const f of ['EnableBackupStep', 'SignInStep']) {
      const src = read(path.join(root, `src/components/Backup/${f}.tsx`));
      expect(src).toContain('<ConsentRow');
      expect(src).toContain('canSubmitWithConsent(');
    }
    for (const f of ['services/backupAccount.ts', 'services/supabase.ts']) {
      expect(read(path.join(root, 'src', f)).toLowerCase()).not.toContain('consent');
    }
  });

  it('logs are saved through DailyFlow without the seeded flag', () => {
    expect(read(path.join(root, 'src/components/DailyFlow/DailyFlow.tsx'))).not.toContain('seeded');
  });

  it('the Privacy pill reads isEncryptionReady and encryptionStore is gone', () => {
    expect(read(path.join(root, 'src/components/PrivacyScreen/PrivacyScreen.tsx'))).toContain('isEncryptionReady()');
    expect(fs.existsSync(path.join(root, 'src/store/encryptionStore.ts'))).toBe(false);
    expect(files.filter((f) => read(f).includes('encryptionStore'))).toEqual([]);
  });
});

const FORBIDDEN = [
  'coming soon',
  'transparency report',
  'secure enclave',
  'sqlite',
  'cloud backup',
  'we can reset',
  "can't reset your password",
  'everywhere, in one tap',
  'at any time',
];

describe('honest copy', () => {
  const screens = [
    'src/components/PrivacyScreen/PrivacyScreen.tsx',
    'src/components/You/SettingsScreen.tsx',
    'src/components/PrivacyScreen/WipeConfirmSheet.tsx',
    'src/components/Onboarding/Step1Privacy.tsx',
  ];
  const backupDir = path.join(root, 'src/components/Backup');
  const screenFiles = [
    ...screens.map((s) => path.join(root, s)),
    ...(fs.existsSync(backupDir) ? sourceFiles(backupDir) : []),
  ];

  it.each(FORBIDDEN)('no screen says "%s"', (claim) => {
    for (const f of screenFiles) expect(read(f).toLowerCase()).not.toContain(claim);
  });

  it('the copy modules never promise the server copy cannot be lost', () => {
    const strings = Object.values({ ...backupStatus, ...privacyCopyModule })
      .filter((v) => typeof v !== 'function')
      .map((v) => JSON.stringify(v))
      .join('\n')
      .toLowerCase();
    const all = [strings, ...(['none', 'on', 'paused'] as const).map((s) => privacyCopyText(s).toLowerCase())].join(
      '\n',
    );
    for (const claim of [...FORBIDDEN, 'never lose', "can't be lost", 'always available']) {
      expect(all).not.toContain(claim);
    }
  });

  it('the Step1Privacy promise matches what delete really does', () => {
    expect(read(path.join(root, 'src/components/Onboarding/Step1Privacy.tsx'))).toContain(
      'You can delete your data, on your phone and in your backup.',
    );
  });
});
