import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const rootDir = path.resolve(__dirname, '../..');
const clientDir = path.join(rootDir, 'src/client');

describe('client-side form validation script', () => {
    it('has a compiled public/js/form.js that matches src/client/form.ts', () => {
        const configPath = path.join(clientDir, 'tsconfig.json');
        const config = ts.readConfigFile(configPath, (file) =>
            ts.sys.readFile(file)
        );
        const { options } = ts.parseJsonConfigFileContent(
            config.config,
            ts.sys,
            clientDir
        );

        const source = fs.readFileSync(path.join(clientDir, 'form.ts'), 'utf8');
        const compiled = ts.transpileModule(source, {
            compilerOptions: options,
        }).outputText;
        const committed = fs.readFileSync(
            path.join(rootDir, 'public/js/form.js'),
            'utf8'
        );

        // If this fails, run `npm run build:client` and commit the result
        expect(committed).toBe(compiled);
    });

    it('is compiled as an ES module so it declares no globals', () => {
        const committed = fs.readFileSync(
            path.join(rootDir, 'public/js/form.js'),
            'utf8'
        );
        expect(committed).toMatch(/^export \{\};$/m);
    });
});
