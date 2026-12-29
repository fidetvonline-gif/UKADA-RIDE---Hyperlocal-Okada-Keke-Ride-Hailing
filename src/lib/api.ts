export async function api(path: string, body?: unknown) {
  const res = await fetch(`/api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}
export async function compressImage(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const size = Math.min(256, bmp.width, bmp.height);
  const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const s = Math.min(bmp.width, bmp.height);
  ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  let q = 0.82, out = canvas.toDataURL('image/jpeg', q);
  while (out.length > 80000 && q > 0.35) { q -= 0.12; out = canvas.toDataURL('image/jpeg', q); }
  return out;
}
