// Local UI preview only. Never serve the project root or host credentials.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const contentTypes = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png'
};
const entries = new Set(require('./package.json').build.files.filter(file =>
  !file.includes('*') && !file.startsWith('!') && Object.hasOwn(contentTypes,path.extname(file))));
for (const name of ['codex','gemini','claude','deepseek']) entries.add('assets/brands/'+name+'.svg');
const server = http.createServer((request,response)=>{
  const name=(request.url||'').split('?')[0];
  const file=name==='/'?'index.html':name.slice(1);
  if (!['GET','HEAD'].includes(request.method) || !name.startsWith('/') || !entries.has(file)) {
    response.writeHead(404);
    return response.end('Not found');
  }
  fs.readFile(path.join(__dirname,file),(error,data)=>{
    if(error){response.writeHead(404);return response.end('Not found');}
    response.writeHead(200,{
      'Content-Type':contentTypes[path.extname(file)], 'X-Content-Type-Options':'nosniff',
      'Cache-Control':'no-store', 'X-Frame-Options':'DENY'
    });
    response.end(data);
  });
});
if (require.main===module) {
  server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>{
    console.log(`ModelJam preview at http://127.0.0.1:${server.address().port}`);
  });
}
module.exports=server;
