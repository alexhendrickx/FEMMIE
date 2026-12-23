// Flat config. Expo's set (typescript-eslint, react, react-hooks, import) plus strict rules.
// Old findings are listed with counts in eslint-suppressions.json; new ones fail CI.
import expoConfig from 'eslint-config-expo/flat.js';

// Every warning from the Expo set counts as an error, so the suppression list below covers all findings.
const strict = expoConfig.map((c) => {
  if (!c.rules) return c;
  const rules = Object.fromEntries(
    Object.entries(c.rules).map(([k, v]) => {
      const level = Array.isArray(v) ? v[0] : v;
      const isWarn = level === 'warn' || level === 1;
      return [k, isWarn ? (Array.isArray(v) ? ['error', ...v.slice(1)] : 'error') : v];
    }),
  );
  return { ...c, rules };
});

export default [
  {
    ignores: [
      'node_modules/**',
      '.expo/**',
      '.export-check/**',
      'dist/**',
      'ios/**',
      'android/**',
      'patches/**',
      'supabase/**',
    ],
  },
  ...strict,
  { linterOptions: { reportUnusedDisableDirectives: 'off' } },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-ignore': true, 'ts-expect-error': 'allow-with-description' },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-empty': ['error', { allowEmptyCatch: false }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-debugger': 'error',
    },
  },
];
