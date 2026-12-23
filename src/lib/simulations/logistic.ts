/** Logistic regression, shared by the scenes that train a small model. */
export type Row = number[]

export const sigmoid = (v: number) => 1 / (1 + Math.exp(-v))
export const dot = (a: Row, b: Row) => a.reduce((s, v, i) => s + v * b[i], 0)

/** Gradient descent for y = sigmoid(w x). Returns the weights at each kept step. */
export function fit(x: Row[], y: number[], start: Row, keep: number[], rate: number, ridge: number): Row[] {
  const w = [...start]
  const kept: Row[] = []
  for (let step = 0; step <= keep[keep.length - 1]; step++) {
    if (keep.includes(step)) kept.push([...w])
    const slope = w.map((v) => ridge * v)
    for (let i = 0; i < x.length; i++) {
      const miss = (sigmoid(dot(w, x[i])) - y[i]) / x.length
      for (let k = 0; k < w.length; k++) slope[k] += miss * x[i][k]
    }
    for (let k = 0; k < w.length; k++) w[k] -= rate * slope[k]
  }
  return kept
}
