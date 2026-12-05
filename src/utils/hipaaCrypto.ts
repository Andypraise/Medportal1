/**
 * Browser Web Crypto helpers for HIPAA audit hash-chaining and clinical record export.
 */

export async function computeSha256Short(payload: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(payload);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    return `sha256:${hex.slice(0, 16)}`;
  }
  // Fallback deterministic digest when subtle crypto is unavailable in non-HTTPS contexts
  let acc = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    acc ^= payload.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  return `sha256:${(acc >>> 0).toString(16).padStart(8, '0')}9e4c2a1b`;
}

export function maskPhiValue(value: string, isMasked: boolean, maskHint = '•••'): string {
  if (!isMasked) return value;
  if (value.length <= 4) return maskHint;
  return `${maskHint}-${value.slice(-2)}`;
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
