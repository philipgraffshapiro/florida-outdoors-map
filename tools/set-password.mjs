import { createCipheriv, pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';

const linkFile = process.argv[2];
if (!linkFile || process.stdin.isTTY) throw new Error('Supply the saved guide link file and pipe the password on standard input.');
const link = new URL((await readFile(linkFile, 'utf8')).trim());
const access = new URLSearchParams(link.hash.slice(1)).get('open') || '';
if (link.origin + link.pathname !== 'https://philipgraffshapiro.github.io/florida-outdoors-map/' || !/^[\w-]{43}$/.test(access)) {
  throw new Error('The file must contain the complete Friends guide link.');
}
process.stdin.setEncoding('utf8');
let password = '';
for await (const chunk of process.stdin) password += chunk;
password = password.replace(/\r?\n$/, '');
if (!password || /[\r\n]/.test(password)) throw new Error('Supply one nonempty password.');

const iterations = 600000;
const salt = randomBytes(16);
const iv = randomBytes(12);
const key = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
const cipher = createCipheriv('aes-256-gcm', key, iv);
const wrapped = Buffer.concat([cipher.update(Buffer.from(access, 'base64url')), cipher.final(), cipher.getAuthTag()]);
const settings = { iterations, salt: salt.toString('base64'), iv: iv.toString('base64'), wrappedKey: wrapped.toString('base64') };
const output = new URL('../password.json', import.meta.url);
const temp = new URL('password-' + randomUUID() + '.tmp', output);
try {
  await writeFile(temp, JSON.stringify(settings, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, output);
} finally {
  await rm(temp, {force: true});
}
