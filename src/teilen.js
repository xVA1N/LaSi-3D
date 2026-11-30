// Beladung als kurzen Text für einen Link (komprimiert, URL-sicher) – ohne Server
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function strom(bytes, art, verfahren) {
  const s = new Blob([bytes]).stream().pipeThrough(new art(verfahren));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/** Zustand → Text für den Link („z“ = komprimiert, „j“ = ohne Komprimierung) */
export async function verpacke(zustand) {
  const json = new TextEncoder().encode(JSON.stringify(zustand));
  if (typeof CompressionStream === 'function') return `z${b64(await strom(json, CompressionStream, 'deflate-raw'))}`;
  return `j${b64(json)}`;
}

/** Text aus dem Link → Zustand (oder null) */
export async function entpacke(text) {
  try {
    const bytes = unb64(text.slice(1));
    const json = text[0] === 'z' ? await strom(bytes, DecompressionStream, 'deflate-raw') : bytes;
    const z = JSON.parse(new TextDecoder().decode(json));
    return z && Array.isArray(z.objekte) && Array.isArray(z.gurte) ? z : null;
  } catch { return null; }
}
