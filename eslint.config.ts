import cspellPlugin from '@cspell/eslint-plugin';
import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import 'eslint-plugin-only-warn';
import perfectionist from 'eslint-plugin-perfectionist';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
    {
        ignores: [
            '**/coverage/**',
            '**/assets/**',
            '**/docs/**',
            '**/data/**',
            '**/dist/**',
            '**/node_modules/**',
        ],
    },
    {
        extends: [
            eslint.configs.recommended,
            tseslint.configs.strictTypeChecked,
            tseslint.configs.stylisticTypeChecked,
            perfectionist.configs['recommended-natural'],
            eslintConfigPrettier,
        ],
        files: ['**/*.ts'],
        languageOptions: {
            parser: tseslint.parser,
            parserOptions: {
                projectService: true,
                tsconfigRootDir: __dirname,
            },
        },
        plugins: { '@cspell': cspellPlugin },
        rules: {
            '@cspell/spellchecker': ['warn', {}],
            '@typescript-eslint/no-empty-object-type': 'off',
        },
    },
    {
        // Mongoose schema definitions pass plain option objects where the
        // typings expect SchemaTypeOptions (a class); this is the documented
        // usage, so the rule only produces false positives here.
        files: ['src/types/schemas/**/*.ts'],
        rules: {
            '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
        },
    },
]);
