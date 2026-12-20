import { readFile } from 'node:fs/promises'
import { loadTown } from '../src/world/world.js'
export async function loadMap() {
  const fetch = global.fetch
  try {
    global.fetch = async (path) => new Response(await readFile(path))
    await loadTown('public/world/')
  } finally {
    global.fetch = fetch
  }
}
