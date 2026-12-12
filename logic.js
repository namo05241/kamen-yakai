// 仮面の夜会：ルールと CPU の動き（画面に依存しない。ホストとシミュレーションで共用）

function createGame(opts){
  opts=opts||{};
  const R=opts.rng||Math.random;
  const rr=(a,b)=>a+R()*(b-a);
  const pick=a=>a[Math.floor(R()*a.length)];
  const T=40,COLS=64,ROWS=40,WW=COLS*T,WH=ROWS*T,MATCH=opts.matchTime||300;
  const TUNE=Object.assign({
    walk:190, run:300, butlerWalk:195, butlerRun:255,
    viewRange:320, viewAngle:0.95,
    biteEvery:0.9, bitePts:7, biteGrow:0.035, normalEat:3,
    defacePts:32, defaceDur:3.5, wallPts:20, wallDur:2.5, maxMarks:60, photoPts:33, photoRange:230,
    catchPts:85, wrongPts:-50, servePts:5, missPts:-3, drinkChance:0.45,
    suspEat:1.2, suspSteal:3, suspDeface:2.5, suspRun:0.35, suspFlash:1.0, decay:0.06,
    snatchPts:16, snatchDur:1.4, snatchGrow:.09, suspSnatch:2.2, plateShare:.35, feastBites:8, feasts:1, cakeEvery:1.6, cakePts:30, cakeGrow:.15, cakeBack:40,
    snapGap:10, photoCool:1.2, wigPts:14, photoDown:22, photoButlerDown:40, photoShout:20, photoFat:12, photoBald:8,
    bigSize:2.3, suspBig:0.2, suspBigMax:0.8, cleanAfter:25, npcs:36, butlers:2,
    turnMin:4, turnMax:9, noisyPts:90, noiseEvery:3, noiseRange:750,
    shoutCool:10, shoutRange:650, suspShout:0.5, botShout:0.35, burpChance:0.09, knockRun:1.2, knockPow:260, downTime:1.1, butlerDown:1.6
  },opts.tune||{});
  const grid=new Uint8Array(COLS*ROWS).fill(1);
  const gi=(x,y)=>y*COLS+x;
  const cell=(x,y)=>(x<0||y<0||x>=COLS||y>=ROWS)?1:grid[gi(x,y)];
  const carve=(x0,y0,x1,y1,v)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)grid[gi(x,y)]=v;};
  const ROOMS=[
    {id:'gallery',name:'肖像画の回廊',x0:1,y0:11,x1:17,y1:29},
    {id:'hall',name:'大広間',x0:19,y0:11,x1:44,y1:29},
    {id:'vault',name:'宝物室',x0:46,y0:11,x1:62,y1:29},
    {id:'music',name:'音楽室',x0:1,y0:1,x1:24,y1:9},
    {id:'salon',name:'談話室',x0:26,y0:1,x1:36,y1:9},
    {id:'garage',name:'ガレージ',x0:38,y0:1,x1:62,y1:9},
    {id:'entrance',name:'玄関ホール',x0:24,y0:31,x1:39,y1:38}
  ];
  for(const r of ROOMS)carve(r.x0,r.y0,r.x1,r.y1,0);
  const DOORS=[[18,17,18,22],[45,17,45,22],[29,30,34,30],[5,10,9,10],[25,3,25,6],[29,10,33,10],[52,10,55,10],[37,3,37,6]];
  for(const d of DOORS)carve(d[0],d[1],d[2],d[3],0);
  const roomAt=(x,y)=>{const tx=Math.floor(x/T),ty=Math.floor(y/T);for(const r of ROOMS)if(tx>=r.x0&&tx<=r.x1&&ty>=r.y0&&ty<=r.y1)return r;return null;};

  // 立食のテーブル（料理はなくならない）
  const tables=[];const platters=[];
  for(const tx of [22,27,36,41])for(const ty of [14,19,24]){tables.push([tx,ty,tx,ty]);carve(tx,ty,tx,ty,2);platters.push({x:(tx+.5)*T,y:(ty+.5)*T,food:Math.floor(R()*5),food2:Math.floor(R()*5)});}
  // 談話室にも小さい立ち飲みテーブル
  for(const [tx,ty] of [[28,4],[34,6],[6,20],[12,20],[5,6],[19,6],[27,36],[36,36]]){tables.push([tx,ty,tx,ty]);carve(tx,ty,tx,ty,2);platters.push({x:(tx+.5)*T,y:(ty+.5)*T,food:Math.floor(R()*5),food2:Math.floor(R()*5)});}
  // 肖像画
  const portraits=[];
  for(const x of [3,6,9,12,15]){if(cell(x,10)===1)portraits.push({x:(x+.5)*T,y:11*T+4,wall:-1,defaced:false,noticed:false,face:Math.floor(R()*4)});portraits.push({x:(x+.5)*T,y:30*T-4,wall:1,defaced:false,noticed:false,face:Math.floor(R()*4)});}
  for(const x of [11,14])if(cell(x,10)===1&&!portraits.some(p=>p.wall<0&&Math.abs(p.x-(x+.5)*T)<T))portraits.push({x:(x+.5)*T,y:11*T+4,wall:-1,defaced:false,noticed:false,face:Math.floor(R()*4)});
  for(const x of [21,24,39,42])portraits.push({x:(x+.5)*T,y:11*T+4,wall:-1,defaced:false,noticed:false,face:Math.floor(R()*4)});
  // お宝
  const ITEM={
    fishbowl:{pts:32,dur:2.5,grow:.12,name:'金魚鉢'},
    toilet:{pts:62,dur:4,grow:.3,name:'金の便器'},
    clock:{pts:85,dur:5,grow:.45,name:'大時計'},
    armor:{pts:110,dur:6,grow:.55,name:'甲冑'},
    bear:{pts:135,dur:6.5,grow:.65,name:'熊の剥製'},
    piano:{pts:190,dur:11,grow:1.0,name:'ピアノ'},
    car:{pts:270,dur:14,grow:1.6,name:'高級車'}
  };
  if(opts.items)for(const k in opts.items)Object.assign(ITEM[k],opts.items[k]);
  const items=[];let itemId=0,itemsVerN=0;
  const SPOTS=[[49,14],[53,14],[57,14],[60,14],[49,20],[54,20],[59,20],[51,25],[57,25],[3,15],[9,25],[15,15],[20,12],[43,12],[20,28],[43,28],[35,8],[25,37],[38,37],[22,2]];
  const inVault=([x,y])=>x>=46&&y>=11&&y<=29;
  function spawnItem(kind,tx,ty,w,h,fixed){w=w||1;h=h||1;carve(tx,ty,tx+w-1,ty+h-1,2);const it=Object.assign({id:++itemId,kind,tx,ty,tw:w,th:h,x:(tx+w/2)*T,y:(ty+h/2)*T,w:w*T,h:h*T,taken:false,fixed:fixed||null},ITEM[kind]);items.push(it);itemsVerN++;return it;}
  const smallKind=()=>{const k=R();return k<.28?'fishbowl':k<.52?'toilet':k<.72?'clock':k<.88?'armor':'bear';};
  const spotFree=([x,y])=>!items.some(i=>i.tx===x&&i.ty===y)&&cell(x,y)===0;
  { const v=SPOTS.filter(inVault).sort(()=>R()-.5).slice(0,6), o=SPOTS.filter(s=>!inVault(s)).sort(()=>R()-.5).slice(0,6); for(const [x,y] of v.concat(o))spawnItem(smallKind(),x,y); }
  spawnItem('piano',10,3,4,3,[10,3,4,3]);spawnItem('car',41,3,5,4,[41,3,5,4]);spawnItem('car',52,3,5,4,[52,3,5,4]);
  const respawns=[];
  const FEAST_SPOTS=[[31,18]]; // 大広間の真ん中。パーティーのケーキは8個しかない
  const feasts=[];let feastId=0,feastVerN=0;const feastWait=[];
  function spawnFeast(){const used=new Set(feasts.map(f=>f.spot));const cand=FEAST_SPOTS.filter((s,i)=>!used.has(i)&&cell(s[0],s[1])===0&&cell(s[0]+1,s[1])===0&&cell(s[0],s[1]+1)===0&&cell(s[0]+1,s[1]+1)===0&&!chars.some(c=>c.caught<=0&&c.x>(s[0]-.3)*T&&c.x<(s[0]+2.3)*T&&c.y>(s[1]-.3)*T&&c.y<(s[1]+2.3)*T));
    if(!cand.length){feastWait.push(2);return;}const sp=pick(cand),i=FEAST_SPOTS.indexOf(sp);carve(sp[0],sp[1],sp[0]+1,sp[1]+1,2);if(typeof calcNear==='function')calcNear();
    feasts.push({id:++feastId,spot:i,kind:'cake',tx:sp[0],ty:sp[1],x:(sp[0]+1)*T,y:(sp[1]+1)*T,w:2*T,h:2*T,left:TUNE.feastBites,isFeast:true});feastVerN++;}

  // 立ち寄り先
  for(const p of platters)p.left=0;
  const pois=[];
  for(const p of platters)for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;pois.push({type:'nibble',x:p.x+Math.cos(a)*50,y:p.y+Math.sin(a)*50,face:a+Math.PI,obj:p,w:1.2});}
  for(const p of portraits)pois.push({type:'view',x:p.x,y:p.y-p.wall*62,face:p.wall<0?-Math.PI/2:Math.PI/2,obj:p,w:1.4});
  for(const it of items)pois.push({type:'view',x:it.x,y:it.y+it.h/2+36,face:-Math.PI/2,obj:it,w:1.4});
  for(const r of ROOMS)for(let i=0;i<8;i++){const x=rr(r.x0+1,r.x1)*T,y=rr(r.y0+1,r.y1)*T;if(cell(Math.floor(x/T),Math.floor(y/T))===0)pois.push({type:'chat',x,y,face:null,w:r.id==='entrance'?0.6:1});}
  const poiTotal=pois.reduce((s,p)=>s+p.w,0);
  const pickPoi=()=>{let k=R()*poiTotal;for(const p of pois){k-=p.w;if(k<=0)return p;}return pois[0];};

  // 経路探索
  const near=new Uint8Array(COLS*ROWS);
  const calcNear=()=>{for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){let n=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(cell(x+dx,y+dy)!==0)n++;near[gi(x,y)]=n;}};
  calcNear();
  const gArr=new Float32Array(COLS*ROWS),from=new Int32Array(COLS*ROWS),stamp=new Uint32Array(COLS*ROWS),closed=new Uint32Array(COLS*ROWS);let st=0;
  function nearestFree(tx,ty){if(cell(tx,ty)===0)return[tx,ty];let best=null,bd=1e9;for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const x=tx+dx,y=ty+dy;if(cell(x,y)===0){const d=dx*dx+dy*dy;if(d<bd){bd=d;best=[x,y];}}}return best;}
  function astar(sx,sy,tx,ty){
    const s=nearestFree(sx,sy),t=nearestFree(tx,ty);if(!s||!t)return null;
    st++;const si=gi(s[0],s[1]),ti=gi(t[0],t[1]);
    const heap=[];const push=(f,i)=>{heap.push([f,i]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}};
    const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return top;};
    const h=(i)=>{const x=i%COLS,y=(i/COLS)|0;const dx=Math.abs(x-t[0]),dy=Math.abs(y-t[1]);return Math.max(dx,dy)+0.414*Math.min(dx,dy);};
    stamp[si]=st;gArr[si]=0;from[si]=-1;push(h(si),si);
    while(heap.length){const [,i]=pop();if(closed[i]===st)continue;closed[i]=st;if(i===ti)break;
      const x=i%COLS,y=(i/COLS)|0;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(cell(nx,ny)!==0)continue;if(dx&&dy&&(cell(x+dx,y)!==0||cell(x,y+dy)!==0))continue;
        const ni=gi(nx,ny);if(closed[ni]===st)continue;const c=gArr[i]+(dx&&dy?1.414:1)+(near[ni]>0?1.2:0);
        if(stamp[ni]!==st||c<gArr[ni]){stamp[ni]=st;gArr[ni]=c;from[ni]=i;push(c+h(ni),ni);}}}
    if(closed[ti]!==st)return null;
    const out=[];for(let i=ti;i!==-1;i=from[i])out.push({x:(i%COLS+.5)*T,y:(((i/COLS)|0)+.5)*T});
    return out.reverse();
  }
  function walkable(x,y){return cell(Math.floor(x/T),Math.floor(y/T))===0;}
  function clearLine(x0,y0,x1,y1,rad){const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy);if(L<1)return true;const nx=-dy/L*rad,ny=dx/L*rad;const n=Math.ceil(L/12);for(let k=0;k<=n;k++){const x=x0+dx*k/n,y=y0+dy*k/n;if(!walkable(x,y)||!walkable(x+nx,y+ny)||!walkable(x-nx,y-ny))return false;}return true;}
  function los(x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy);const n=Math.ceil(L/14);for(let k=1;k<n;k++){if(cell(Math.floor((x0+dx*k/n)/T),Math.floor((y0+dy*k/n)/T))===1)return false;}return true;}

  // キャラ
  const chars=[],npcs=[],butlers=[],players=[];
  const S={time:0,over:false,events:[],chars,human:null,ranking:null,tune:TUNE};
  Object.defineProperty(S,'feastVer',{get:()=>feastVerN});S.feasts=feasts;
  Object.defineProperty(S,'itemsVer',{get:()=>itemsVerN});
  let nid=0,actId=0;
  const setR=c=>{c.r=15*Math.pow(c.size,0.75);};
  function mk(kind,role,x,y,size){const c={id:nid++,kind,role,x,y,size:size||1,r:13,face:rr(0,6.28),path:null,pi:0,moving:0,stuckT:0,lx:x,ly:y,act:null,susp:0,score:0,caught:0,cool:0,flash:0,anim:rr(0,9),hand:0,handT:0,mem:{},human:false,brain:{state:'idle',t:0,repT:0},nb:{state:'idle'},walk:rr(155,200),
    bites:0,throws:0,tcool:0,down:0,kx:0,ky:0,steals:0,stolePts:0,defaces:0,photos:0,catches:0,wrong:0,served:0,timesCaught:0,seenT:0};setR(c);chars.push(c);return c;}
  const spawnPt=(roomIds)=>{for(let k=0;k<200;k++){const r=pick(roomIds?ROOMS.filter(r=>roomIds.includes(r.id)):ROOMS);const x=rr(r.x0+.6,r.x1+.4)*T,y=rr(r.y0+.6,r.y1+.4)*T;if(walkable(x,y)&&walkable(x+16,y)&&walkable(x-16,y)&&walkable(x,y+16)&&walkable(x,y-16))return{x,y};}return{x:31*T,y:34*T};};
  for(let i=0;i<TUNE.npcs;i++){const p=spawnPt(['gallery','hall','hall','vault','music','salon','entrance']);let s=rr(.85,1.2);if(R()<.25)s=rr(1.3,2.1);npcs.push(mk('npc','npc',p.x,p.y,s));}
  const ROLES=['gourmand','thief','vandal','paparazzi'];
  for(const role of ROLES){const p=spawnPt(['gallery','hall','vault','music','salon']);const c=mk('player',role,p.x,p.y,1);c.walk=TUNE.walk;players.push(c);}
  for(let i=0;i<TUNE.butlers;i++){const p=spawnPt(['hall','entrance']);const b=mk('butler','butler',p.x,p.y,1.05);butlers.push(b);}
  // 枠：0 食いしん坊 1 怪盗 2 落書き魔 3 パパラッチ 4,5 執事。人が入る枠は opts.humanSlots
  S.slots=players.concat(butlers);
  const hs=opts.humanSlots||(opts.humanRole?[opts.humanRole==='butler'?4:ROLES.indexOf(opts.humanRole)]:[]);
  for(const i of hs){const c=S.slots[i];if(c){c.human=true;if(!S.human)S.human=c;}}

  const wallFaces=[];
  for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++){if(cell(x,y)!==0)continue;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(cell(x+dx,y+dy)===1){wallFaces.push({x:(x+.5+dx*.1)*T,y:(y+.5+dy*.1)*T,r:15});break;}}
  const MIS={gulp:1,steal:1,deface:1,snatch:1};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const angDiff=(a,b)=>{let d=(a-b)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return Math.abs(d);};
  const speedMul=c=>1/(1+0.1*(c.size-1));
  const ev=(type,c,text,extra)=>{S.events.push(Object.assign({type,who:c?c.id:-1,text,x:c?c.x:0,y:c?c.y:0,t:S.time},extra||{}));};
  // 食べすぎかどうか（最初の数秒はふつうの客と同じ）
  const isMischief=c=>{const a=c.act;if(!a||!MIS[a.type])return false;if(a.type==='gulp')return a.t>TUNE.normalEat;return true;};

  function canSee(b,x,y,r){const dx=x-b.x,dy=y-b.y,d=Math.hypot(dx,dy);if(d>TUNE.viewRange+r)return false;if(d<b.r+r+24)return true;if(angDiff(Math.atan2(dy,dx),b.face)>TUNE.viewAngle)return false;return los(b.x,b.y,x,y);}

  function goTo(c,x,y){const p=astar(Math.floor(c.x/T),Math.floor(c.y/T),Math.floor(x/T),Math.floor(y/T));if(!p){c.path=null;return false;}if(walkable(x,y))p.push({x,y});
    // 間引き
    const out=[{x:c.x,y:c.y}];let i=0;const pts=[{x:c.x,y:c.y}].concat(p);
    while(i<pts.length-1){let j=Math.min(pts.length-1,i+14);while(j>i+1&&!clearLine(pts[i].x,pts[i].y,pts[j].x,pts[j].y,c.r*0.85))j--;out.push(pts[j]);i=j;}
    c.path=out;c.pi=1;c.stuckT=0;c.lx=c.x;c.ly=c.y;return true;}
  function turnTo(c,a,dt,k){let d=a-c.face;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;c.face+=d*Math.min(1,dt*(k||8));}
  function follow(c,dt,sp){if(!c.path){c.moving=0;return'done';}
    const t=c.path[c.pi];if(!t){c.path=null;c.moving=0;return'done';}
    const dx=t.x-c.x,dy=t.y-c.y,d=Math.hypot(dx,dy);
    if(d<10){c.pi++;if(c.pi>=c.path.length){c.path=null;c.moving=0;return'done';}return'moving';}
    const s=sp*speedMul(c);c.x+=dx/d*Math.min(d,s*dt);c.y+=dy/d*Math.min(d,s*dt);c.moving=s;turnTo(c,Math.atan2(dy,dx),dt,8);
    c.stuckT+=dt;if(c.stuckT>1.2){const m=Math.hypot(c.x-c.lx,c.y-c.ly);c.stuckT=0;c.lx=c.x;c.ly=c.y;if(m<10){c.path=null;c.moving=0;return'stuck';}}
    return'moving';}

  function collide(c){const r=c.r;const x0=Math.floor((c.x-r)/T),x1=Math.floor((c.x+r)/T),y0=Math.floor((c.y-r)/T),y1=Math.floor((c.y+r)/T);
    for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){if(cell(tx,ty)===0)continue;const nx=Math.max(tx*T,Math.min(c.x,tx*T+T)),ny=Math.max(ty*T,Math.min(c.y,ty*T+T));const dx=c.x-nx,dy=c.y-ny,d=Math.hypot(dx,dy);
      if(d<r){if(d<0.01){c.y+=1;continue;}c.x+=dx/d*(r-d);c.y+=dy/d*(r-d);}}}
  function knock(o,a){if(o.caught>0||o.down>0)return;const dx=o.x-a.x,dy=o.y-a.y,d=Math.hypot(dx,dy)||1;
    const pw=TUNE.knockPow*Math.sqrt(a.size/o.size)*(a.moving>TUNE.walk*TUNE.knockRun?1.3:1);o.kx=dx/d*pw;o.ky=dy/d*pw;o.down=o.kind==='butler'?TUNE.butlerDown:TUNE.downTime;
    cancelAct(o);o.path=null;ev('bump',o,'',{by:a.id});
    if(o.kind==='butler'&&!o.human){o.mem[a.id]={t:S.time,x:a.x,y:a.y};a.susp+=.8;}
    for(const b of butlers)if(!b.human&&b!==o&&canSee(b,a.x,a.y,a.r)){a.susp+=.35;b.mem[a.id]={t:S.time,x:a.x,y:a.y};}}
  function separate(){for(let i=0;i<chars.length;i++){const a=chars[i];if(a.caught>0)continue;for(let j=i+1;j<chars.length;j++){const b=chars[j];if(b.caught>0)continue;const dx=b.x-a.x,dy=b.y-a.y;const m=a.r+b.r-4;if(Math.abs(dx)>m||Math.abs(dy)>m)continue;const d=Math.hypot(dx,dy);if(d<m&&d>0.01){const run=TUNE.walk*TUNE.knockRun;
        if(a.moving>run&&a.size>=b.size*.8&&b.down<=0&&a.down<=0)knock(b,a);else if(b.moving>run&&b.size>=a.size*.8&&a.down<=0&&b.down<=0)knock(a,b);
        else if(a.size>b.size*1.8&&a.moving>5&&b.down<=0)knock(b,a);else if(b.size>a.size*1.8&&b.moving>5&&a.down<=0)knock(a,b);
        const p=(m-d)/2*0.6;const wa=a.act?0.3:1,wb=b.act?0.3:1;a.x-=dx/d*p*wa;a.y-=dy/d*p*wa;b.x+=dx/d*p*wb;b.y+=dy/d*p*wb;}}}}

  function rectDist(c,it){const dx=Math.max(it.x-it.w/2-c.x,0,c.x-(it.x+it.w/2)),dy=Math.max(it.y-it.h/2-c.y,0,c.y-(it.y+it.h/2));return Math.hypot(dx,dy);}
  function busyObj(o,me){for(const c of chars)if(c!==me&&c.act&&c.act.obj===o&&MIS[c.act.type])return true;return false;}
  // 壁の落書き：キャラのすぐ横の壁の面に描く
  const marks=[];let markId=0;S.marks=marks;S.marksVer=0;
  function wallSpot(c){const cx=Math.floor(c.x/T),cy=Math.floor(c.y/T);let best=null,bd=1e9;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){if(cell(cx+dx,cy+dy)!==1)continue;
      const fx=dx?(dx>0?(cx+1)*T:cx*T):c.x, fy=dy?(dy>0?(cy+1)*T:cy*T):c.y; const d=Math.hypot(fx-c.x,fy-c.y);
      if(d>c.r+30||d>=bd)continue;
      if(marks.some(m=>Math.hypot(m.x-fx,m.y-fy)<55)||portraits.some(p=>Math.hypot(p.x-fx,p.y-fy)<60))continue;
      bd=d;best={kind:'wall',x:fx,y:fy,nx:-dx,ny:-dy,isWall:true};}
    return best;}
  function findTarget(c){
    if(c.role==='gourmand'){let best=null,bd=1e9;for(const f of feasts){if(busyObj(f,c))continue;const d=rectDist(c,f);if(d<c.r+30&&d<bd){bd=d;best=f;}}for(const n of npcs){if(!n.plate||n.caught>0||n.down>0||busyObj(n,c))continue;const d=dist(c,n)-c.r-n.r;if(d<26&&d<bd){bd=d;best=n;}}return best;}
    if(c.role==='thief'){let best=null,bd=1e9;for(const it of items){if(it.taken||busyObj(it,c))continue;const d=rectDist(c,it);if(d<c.r+30&&d<bd){bd=d;best=it;}}if(best)return best;for(const n of npcs){if(!n.hair||n.caught>0||n.down>0||busyObj(n,c))continue;const d=dist(c,n)-c.r-n.r;if(d<26&&d<bd){bd=d;best=n;}}return best;}
    if(c.role==='vandal'){let best=null,bd=1e9;for(const p of portraits){if(p.defaced||busyObj(p,c))continue;const d=dist(c,p);if(d<c.r+36&&d<bd){bd=d;best=p;}}return best||wallSpot(c);}
    return null;}
  function startMischief(c,o){
    if(c.role==='gourmand'&&o.kind==='npc'){c.act={type:'snatch',obj:o,t:0,dur:TUNE.snatchDur,snapped:{},id:++actId};c.face=Math.atan2(o.y-c.y,o.x-c.x);o.act={type:'look',t:0,dur:TUNE.snatchDur+.6,base:Math.atan2(c.y-o.y,c.x-o.x)};o.path=null;}
    else if(c.role==='gourmand'){c.act={type:'gulp',obj:o,t:0,dur:1e9,bite:0,snapped:{},id:++actId};c.face=Math.atan2(o.y-c.y,o.x-c.x);}
    else if(c.role==='thief'&&o.kind==='npc'){c.act={type:'snatch',obj:o,t:0,dur:TUNE.snatchDur,snapped:{},id:++actId,wig:true};o.act={type:'look',t:0,dur:TUNE.snatchDur+.6,base:Math.atan2(c.y-o.y,c.x-o.x)};o.path=null;}
    else if(c.role==='thief')c.act={type:'steal',obj:o,t:o.prog||0,dur:o.dur,snapped:{},id:++actId};
    else if(c.role==='vandal')c.act={type:'deface',obj:o,t:o.prog||0,dur:o.isWall?TUNE.wallDur:TUNE.defaceDur,snapped:{},id:++actId};
    if(c.act&&c.role!=='gourmand')c.face=Math.atan2(o.y-c.y,o.x-c.x);
  }
  function cancelAct(c){const a=c.act;if(a&&(a.type==='steal'||a.type==='deface'))a.obj.prog=a.t;c.act=null;}
  function grow(c,g){c.size=Math.min(8,c.size+g);setR(c);}
  function freeItem(it){carve(it.tx,it.ty,it.tx+it.tw-1,it.ty+it.th-1,0);calcNear();}
  function updAct(c,dt){const a=c.act;if(!a)return;a.t+=dt;
    if(a.type==='look')c.face=a.base+Math.sin(a.t*2.4)*1.2;
    if(a.type==='gulp'){if(a.obj.left<=0||(a.obj.isFeast&&!feasts.includes(a.obj))){c.act=null;return;}const cake=a.obj.isFeast,every=cake?TUNE.cakeEvery:TUNE.biteEvery,pts=cake?TUNE.cakePts:TUNE.bitePts;a.bite+=dt;if(a.bite>=every){a.bite-=every;c.score+=pts;c.bites++;a.obj.left--;grow(c,cake?TUNE.cakeGrow:TUNE.biteGrow);ev('bite',c,'+'+pts,{cake});
      // 食べすぎると、げっぷが勝手に出る
      if(c.size>1.6&&R()<TUNE.burpChance*(c.size-1.4))shout(c,'burp',true);
      if(a.obj.left<=0){c.act=null;ev('empty',c,'');if(a.obj.isFeast){const f=a.obj;feasts.splice(feasts.indexOf(f),1);carve(f.tx,f.ty,f.tx+1,f.ty+1,0);calcNear();feastVerN++;feastWait.push(TUNE.cakeBack);}}}
      if(a.obj.isFeast)feastVerN++;return;}
    if(a.type==='snatch'){const n=a.obj;if((a.wig?!n.hair:!n.plate)||n.caught>0||dist(c,n)-c.r-n.r>40){c.act=null;return;}}
    if(a.type==='steal'&&a.obj.taken){c.act=null;return;}
    // 大きいお宝を盗んでいると、物音が出る
    if(a.type==='steal'&&a.obj.pts>=TUNE.noisyPts){a.noise=(a.noise||0)+dt;if(a.noise>=TUNE.noiseEvery){a.noise=0;ev('noise',c,'ガタン');
      alertButlers(c.x,c.y);}}
    if(a.type==='deface'&&!a.obj.isWall&&a.obj.defaced){c.act=null;return;}
    if(a.t>=a.dur){c.act=null;
      if(a.type==='snatch'&&a.wig){const n=a.obj;n.hair=false;c.score+=TUNE.wigPts;c.steals++;c.stolePts+=TUNE.wigPts;grow(c,.05);ev('wig',c,'+'+TUNE.wigPts,{victim:n.id});n.shoutAt=S.time;ev('shout',n,'',{kind:'angry',x:n.x,y:n.y});alertButlers(n.x,n.y);n.act={type:'look',t:0,dur:1.5,base:Math.atan2(c.y-n.y,c.x-n.x)};}
      else if(a.type==='snatch'){const n=a.obj;n.plate=false;c.score+=TUNE.snatchPts;c.bites++;grow(c,TUNE.snatchGrow);ev('snatch',c,'+'+TUNE.snatchPts,{victim:n.id});n.shoutAt=S.time;
        // 取られた客は怒って叫ぶ。近くの執事が寄ってくる
        ev('shout',n,'',{kind:'angry',x:n.x,y:n.y});alertButlers(n.x,n.y);n.act={type:'look',t:0,dur:1.5,base:Math.atan2(c.y-n.y,c.x-n.x)};
        if(c.size>1.6&&R()<TUNE.burpChance*2*(c.size-1.4))shout(c,'burp',true);}
      else if(a.type==='steal'){const it=a.obj;it.taken=true;freeItem(it);items.splice(items.indexOf(it),1);itemsVerN++;respawns.push(it.fixed?{t:60,kind:it.kind,fixed:it.fixed}:{t:rr(15,25),from:roomAt(it.x,it.y)});c.score+=it.pts;c.steals++;c.stolePts+=it.pts;grow(c,it.grow);ev('steal',c,it.name+'をいただいた +'+it.pts,{pts:it.pts});}
      else if(a.type==='deface'&&a.obj.isWall){if(marks.length>=TUNE.maxMarks)marks.shift();const o=a.obj;marks.push({id:++markId,x:o.x,y:o.y,nx:o.nx,ny:o.ny,k:Math.floor(R()*4),noticed:false,cleanT:0});S.marksVer++;c.score+=TUNE.wallPts;c.defaces++;ev('deface',c,'落書きした +'+TUNE.wallPts);}
      else if(a.type==='deface'){a.obj.defaced=true;a.obj.noticed=false;c.score+=TUNE.defacePts;c.defaces++;ev('deface',c,'落書きした +'+TUNE.defacePts);}
      else if(a.type==='serve'){}
    }}
  function photo(c){c.flash=0.35;c.cool=TUNE.photoCool;let pts=0;const what=[];
    for(const o of chars){if(o===c||o.caught>0)continue;const d=dist(c,o);if(d>TUNE.photoRange+o.r)continue;if(d>c.r+o.r+20&&angDiff(Math.atan2(o.y-c.y,o.x-c.x),c.face)>0.9)continue;if(!los(c.x,c.y,o.x,o.y))continue;
      o.snapBy=o.snapBy||{};if(S.time-(o.snapBy[c.id]||-99)<TUNE.snapGap)continue;
      let p=0;if(isMischief(o)&&!o.act.snapped[c.id]){p+=TUNE.photoPts;o.act.snapped[c.id]=1;what.push('mis');}
      if(o.down>0){p+=o.kind==='butler'?TUNE.photoButlerDown:TUNE.photoDown;what.push('down');}
      if(S.time-(o.shoutAt||-99)<1.5){p+=TUNE.photoShout;what.push('shout');}
      if(o.size>2.5){p+=TUNE.photoFat;what.push('fat');}
      if(o.kind==='npc'&&!o.hair){p+=TUNE.photoBald;what.push('bald');}
      if(p>0){o.snapBy[c.id]=S.time;pts+=p;}}
    if(pts){c.score+=pts;c.photos++;}
    ev('photo',c,'+'+pts,{pts,what});
    for(const b of butlers)if(!b.human&&canSee(b,c.x,c.y,c.r)){c.susp+=TUNE.suspFlash;b.mem[c.id]={t:S.time,x:c.x,y:c.y};}
  }
  // 物音がした場所へ、近くの執事が見に行く
  function alertButlers(x,y){for(const b of butlers){if(b.human||Math.hypot(b.x-x,b.y-y)>TUNE.noiseRange)continue;if(b.brain.state==='chase'&&b.brain.chase!=null)continue;b.act=null;b.face=Math.atan2(y-b.y,x-b.x);if(goTo(b,x+rr(-50,50),y+rr(-50,50)))b.brain.task={type:'noise'};}}
  // でかい声（げっぷ・叫び声）：まわりの客も執事も、声のした方を見に集まる
  function shout(c,kind,forced){if(!forced)c.tcool=TUNE.shoutCool;c.shoutAt=S.time;c.throws=(c.throws||0)+1;
    ev('shout',c,'',{kind:kind||(R()<.5?'burp':'scream'),x:c.x,y:c.y});
    alertButlers(c.x,c.y);
    for(const n of npcs){if(n.caught>0||n.down>0)continue;const d=Math.hypot(n.x-c.x,n.y-c.y);if(d>TUNE.shoutRange||d<10)continue;if(!los(n.x,n.y,c.x,c.y)&&d>250)continue;
      const a=Math.atan2(n.y-c.y,n.x-c.x),rad=rr(70,150);n.act=null;n.brain.state='go';n.brain.poi={type:'view',face:a+Math.PI,obj:null};goTo(n,c.x+Math.cos(a)*rad,c.y+Math.sin(a)*rad);}
    for(const b of butlers)if(!b.human&&canSee(b,c.x,c.y,c.r)){c.susp+=TUNE.suspShout;b.mem[c.id]={t:S.time,x:c.x,y:c.y};}
  }
  function rivalMis(c){let best=null,bd=1e9;for(const o of players){if(o===c||o.caught>0||!isMischief(o))continue;const d=dist(c,o);if(d<260&&d<bd&&los(c.x,c.y,o.x,o.y)){bd=d;best=o;}}return best;}
  function catchIt(b,c){
    if(c.kind==='player'){b.score+=TUNE.catchPts;b.catches++;const lost=c.score-Math.floor(c.score/2);c.score=Math.floor(c.score/2);c.caught=3;c.timesCaught++;cancelAct(c);c.size=1;setR(c);c.susp=0;c.path=null;c.brain={state:'blend',t:3,repT:0};c.nb={state:'idle'};ev('catch',c,'捕まった',{by:b.id,lost});}
    else{b.score+=TUNE.wrongPts;b.wrong++;c.susp=0;c.act=null;ev('wrong',b,'人ちがいだった '+TUNE.wrongPts,{target:c.id});b.brain.cool=2.5;}
    b.act={type:'serve',t:0,dur:0.6};
  }
  function respawn(c){const p=spawnPt(['entrance']);c.x=p.x;c.y=p.y;c.path=null;c.act=null;c.brain={state:'blend',t:rr(1,3),repT:0};ev('back',c,'玄関から戻った');}
  function tryCatch(b){let best=null,bd=1e9;for(const c of chars){if(c.kind==='butler'||c.caught>0)continue;const d=dist(b,c)-c.r-b.r;if(d<22&&d<bd){bd=d;best=c;}}if(best)catchIt(b,best);else ev('miss',b,'となりにだれもいない');}
  function serveTouch(b){for(const n of npcs)if(n.hand&&dist(b,n)<b.r+n.r+22){n.hand=0;b.score+=TUNE.servePts;b.served++;ev('serve',b,'飲み物を配った +'+TUNE.servePts);}}

  // 危ないかどうか（ボット用）
  function danger(c,strict){if(c.human)return false;const now=S.time;if(!c.dz||now>=c.dz.until){c.dz={until:now+rr(0.4,0.9),ok:butlers.map(()=>R()<c.aware)};}
    for(let i=0;i<butlers.length;i++){const b=butlers[i];if(!c.dz.ok[i])continue;const d=dist(b,c);if(d<(strict?170:130))return true;if(d<(strict?420:370)&&angDiff(Math.atan2(c.y-b.y,c.x-b.x),b.face)<(strict?1.35:1.05)&&los(b.x,b.y,c.x,c.y))return true;}return false;}

  // ふつうの客の動き
  function npcStep(c,dt,B){
    if(c.act){c.moving=0;return;}
    if(B.state==='go'){const r=follow(c,dt,c.walk);if(r!=='moving'){const p=B.poi;if(p&&r==='done'){if(p.face!=null)c.face=p.face;c.act={type:p.type,t:0,dur:p.type==='nibble'?rr(3,9):rr(2.5,8),obj:p.obj};}B.state='idle';}return;}
    let p=pickPoi();const cur=roomAt(c.x,c.y);if(cur&&R()<0.55){for(let k=0;k<6;k++){const q=pickPoi();if(roomAt(q.x,q.y)===cur){p=q;break;}}}
    B.poi=p;if(goTo(c,p.x+rr(-12,12),p.y+rr(-8,8)))B.state='go';else B.state='idle';
  }

  function chooseTarget(c){
    if(c.role==='gourmand'){let best=null,bd=1e9;for(const n of npcs){if(!n.plate||n.caught>0)continue;const d=dist(c,n)+rr(0,200);if(d<bd){bd=d;best=n;}}for(const f of feasts){const d=dist(c,f)*.8+rr(0,300);if(d<bd){bd=d;best=f;}}return best;}
    if(c.role==='thief'){let best=null,bv=-1;for(const it of items){if(it.taken||busyObj(it,c))continue;const v=it.pts*c.greed/(dist(c,it)+400)+rr(0,0.05);if(v>bv){bv=v;best=it;}}return best;}
    if(c.role==='vandal'){let best=null,bd=1e9;for(const p of portraits){if(p.defaced||busyObj(p,c))continue;const d=dist(c,p)+rr(0,250);if(d<bd){bd=d;best=p;}}
      if(!best||R()<0.45){for(let k=0;k<12;k++){const q=wallFaces[Math.floor(R()*wallFaces.length)];if(Math.hypot(q.x-c.x,q.y-c.y)>700)continue;const s=wallSpot(q);if(s){s.stand=q;return s;}}}return best;}
  }
  function approach(c,t){if(t.isWall)return{x:t.stand.x,y:t.stand.y};if(c.role==='gourmand'){const a=Math.atan2(c.y-t.y,c.x-t.x),k=t.isFeast?T*1.1+c.r+6:t.r+c.r+12;return{x:t.x+Math.cos(a)*k,y:t.y+Math.sin(a)*k};}if(c.role==='vandal')return{x:t.x,y:t.y-t.wall*(c.r+12)};
    const pts=[[0,1],[0,-1],[1,0],[-1,0]];for(const [ax,ay] of pts){const x=t.x+ax*(t.w/2+c.r+8),y=t.y+ay*(t.h/2+c.r+8);if(walkable(x,y))return{x,y};}return{x:t.x,y:t.y+t.h/2+c.r+8};}
  function valid(c,t){if(!t)return false;if(c.role==='thief'&&t.kind==='npc')return t.hair&&t.caught<=0;if(c.role==='gourmand')return t.isFeast?feasts.includes(t)&&t.left>0:t.plate&&t.caught<=0;if(t.isWall)return !marks.some(m=>Math.hypot(m.x-t.x,m.y-t.y)<55);if(c.role==='thief')return!t.taken&&items.includes(t)&&!busyObj(t,c);if(c.role==='vandal')return!t.defaced&&!busyObj(t,c);return true;}
  function inReach(c,t){if(t.isWall)return Math.hypot(c.x-t.stand.x,c.y-t.stand.y)<14;if(c.role==='thief')return rectDist(c,t)<c.r+28;if(c.role==='gourmand')return t.isFeast?rectDist(c,t)<c.r+28:dist(c,t)-c.r-t.r<24;return dist(c,t)<c.r+34;}
  function blend(c,t){c.brain.state='blend';c.brain.t=t;}

  function botStep(c,dt){const B=c.brain;B.t-=dt;
    if(c.role==='paparazzi')return papStep(c,dt);
    // ほかのプレイヤーの悪さを見たら、そばで叫んで執事を呼ぶ
    if(!(c.tcool>0)&&R()<dt*TUNE.botShout){const t=rivalMis(c);if(t)shout(c);}
    if(c.act){
      if(c.act.type==='gulp'){B.eatT-=dt;if(B.eatT<=0||(c.act.t>TUNE.normalEat-0.5&&danger(c,false)&&R()<dt*c.nerve)){c.act=null;blend(c,rr(2,6));}}
      else if(MIS[c.act.type]){if(c.act.t/c.act.dur<0.85&&danger(c,false)&&R()<dt*c.nerve){cancelAct(c);blend(c,rr(2,4));}}
      c.moving=0;return;}
    if(B.state==='blend'){if(B.t>0){npcStep(c,dt,c.nb);return;}B.state='plan';}
    if(B.state==='plan'){const t=chooseTarget(c);if(!t){blend(c,rr(3,6));return;}B.target=t;const p=approach(c,t);if(!goTo(c,p.x,p.y)){blend(c,2);return;}B.state='goto';B.wait=0;return;}
    if(B.state==='goto'){if(!valid(c,B.target)){B.state='plan';return;}
      if(B.target.kind==='npc'){B.rep=(B.rep||0)-dt;if(B.rep<=0){B.rep=.6;const p=approach(c,B.target);goTo(c,p.x,p.y);}}if(inReach(c,B.target)&&(!c.path||c.pi>=c.path.length-1)){c.path=null;B.state='wait';return;}const r=follow(c,dt,TUNE.walk);if(r==='stuck')B.state='plan';else if(r==='done'){if(inReach(c,B.target))B.state='wait';else B.state='plan';}return;}
    if(B.state==='wait'){if(!valid(c,B.target)){B.state='plan';return;}if(c.role==='gourmand'&&B.target.kind==='npc'&&!inReach(c,B.target)){B.state='goto';return;}c.moving=0;B.wait+=dt;
      if(!danger(c,true)||(c.role==='gourmand'&&B.target.isFeast&&R()<dt*0.5)){if(c.role==='gourmand'&&B.target.kind==='npc'&&!inReach(c,B.target)){B.state='goto';return;}startMischief(c,B.target);B.eatT=rr(4,13);B.state='after';return;}
      if(B.wait>7)blend(c,rr(2,5));return;}
    if(B.state==='after'){blend(c,rr(3,7));}
  }
  function papStep(c,dt){const B=c.brain;
    if(c.act){if(c.act.type==='nibble'||c.act.type==='view'||c.act.type==='chat'){if(nearestMis(c,650))c.act=null;else{c.moving=0;return;}}else{c.moving=0;return;}}
    const t=nearestMis(c,650);
    if(t){const d=dist(c,t);
      if(d<TUNE.photoRange-20&&los(c.x,c.y,t.x,t.y)){c.path=null;c.moving=0;turnTo(c,Math.atan2(t.y-c.y,t.x-c.x),dt,12);
        if(c.cool<=0&&angDiff(Math.atan2(t.y-c.y,t.x-c.x),c.face)<0.5&&(!danger(c,false)||R()<dt*0.6))photo(c);return;}
      B.repT-=dt;if(B.repT<=0||!c.path){goTo(c,t.x,t.y);B.repT=0.6;}follow(c,dt,TUNE.walk);return;}
    npcStep(c,dt,c.nb);
  }
  function nearestMis(c,range){let best=null,bd=1e9;for(const o of chars){if(o===c||o.caught>0)continue;const funny=(isMischief(o)&&!o.act.snapped[c.id])||o.down>0||S.time-(o.shoutAt||-99)<1.2;if(!funny||S.time-((o.snapBy||{})[c.id]||-99)<TUNE.snapGap)continue;const d=dist(c,o);if(d<range&&d<bd&&los(c.x,c.y,o.x,o.y)){bd=d;best=o;}}return best;}

  // 見回りは部屋ごとに均等。いま居る部屋とほかの執事の居る部屋は避ける
  const PATROL=ROOMS.filter(r=>r.id!=='entrance');
  function patrolPoint(b){const here=roomAt(b.x,b.y);const others=butlers.filter(o=>o!==b).map(o=>roomAt(o.x,o.y));
    let cand=PATROL.filter(r=>r!==here&&!others.includes(r));if(!cand.length)cand=PATROL;const r=pick(cand);
    for(let k=0;k<50;k++){const x=rr(r.x0+1,r.x1)*T,y=rr(r.y0+1,r.y1)*T;if(walkable(x,y))return{x,y};}return{x:(r.x0+r.x1)/2*T,y:(r.y0+r.y1)/2*T};}
  function butlerStep(b,dt){const B=b.brain;B.cool=Math.max(0,(B.cool||0)-dt);B.repT-=dt;
    // 追う相手
    let tgt=null,bd=1e9;
    for(const c of chars){if(c.kind==='butler'||c.caught>0||c.susp<1)continue;const m=b.mem[c.id];if(!m||S.time-m.t>4)continue;const d=dist(b,c);if(d<bd){bd=d;tgt=c;}}
    if(tgt&&B.cool<=0&&!(b.act&&b.act.type==='serve')){
      b.act=null;B.state='chase';B.chase=tgt.id;
      const vis=canSee(b,tgt.x,tgt.y,tgt.r);
      if(vis&&dist(b,tgt)<b.r+tgt.r+16){catchIt(b,tgt);B.task=null;return;}
      const m=b.mem[tgt.id];const gx=vis?tgt.x:m.x,gy=vis?tgt.y:m.y;
      if(B.repT<=0||!b.path){goTo(b,gx,gy);B.repT=0.4;}
      if(follow(b,dt,TUNE.butlerRun)==='done'&&!vis){b.mem[tgt.id].t=-99;}
      return;}
    B.chase=null;
    if(b.act){b.moving=0;return;}
    // 歩きながら、ときどき急に振り返る
    B.turnT=(B.turnT==null?rr(3,7):B.turnT)-dt;
    if(B.turnT<=0&&b.moving>0){B.turnT=rr(TUNE.turnMin,TUNE.turnMax);b.act={type:'look',t:0,dur:rr(0.7,1.3),base:b.face+Math.PI+rr(-0.6,0.6)};b.face=b.act.base;return;}
    if(B.task){const k=B.task;
      if(k.type==='drink'){const n=k.n;if(!n.hand){B.task=null;return;}if(dist(b,n)<b.r+n.r+22){n.hand=0;b.score+=TUNE.servePts;b.served++;b.act={type:'serve',t:0,dur:0.8};B.task=null;return;}
        if(B.repT<=0||!b.path){goTo(b,n.x,n.y);B.repT=1;}follow(b,dt,TUNE.butlerWalk);return;}
      if(k.type==='patrol'||k.type==='noise'){const r=follow(b,dt,k.type==='noise'?TUNE.butlerRun:TUNE.butlerWalk);if(r!=='moving'){B.task=null;b.act={type:'look',t:0,dur:rr(1.5,3),base:b.face};}return;}
    }
    // 次の仕事
    const want=npcs.filter(n=>n.hand&&!butlers.some(o=>o!==b&&o.brain.task&&o.brain.task.n===n));
    if(want.length&&R()<TUNE.drinkChance){let best=null,bd2=1e9;for(const n of want){const d=dist(b,n);if(d<bd2){bd2=d;best=n;}}B.task={type:'drink',n:best};goTo(b,best.x,best.y);B.repT=1;return;}
    const p=patrolPoint(b);if(goTo(b,p.x,p.y))B.task={type:'patrol'};
  }

  function vision(dt){
    for(const b of butlers){if(b.human)continue;
      for(const c of chars){if(c===b||c.kind==='butler'||c.caught>0)continue;
        if(!canSee(b,c.x,c.y,c.r))continue;
        b.mem[c.id]={t:S.time,x:c.x,y:c.y};
        let add=0;const a=c.act;
        if(isMischief(c))add+=a.type==='gulp'?TUNE.suspEat:a.type==='steal'?TUNE.suspSteal:a.type==='snatch'?TUNE.suspSnatch:TUNE.suspDeface;
        if(c.size>TUNE.bigSize)add+=Math.min(TUNE.suspBigMax,TUNE.suspBig*(c.size-TUNE.bigSize));
        if(c.moving>TUNE.walk*1.25)add+=TUNE.suspRun;
        if(add>0)c.susp+=add*dt;
        if(c.human)c.seenT=S.time;
      }
      for(const m of marks)if(!m.noticed&&canSee(b,m.x+m.nx*4,m.y+m.ny*4,0)){m.noticed=true;m.cleanT=TUNE.cleanAfter;for(const c of chars)if(c.kind!=='butler'&&c.caught<=0&&dist(c,m)<200){c.susp+=.4;b.mem[c.id]={t:S.time,x:c.x,y:c.y};}}
      for(const p of portraits)if(p.defaced&&!p.noticed&&canSee(b,p.x,p.y,0)){p.noticed=true;p.cleanT=TUNE.cleanAfter;for(const c of chars)if(c.kind!=='butler'&&c.caught<=0&&dist(c,p)<230){c.susp+=.5;b.mem[c.id]={t:S.time,x:c.x,y:c.y};}ev('notice',b,'執事が落書きに気づいた');}
    }
    for(const c of chars)if(c.human&&c.kind!=='butler'){for(const b of butlers)if(canSee(b,c.x,c.y,c.r))c.seenT=S.time;}
  }

  function human(c,dt,inp){inp=inp||{};
    if(inp.aim){c.face=Math.atan2(inp.aim.y-c.y,inp.aim.x-c.x);}
    if(c.role==='butler'){if(inp.actPressed&&!c.act)tryCatch(c);}
    else if(c.role==='paparazzi'){if(inp.actPressed&&c.cool<=0)photo(c);}
    else{if(inp.actHeld){if(!c.act){const t=findTarget(c);if(t)startMischief(c,t);}}else if(c.act&&MIS[c.act.type])cancelAct(c);}
    if(inp.throwPressed&&c.role!=='butler'&&!(c.tcool>0))shout(c);
    if(c.act&&(MIS[c.act.type]||c.act.type==='serve')){c.moving=0;return;}
    let mx=inp.mx||0,my=inp.my||0;const l=Math.hypot(mx,my);
    if(l>0){const sp=(inp.run?(c.role==='butler'?TUNE.butlerRun+20:TUNE.run):(c.role==='butler'?TUNE.butlerWalk+10:TUNE.walk))*speedMul(c);c.x+=mx/l*sp*dt;c.y+=my/l*sp*dt;c.moving=sp;if(!inp.aim)turnTo(c,Math.atan2(my,mx),dt,10);}else c.moving=0;
    if(c.role==='butler')serveTouch(c);
  }

  for(let k=0;k<TUNE.feasts;k++)spawnFeast();
  for(const n of npcs){n.plate=R()<TUNE.plateShare;n.hair=true;}
  // ボットの性格
  for(const c of players){c.nerve=rr(3,6);c.greed=rr(0.8,1.3);c.aware=opts.aware!=null?opts.aware:rr(0.7,0.9);c.brain={state:'blend',t:rr(2,6),repT:0};}

  let drinkT=3;
  // inputs は {キャラid: 入力}。1人用は入力をそのまま渡してもよい
  function tickSpawns(dt){
    for(let i=respawns.length-1;i>=0;i--){const r=respawns[i];r.t-=dt;if(r.t>0)continue;
      if(r.fixed){const [x,y,w,h]=r.fixed;let ok=true;for(const c of chars)if(c.caught<=0&&c.x>x*T-20&&c.x<(x+w)*T+20&&c.y>y*T-20&&c.y<(y+h)*T+20)ok=false;if(!ok){r.t=2;continue;}spawnItem(r.kind,x,y,w,h,r.fixed);}
      else{const cand=SPOTS.filter(s=>spotFree(s)&&roomAt((s[0]+.5)*T,(s[1]+.5)*T)!==r.from&&!chars.some(c=>c.caught<=0&&Math.hypot(c.x-(s[0]+.5)*T,c.y-(s[1]+.5)*T)<45));if(!cand.length){r.t=2;continue;}const [x,y]=pick(cand);spawnItem(smallKind(),x,y);}
      calcNear();respawns.splice(i,1);}
    // ごちそう：食べきられたら、少しして別の場所に出す
    for(let i=feastWait.length-1;i>=0;i--){feastWait[i]-=dt;if(feastWait[i]<=0){feastWait.splice(i,1);spawnFeast();}}
    // 皿を持った客を、いつも全体の何割かに保つ（給仕が配る）
    S.plateT=(S.plateT||0)-dt;if(S.plateT<=0){S.plateT=rr(2,4);const n=npcs.filter(n=>n.plate).length;if(n<npcs.length*TUNE.plateShare){const c=npcs.filter(n=>!n.plate&&n.caught<=0);if(c.length)pick(c).plate=true;}}
  }
  function step(dt,inputs){
    if(inputs&&S.human&&!inputs[S.human.id]&&('mx' in inputs||'actHeld' in inputs||'actPressed' in inputs))inputs={[S.human.id]:inputs};
    if(S.over)return;
    S.time+=dt;
    if(S.time>=MATCH){S.time=MATCH;S.over=true;finish();return;}
    drinkT-=dt;if(drinkT<=0){drinkT=rr(4,7);const free=npcs.filter(n=>!n.hand);if(free.length){const n=pick(free);n.hand=1;n.handT=25;}}
    tickSpawns(dt);
    // 気づかれた落書きは、しばらくすると使用人がきれいにする
    for(const p of portraits)if(p.defaced&&p.noticed){p.cleanT-=dt;if(p.cleanT<=0){p.defaced=false;p.noticed=false;}}
    for(let i=marks.length-1;i>=0;i--){const m=marks[i];if(m.noticed){m.cleanT-=dt;if(m.cleanT<=0){marks.splice(i,1);S.marksVer++;}}}
    for(const n of npcs)if(n.hand){n.handT-=dt;if(n.handT<=0){n.hand=0;for(const b of butlers){b.score+=TUNE.missPts;}ev('drinkmiss',n,'飲み物が来ないと怒っている');}}
    for(const c of chars){c.cool=Math.max(0,c.cool-dt);c.tcool=Math.max(0,(c.tcool||0)-dt);c.flash=Math.max(0,c.flash-dt);c.anim+=dt;
      if(c.caught>0){c.caught-=dt;if(c.caught<=0)respawn(c);continue;}
      if(c.down>0){c.down-=dt;c.x+=c.kx*dt;c.y+=c.ky*dt;const f=Math.pow(.04,dt);c.kx*=f;c.ky*=f;c.moving=0;continue;}
      if(c.human)human(c,dt,inputs&&inputs[c.id]);else if(c.kind==='npc')npcStep(c,dt,c.brain);else if(c.kind==='butler')butlerStep(c,dt);else botStep(c,dt);
      updAct(c,dt);
      if(c.act&&!MIS[c.act.type]&&c.act.type!=='gulp'&&c.act.t>=c.act.dur)c.act=null;
    }
    separate();
    for(const c of chars)if(c.caught<=0){collide(c);c.x=Math.max(T,Math.min(WW-T,c.x));c.y=Math.max(T,Math.min(WH-T,c.y));}
    vision(dt);
    for(const c of chars)c.susp=Math.max(0,c.susp-TUNE.decay*dt);
  }
  function finish(){const list=players.concat(butlers).slice().sort((a,b)=>b.score-a.score);S.ranking=list;}

  return {S,step,ROLES,ITEM,T,COLS,ROWS,WW,WH,cell,grid,ROOMS,DOORS,tables,platters,portraits,items,chars,npcs,butlers,players,canSee,findTarget,isMischief,roomAt,MIS,TUNE,los};
}

if(typeof module!=='undefined')module.exports={createGame};
