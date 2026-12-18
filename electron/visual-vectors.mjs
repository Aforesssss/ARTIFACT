export const isVector = value => Array.isArray(value) || value instanceof Float32Array || value instanceof Float64Array;

function compactVector(values) {
  if (!Array.isArray(values)) return values;
  // Production CLIP vectors are quantized integers. Keep full precision for
  // older non-quantized vectors and texture distributions.
  let fitsFloat32 = true;
  for (const value of values) {
    if (!Number.isFinite(value)) return values;
    if (fitsFloat32 && Math.fround(value) !== value) fitsFloat32 = false;
  }
  return fitsFloat32 ? new Float32Array(values) : new Float64Array(values);
}

export function compactVisual(item) {
  const visual = item.visual;
  if (!visual) return item;
  for (const key of ['color','gray']) visual[key] = compactVector(visual[key]);
  if (Array.isArray(visual.texture?.scales)) visual.texture.scales = visual.texture.scales.map(compactVector);
  return item;
}

export function unitVector(vector) {
  let square = 0;
  for (let i = 0; i < vector.length; i++) square += vector[i] * vector[i];
  const norm = Math.sqrt(square) || 1;
  const normalized = new Array(vector.length);
  for (let i = 0; i < vector.length; i++) normalized[i] = vector[i] / norm;
  return normalized;
}

export function dotVector(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}
