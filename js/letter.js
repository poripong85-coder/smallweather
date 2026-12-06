// 작은 날씨 · 재입양 편지
// 함께한 친구와 지금까지의 기억, 반려인의 편지를 하나의 코드(링크)에 담아 새 반려인에게 전해요.
// 서버 없이 동작하도록 코드 자체가 친구를 품고 있어요.

const b64u = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = (s) => {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

async function pump(bytes, stream) {
  const s = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(s).arrayBuffer());
}

export async function encodeLetter(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') {
    try {
      return 'z' + b64u(await pump(bytes, new CompressionStream('deflate-raw')));
    } catch (e) {
      /* 압축을 못 쓰면 그대로 */
    }
  }
  return 'r' + b64u(bytes);
}

export async function decodeLetter(code) {
  code = String(code || '').trim();
  const m = code.match(/[?&]letter=([A-Za-z0-9_-]+)/);
  if (m) code = m[1];
  code = code.replace(/\s+/g, '');
  const flag = code[0];
  const bytes = unb64u(code.slice(1));
  let raw = bytes;
  if (flag === 'z') raw = await pump(bytes, new DecompressionStream('deflate-raw'));
  else if (flag !== 'r') throw new Error('bad code');
  const obj = JSON.parse(new TextDecoder().decode(raw));
  if (!obj || obj.v !== 1 || !obj.d || !obj.n) throw new Error('bad letter');
  return obj;
}

export function letterLink(code) {
  const base = location.href.split(/[?#]/)[0];
  return `${base}?letter=${code}`;
}

export function pendingLetterCode() {
  return new URLSearchParams(location.search).get('letter');
}

export function clearLetterParam() {
  try {
    const url = new URL(location.href);
    url.searchParams.delete('letter');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  } catch (e) {
    /* 주소를 못 바꿔도 괜찮아요 */
  }
}
