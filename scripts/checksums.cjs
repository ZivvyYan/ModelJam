const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { version } = require('../package.json');

async function checksums(directory) {
  const hashes = [];
  for (const type of ['Setup','Portable']) {
    const name = `ModelJam-${version}-${type}-x64.exe`;
    const hash = createHash('sha256');
    for await (const bytes of fs.createReadStream(path.join(directory, name))) hash.update(bytes);
    hashes.push(`${hash.digest('hex')}  ${name}`);
  }
  if (hashes[0].slice(0,64) === hashes[1].slice(0,64)) throw new Error('Duplicate installers');
  fs.writeFileSync(path.join(directory, 'SHA256SUMS.txt'), hashes.join('\n')+'\n');
  console.log(hashes.join('\n'));
}
checksums(path.resolve(process.argv[2] || path.join(__dirname,'..','dist')))
  .catch(error=>{console.error(error.message); process.exitCode=1;});
