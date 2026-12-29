import { copyFile, readdir } from 'node:fs/promises'

// Make the tested game easy to find and double-click from a fresh checkout.
const files = await readdir('dist')
if (files.length !== 1 || files[0] !== 'index.html') {
  throw new Error('Standalone build must not depend on other files in dist')
}
await copyFile('dist/index.html','Petalshot.html')
