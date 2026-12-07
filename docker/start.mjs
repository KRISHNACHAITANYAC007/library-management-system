import { readFileSync } from 'node:fs';
import {writeLog} from '../src/utils/logger.js';
// Resolve secrets before importing application modules (some read env during import).
try {
    for (const key of ['MONGODB_URI','ACCESS_TOKEN_SECRET','REFRESH_TOKEN_SECRET','SMTP_PASSWORD']) {
        const fileKey = key + '_FILE';
        if (process.env[fileKey] === undefined) continue;
        if (!process.env[fileKey] || process.env[key] !== undefined) throw new Error('Invalid secret configuration: ' + key);
        let value;
        try { value = readFileSync(process.env[fileKey], 'utf8').replace(/\r?\n$/, ''); }
        catch { throw new Error('Unable to read secret file: ' + key); }
        if (!value || value.length > 8192 || /[\0\r\n]/.test(value)) throw new Error('Invalid secret file: ' + key);
        if (key.endsWith('_TOKEN_SECRET') && (Buffer.byteLength(value)<32 || /replace-with|ci-only|example|changeme/i.test(value))) throw new Error('Invalid signing secret: ' + key);
        process.env[key] = value;
        delete process.env[fileKey];
    }
    await import('../src/index.js');
} catch (error) {
    writeLog('container.startup_failed',{level:'error',reason:'secret_configuration'});
    process.exit(1);
}
