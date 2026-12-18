export function rankClipText(items, vector) {
  const norm = Math.hypot(...vector);
  if (!norm || !Number.isFinite(norm)) throw Error('Модель вернула пустой поисковый вектор');
  const matches = [];
  for (const item of items) {
    const visual = item.visual;
    if (item.private || visual?.version !== 'clip-style-v1' || visual.mtime !== item.mtime ||
        visual.color?.length !== vector.length) continue;
    let dot = 0, squared = 0;
    for (let i = 0; i < vector.length; i++) {
      const value = visual.color[i];
      dot += vector[i] * value;
      squared += value * value;
    }
    if (squared > 0 && Number.isFinite(dot)) matches.push({id:item.id,score:dot / (norm * Math.sqrt(squared))});
  }
  return matches.sort((a,b) => b.score-a.score);
}
