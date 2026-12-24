// machine-wilds · close-shots.mjs — stills beside a machine that is on its round: the camera is given from one of its parts, in its own
// frame, and looks at that part (render.mjs --shot needs the place, and the machine will have walked on).
//   node scripts/close-shots.mjs <realm-dir> <set.json> <out-dir> [q=high]
// set.json: [{ "name", "unit": "Porter 1", "part": "head", "off": [ahead, up, side] in metres, "t" (or "move" and "mt": that many seconds into the move it plays at one of its halts), "tod", "wx", "wet", "puddle", "frames", "ground" (eye's
// height over the land, in place of up), "eval" (code run with LR and V before the frame) }], or "cam": [x, z, yaw, pitch] and "up" with no unit.  An unknown part lists the parts.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)), [realm,set,out,q]=process.argv.slice(2);
process.argv=[process.argv[0],'x',resolve(realm),'--no-build','--size','1440x810','--q',q||'q=high'];
const {open}=await import(resolve(here,'render.mjs')); const {browser,page}=await open(); mkdirSync(out,{recursive:true});
for(const s of JSON.parse(readFileSync(set,'utf8'))){ const t0=Date.now();
 try{ const r=await page.evaluate((s)=>{const LR=window.realm.LR,V=window.realm.V; const st={cam:s.cam||[0,0,0,0],tod:s.tod??13,weather:s.wx||'clear',wet:s.wet||0,puddle:s.puddle||0,snow:s.snow,season:s.season,t:s.t||60,frames:1};
  let info='';
  if(s.unit&&s.move){ const u=LR.mech.units.find(u=>u.name===s.unit), h=u.haltList.find(h=>h.name===s.move); if(!h) return {err:'halts: '+u.haltList.map(h=>h.name).join(' ')}; st.t=(((h.t0+2.5+(s.mt||0)-(u.offset||0))%u.lap)+u.lap)%u.lap; }
  if(s.unit){ window.realm.shot(st); const u=LR.mech.units.find(u=>u.name===s.unit); const W=u.pose.W; const node=W[s.part||'body']; if(!node) return {err:Object.keys(W).join(' ')}; const p=node.p, B=W.body; 
   // offset in body frame: fwd (x), up, side(z)
   const fx=B.x||[1,0,0], fz=B.z||[0,0,1]; const o=s.off; let cx=p[0]+fx[0]*o[0]+fz[0]*o[2], cz=p[2]+fx[2]*o[0]+fz[2]*o[2]; let gy=LR.land.h(cx,cz); let cy=s.ground!==undefined?gy+s.ground:p[1]+o[1];
   cy=Math.max(cy,gy+0.5); const dx=p[0]-cx,dy=p[1]-cy,dz=p[2]-cz; st.cam=[cx,cz,Math.atan2(dx,-dz)*180/Math.PI,Math.atan2(dy,Math.hypot(dx,dz))*180/Math.PI,cy]; info=JSON.stringify({cam:st.cam.map(v=>+v.toFixed(1)),p:p.map(v=>+v.toFixed(1)),d:Math.hypot(dx,dy,dz)}); }
  if(s.eval) new Function('LR','V',s.eval)(LR,V);
  st.frames=s.frames||12; if(s.up) st.up=s.up; if(s.dof) st.dof=s.dof; window.realm.shot(st); return {info,url:window.realm.canvas.toDataURL('image/jpeg',0.92)};},s);
 if(r.err) console.log(s.name,'ERR',r.err); else {writeFileSync(out+'/'+s.name+'.jpg',Buffer.from(r.url.split(',')[1],'base64')); console.log(s.name,((Date.now()-t0)/1000).toFixed(0)+'s',r.info);} }catch(e){console.log(s.name,'EX',String(e).slice(0,300));}}
await browser.close();
