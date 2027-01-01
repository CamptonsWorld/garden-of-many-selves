// Signing in with a passkey: the person's own fingerprint, face or device PIN. Nothing secret is stored here, only public keys.
// No attestation is asked for: what lets someone add a passkey is the one-time link or code they came with.
const enc = new TextEncoder();
export const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
export const sha256 = async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof x === 'string' ? enc.encode(x) : x));
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

const ALGS = {
  '-7': { import: { name: 'ECDSA', namedCurve: 'P-256' }, verify: { name: 'ECDSA', hash: 'SHA-256' } },
  '-257': { import: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, verify: { name: 'RSASSA-PKCS1-v1_5' } },
};
export const PARAMS = [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }];

async function client(data, type, challenge, origin) {
  const c = JSON.parse(new TextDecoder().decode(data));
  if (c.type !== type || c.challenge !== challenge || c.origin !== origin || c.crossOrigin === true) throw new Error('client');
}
async function device(data, origin) {
  if (data.length < 37 || !same(data.slice(0, 32), await sha256(new URL(origin).hostname))) throw new Error('site');
  if (!(data[32] & 1) || !(data[32] & 4)) throw new Error('not checked'); // (someone was there, and the device knew them)
  return new DataView(data.buffer, data.byteOffset).getUint32(33);
}

/** A new passkey: { id, client, auth, key, alg }, all base64url but alg. */
export async function register(x, challenge, origin) {
  const auth = fromB64u(x.auth), alg = String(Number(x.alg)), id = fromB64u(x.id);
  await client(fromB64u(x.client), 'webauthn.create', challenge, origin);
  const count = await device(auth, origin), n = (auth[53] << 8) | auth[54];
  if (!(auth[32] & 64) || !same(auth.slice(55, 55 + n), id)) throw new Error('id');
  if (!ALGS[alg]) throw new Error('kind');
  await crypto.subtle.importKey('spki', fromB64u(x.key), ALGS[alg].import, false, ['verify']);
  return { id: b64u(id), key: x.key, alg: Number(alg), count };
}
/** A passkey used to sign in: { client, auth, sig }, checked against the kept key. */
export async function check(x, kept, challenge, origin) {
  const data = fromB64u(x.client), auth = fromB64u(x.auth);
  await client(data, 'webauthn.get', challenge, origin);
  const count = await device(auth, origin), a = ALGS[String(kept.alg)];
  const key = await crypto.subtle.importKey('spki', fromB64u(kept.key), a.import, false, ['verify']);
  let sig = fromB64u(x.sig);
  if (kept.alg === -7) sig = raw(sig);
  const signed = new Uint8Array(auth.length + 32);
  signed.set(auth); signed.set(await sha256(data), auth.length);
  if (!(await crypto.subtle.verify(a.verify, key, sig, signed))) throw new Error('signature');
  if (kept.count && count && count <= kept.count) throw new Error('copied');
  return count;
}
/** ECDSA signatures arrive as DER; WebCrypto reads r and s side by side. */
function raw(der) {
  const out = new Uint8Array(64);
  let at = der[1] & 128 ? 3 : 2;
  for (const end of [32, 64]) {
    if (der[at] !== 2) throw new Error('signature');
    let n = der[at + 1], part = der.slice(at + 2, at + 2 + n);
    at += 2 + n;
    while (part.length > 32 && part[0] === 0) part = part.slice(1);
    if (part.length > 32) throw new Error('signature');
    out.set(part, end - part.length);
  }
  return out;
}
