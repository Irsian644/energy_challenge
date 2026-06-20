/** Limit concurrent WebGL contexts — iOS crashes beyond ~8. */
const MAX = 2
let active = 0
const queue: (() => void)[] = []

export function acquireGlSlot(): Promise<() => void> {
  return new Promise((resolve) => {
    const grant = () => {
      active++
      resolve(() => {
        active = Math.max(0, active - 1)
        const next = queue.shift()
        if (next) next()
      })
    }
    if (active < MAX) grant()
    else queue.push(grant)
  })
}
