export function chartData(head, rows, selected) {
  if (!rows.length) return null
  const metrics = head
    .map((name, i) => ({ name, i }))
    .filter(({ i }) =>
      rows.some(
        (r) =>
          typeof r[i] === 'number' ||
          (typeof r[i] === 'string' && /^\d+(\.\d+)?%?$/.test(r[i]) && i > 0),
      ),
    )
  if (!metrics.length) return null
  const dims = head.map((_, i) => i).filter((i) => !metrics.some((m) => m.i === i))
  const metric =
    metrics.find((m) => m.name === selected) ||
    metrics.find((m) => m.name === 'Count') ||
    metrics[0]
  const points = dims.length
    ? rows
        .filter((r) => r[metric.i] !== '' && r[metric.i] != null)
        .map((r) => [
          dims
            .map((i) => r[i])
            .filter(Boolean)
            .join(' · '),
          r[metric.i],
        ])
    : metrics.map((m) => [m.name, rows[0][m.i]])
  const max = points.reduce((largest, [, v]) => Math.max(largest, parseFloat(v) || 0), 1)
  return { dims, metrics, metric, points, max }
}
