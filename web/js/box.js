// The lock. One secret per family makes everything else: which shelf, the password for the shelf, and the scrambling key.
// The secret itself never leaves the phone, except inside an invite someone chooses to send.
const te = new TextEncoder(), td = new TextDecoder(), PAGE = 1024;
export const to64 = b => btoa(Array.from(new Uint8Array(b), x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
export const newSecret = () => to64(crypto.getRandomValues(new Uint8Array(32)));
export const newId = () => hex(crypto.getRandomValues(new Uint8Array(8)));

/** finds the secret in a pasted invite, or null */
export function secretIn(text) { const m = String(text || '').match(/(?:#|^|\s)(?:join=)([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/); return m ? m[1] : null; }

export async function openBox(secret) {
  const base = await crypto.subtle.importKey('raw', from64(secret), 'HKDF', false, ['deriveBits', 'deriveKey']), salt = te.encode('year-quilt family v1');
  const bits = (what, n) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode(what) }, base, n);
  const family = hex(await bits('shelf', 128)), token = to64(await bits('token', 256));
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('entries') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const names = await crypto.subtle.importKey('raw', await bits('names', 256), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bound = id => te.encode(family + '|' + id);          // a record can't be swapped for another one
  return {
    family, token,
    /** a meaningless-looking name for a record, so the shelf can't see dates or people */
    name: async key => hex(await crypto.subtle.sign('HMAC', names, te.encode(key))).slice(0, 32),
    async seal(id, value) {
      let t = te.encode(JSON.stringify(value)); const full = new Uint8Array(Math.ceil((t.length + 1) / PAGE) * PAGE).fill(32); full.set(t);      // padded, so the size says nothing either
      const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bound(id) }, key, full)), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return to64(all);
    },
    async open(id, body) { const b = from64(body); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: bound(id) }, key, b.subarray(12)))); },
  };
}
