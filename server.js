const http = require('http'), fs = require('fs'), path = require('path');
const { fresh, apply, view } = require('./rules');
const dir = process.env.DATA_DIR || (process.env.WEBSITE_SITE_NAME ? '/home/care-data' : path.join(__dirname,'data'));
fs.mkdirSync(dir,{recursive:true});
const file = path.join(dir,'state.json');
let state = fresh();
try { state = { ...state, ...JSON.parse(fs.readFileSync(file)) }; } catch (e) { if (e.code!=='ENOENT') console.error('Could not load saved state',e.message); }
const save = () => { fs.writeFileSync(file+'.tmp',JSON.stringify(state)); fs.renameSync(file+'.tmp',file); };
setInterval(()=>{ view(state,Date.now()); save(); },5000);

http.createServer((req,res)=>{
  const send = (code,body,type='application/json') => { res.writeHead(code,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff'}); res.end(body); };
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (req.method==='GET' && url==='/') return send(200,fs.readFileSync(path.join(__dirname,'public/index.html')),'text/html; charset=utf-8');
  if (req.method==='GET' && url.startsWith('/assets/')) {
    const publicDir = path.resolve(__dirname,'public');
    const target = path.resolve(publicDir,'.'+url);
    if (!target.startsWith(publicDir + path.sep)) return send(403,'Not allowed','text/plain; charset=utf-8');
    const types = {'.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
    return fs.readFile(target,(err,data)=>err ? send(404,'Not found','text/plain; charset=utf-8') : send(200,data,types[path.extname(target)]||'application/octet-stream'));
  }
  if (req.method==='GET' && url==='/api/state') return send(200,JSON.stringify(view(state,Date.now())));
  if (req.method!=='POST' || !['/api/feed','/api/ack'].includes(url)) return send(404,'{}');
  let body='';
  req.on('data',c=>{ body+=c; if (body.length>100000) req.destroy(); });
  req.on('end',()=>{
    try {
      const msg = JSON.parse(body);
      if (url==='/api/ack') {
        if (!Object.hasOwn(state.alerts,msg.id)) return send(404,'{}');
        state.alerts[msg.id].ack = Date.now(); save();
      } else {
        console.log('feed',msg.type);
        if (!apply(state,msg,Date.now())) return send(400,'{}');
        if (msg.type==='fall_detected') save();
      }
      send(200,'{}');
    } catch { send(400,'{}'); }
  });
}).listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
