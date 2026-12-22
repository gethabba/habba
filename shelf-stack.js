// Read-only orthographic view. No reference to the editor's positions, history or ledger.
(() => {
  'use strict';
  const L=typeof PharmacyLang==='undefined'?null:PharmacyLang,T=L?.T;
  function snapshot(rows, cols, layers, positions, opened=new Map()) {
    const area=rows*cols, empty=new Uint8Array(area*layers), left=Array(layers).fill(area);
    for(const id of positions){
      if(!Number.isInteger(id)||id<0||id>=empty.length||empty[id])continue;
      empty[id]=1;
      left[Math.floor(id/area)]--;
    }
    const open=new Map();
    for(const [id,n] of opened)if(id>=0&&id<empty.length&&!empty[id])open.set(id,n);
    return {rows,cols,layers,area,empty,left,open};
  }
  // Layer controls start at 1 (bottom); the position buffer and its totals start at 0.
  function layerCount(model,z){
    return model.left[z-1]+'/'+model.area;
  }
  const SIDE=26,EDGE=20,LEAST=9.5;
  // Gaps and opened packs with no side on the outside of the closed stack, as seen from here.
  // A gap behind another gap counts too: its drawing is covered by the one in front.
  function concealed(model,cs,sn){
    const {rows,cols,layers,area,empty,open,left}=model,front=cs>=0?rows-1:0,side=sn>=0?cols-1:0;
    const buried=id=>{const at=id%area;return Math.floor(at/cols)!==front&&at%cols!==side};
    let hidden=0;
    for(let z=0;z<layers-1;z++)if(left[z]<area)for(let id=z*area;id<(z+1)*area;id++)if(empty[id]&&buried(id))hidden++;
    for(const id of open.keys())if(id<(layers-1)*area&&buried(id))hidden++;
    return hidden;
  }
  function camera(model,state,width,height){
    const {rows,cols,layers}=model;
    const angle=state.angle*Math.PI/180, tilt=state.tilt*Math.PI/180;
    const cs=Math.cos(angle),sn=Math.sin(angle),st=Math.sin(tilt),ct=Math.cos(tilt);
    const w=cols*1.2, d=rows, n=state.isolate?1:layers;
    const span=Math.abs(w*cs)+Math.abs(d*sn),depth=Math.abs(w*sn)+Math.abs(d*cs);
    // Separate far enough to reveal the entire footprint on each layer.
    const step=.68+(state.separate&&n>1?depth*st/ct+.3:0), h=.68+step*(n-1);
    // Room around the shelf for the row, column and layer numbers.
    const across=(width-2*SIDE)/(span+.3),tall=depth*st+h*ct+.32,whole=(height-2*EDGE)/tall;
    // Separated layers never shrink below a countable pack. What does not fit is reached by dragging.
    const apart=state.separate&&!state.isolate&&whole<LEAST;
    const scale=Math.min(across,apart?LEAST+Math.min(9.5,2.5*(LEAST-whole)):whole);
    const rest=tall*scale+2*EDGE-height,over=rest>.5?rest:0,shift=over/2*Math.max(-1,Math.min(1,state.pan??1));
    function point(x,y,z){
      return [width/2+scale*((x-w/2)*cs-(y-d/2)*sn),
              height/2+shift+scale*(((x-w/2)*sn+(y-d/2)*cs)*st-(z-h/2)*ct)];
    }
    return {point,step,scale,over,w,d,cs,sn,st};
  }
  // Colours come from the page's design tokens, so light and dark both work.
  const hex=v=>{v=v.trim().replace('#','');if(v.length===3)v=[...v].map(c=>c+c).join('');const n=parseInt(v.slice(0,6),16);return [n>>16&255,n>>8&255,n&255]};
  const mix=(a,b,t,alpha=1)=>{const x=hex(a),y=hex(b),m=x.map((c,i)=>Math.round(c+(y[i]-c)*t));return alpha===1?'#'+m.map(c=>c.toString(16).padStart(2,'0')).join(''):'rgba('+m.join(',')+','+alpha+')'};
  function palette(el){
    const css=typeof getComputedStyle==='function'?getComputedStyle(el):null;
    const v=(name,fallback)=>(css&&css.getPropertyValue(name).trim())||fallback;
    return {full:v('--full','#AAF0CC'),fullInk:v('--full-ink','#103A30'),missing:v('--missing','#FFC1B8'),missingInk:v('--missing-ink','#632519'),
      open:v('--open','#FFDD91'),openInk:v('--open-ink','#4A3100'),surface:v('--surface','#F5F8FA'),line:v('--line','#DCE5E9'),page:v('--page','#FFFFFF'),ink:v('--text','#101E3D')};
  }
  // Light falls from above: the top face is the lightest, side faces are shaded toward black.
  const isDark=p=>hex(p.page).reduce((a,b)=>a+b,0)<384;
  function faces(fill,ink,p){
    const top=isDark(p)?mix(fill,ink,.22):fill;
    return [top,mix(isDark(p)?top:fill,'#000',.12),mix(isDark(p)?top:fill,'#000',.26),mix(fill,ink,.5)];
  }
  // Paint reusable sprites per frame, not a DOM tree or a path for every package.
  function stamp(cam,mode,dpr,canvas,p){
    const {point,cs,sn,scale}=cam;
    const side=sn>=0?1:0,face=cs>=0?1:0;
    const [ox,oy]=point(0,0,0),pad=Math.ceil(scale*1.65+3);
    const size=Math.ceil(pad*2*dpr);
    if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,size,size);
    ctx.scale(dpr,dpr);ctx.translate(pad,pad);
    ctx.lineCap=ctx.lineJoin='round';
    const q=(u,v,k)=>{
      const [x,y]=point(.026+1.148*u,.026+.948*v,k*.654);
      return [x-ox,y-oy];
    };
    function path(points,fill,stroke,weight){
      ctx.beginPath();
      for(const [x,y] of points)ctx.lineTo(x,y);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.lineWidth=weight;ctx.strokeStyle=stroke;ctx.stroke()}
    }
    const corners=z=>[q(0,0,z),q(1,0,z),q(1,1,z),q(0,1,z)];
    const top=corners(1),bottom=corners(0),edge=Math.min(.85,scale*.045);
    if(mode===2){
      const [t,f,sd,edgeInk]=faces(p.open,p.openInk,p);
      path([q(side,0,0),q(side,1,0),q(side,1,1),q(side,0,1)],sd,edgeInk,edge);
      path([q(0,face,0),q(1,face,0),q(1,face,1),q(0,face,1)],f,edgeInk,edge);
      path(top,t,p.openInk,edge*1.4);
      path([q(.15,.5,1),q(.85,.5,1)],null,p.openInk,Math.max(1,scale*.07));
    }else if(mode===1){
      // A missing pack keeps its full outline, so the gap reads at any angle.
      if(scale>14)ctx.setLineDash([scale*.063,scale*.065]);
      path(bottom,mix(p.missing,p.missing,0,.55),p.missingInk,edge);
      for(let i=0;i<4;i++)path([bottom[i],top[i]],null,p.missingInk,edge);
      path(top,mix(p.missing,p.missing,0,.85),p.missingInk,edge*1.6);
      ctx.setLineDash([]);
      const [x,y]=q(.5,.5,1),l=scale*.095;
      for(let i of [1,-1])path([[x-l,y-l*i],[x+l,y+l*i]],null,p.missingInk,Math.min(4,scale*.058));
    }else{
      const [t,f,sd,outline]=faces(p.full,p.fullInk,p);
      path([q(side,0,0),q(side,1,0),q(side,1,1),q(side,0,1)],sd,outline,edge);
      path([q(0,face,0),q(1,face,0),q(1,face,1),q(0,face,1)],f,outline,edge);
      path(top,t,outline,edge);
    }
    return {canvas,pad};
  }
  function render(canvas,model,state,buffers){
    const {rows,cols,layers,area,empty}=model;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(width<30||height<30)return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const px=Math.round(width*dpr),py=Math.round(height*dpr);
    if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py}
    const ctx=canvas.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    const cam=camera(model,state,width,height), {point,cs,sn,w,d,step,scale,st}=cam;
    ctx.beginPath();
    for(const [x,y] of [[-.1,-.1],[w+.1,-.1],[w+.1,d+.1],[-.1,d+.1]])ctx.lineTo(...point(x,y,-.035));
    const p=palette(canvas);
    ctx.closePath();ctx.fillStyle=p.surface;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=p.line;ctx.stroke();
    const tiles=buffers.map((buffer,index)=>stamp(cam,index,dpr,buffer,p));
    let start=state.isolate?state.isolate-1:0,end=state.isolate||layers;
    const base=start,reach=(Math.abs(w*sn)+Math.abs(d*cs))*st*scale/2;
    // Vertical extent of one layer on the screen.
    const level=z=>[point(w/2,d/2,(z-base)*step+.68)[1]-reach,point(w/2,d/2,(z-base)*step)[1]+reach];
    let low=start+1,high=end;
    if(cam.over){
      while(start<end-1&&level(start)[0]>height)start++;
      while(end>start+1&&level(end-1)[1]<0)end--;
      // Name the layers that are whole; between two layers, the one in the middle of the picture.
      const whole=[],middle=[];
      for(let z=start;z<end;z++){
        const [top,bottom]=level(z);
        if(top>=-2&&bottom<=height+2)whole.push(z+1);
        middle.push([Math.abs((top+bottom-height)/2),z+1]);
      }
      if(whole.length){low=whole[0];high=whole.at(-1)}
      else low=high=middle.sort((a,b)=>a[0]-b[0])[0][1];
    }
    // Back to front in each axis. On very large solid stacks skip fully occluded boxes.
    for(let z=start;z<end;z++)for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const r=cs>=0?j:rows-1-j,c=sn>=0?i:cols-1-i;
      const id=z*area+r*cols+c;
      if(empty.length>6000&&!state.separate&&z+1<end&&j+1<rows&&i+1<cols&&
         !empty[id]&&!empty[id+area]&&!empty[id+(cs>=0?cols:-cols)]&&!empty[id+(sn>=0?1:-1)])continue;
      const [x,y]=point(c*1.2,r,(z-base)*step),tile=tiles[model.open.has(id)?2:empty[id]];
      ctx.drawImage(tile.canvas,x-tile.pad,y-tile.pad,tile.canvas.width/dpr,tile.canvas.height/dpr);
    }
    // The same row and column numbers as the 2D grid, on the two sides that face the viewer.
    const letter=(k,n)=>(L?.ar?{R:'ص',C:'ع',L:'ط'}:{R:'R',C:'C',L:'L'})[k]+n;
    ctx.font='600 11px system-ui';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=p.ink;ctx.direction='ltr';ctx.strokeStyle=p.surface;ctx.lineWidth=3.5;ctx.lineJoin='round';
    const used=[];
    function write(text,x,y){
      const size=ctx.measureText(text).width,u=Math.max(2,Math.min(width-size-2,x)),v=Math.max(7,Math.min(height-7,y));
      // A number that does not fit next to its own row or column is left out, never moved to another.
      if(Math.abs(v-y)>5||Math.abs(u-x)>10)return;
      if(used.some(([a,b,c])=>Math.abs(v-b)<11&&u<a+c+3&&a<u+size+3))return;
      used.push([u,v,size]);ctx.strokeText(text,u,v);ctx.fillText(text,u,v);
    }
    const foot=(low-1-base)*step,[mx,my]=point(w/2,d/2,foot);
    function numbers(kind,n,at){
      const [ax,ay]=at(0),[bx,by]=at(n-1),[ex,ey]=at((n-1)/2);
      const every=[1,2,5,10,20,50,100,200].find(k=>n<2||Math.max(Math.abs(bx-ax)/27,Math.abs(by-ay)/13)/(n-1)*k>=1)||500;
      // Push outward from the middle of the shelf, at right angles to this edge.
      let nx=by-ay,ny=ax-bx;if(n<2||Math.hypot(nx,ny)<1){nx=ex-mx;ny=ey-my}
      const size=Math.hypot(nx,ny)||1,out=(nx*(ex-mx)+ny*(ey-my)<0?-1:1)*13/size;
      // The text grows away from the shelf, so the two numbers at the front corner stay apart.
      const put=i=>{const [x,y]=at(i),text=letter(kind,i+1),wide=ctx.measureText(text).width,lean=nx*out;write(text,x+lean-wide*(lean<-3?.8:lean>3?.2:.5),y+ny*out)};
      put(0);if(n>1)put(n-1);
      for(let i=every-1;i<n-1;i+=every)if(i)put(i)
    }
    numbers('C',cols,i=>point((i+.5)*1.2,cs>=0?d:0,foot));
    numbers('R',rows,i=>point(sn>=0?w:0,i+.5,foot));
    if(state.separate&&!state.isolate)for(let z=start;z<end;z++){
      const [top,bottom]=level(z);if(bottom-top<9||top>height-12||top<-4&&(z+1<low||z+1>high))continue;
      ctx.fillText(letter('L',z+1),4,Math.max(8,top+7));
    }
    return {low,high,over:cam.over,hidden:state.separate||state.isolate?0:concealed(model,cs,sn)};
  }
  function mount(root,rows,cols,layers,positions,opened) {
    const model=snapshot(rows,cols,layers,positions,opened);
    const state={isolate:0,separate:false,angle:32,tilt:32,pan:1};
    const icon=(flip=false)=>'<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path '+(flip?'transform="translate(24 0) scale(-1 1)"':'')+' d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg>';
    root.innerHTML='<div class="stackLayers" role="group" aria-label="'+T('Layers shown')+'"></div>'+
      '<p><span class="viewOnly">'+T('View only')+'</span> '+T('Drag to turn the shelf. To change packs, use the 2D grid.')+'</p>'+
      '<div class="stackFrame"><canvas tabindex="0" role="img"></canvas></div><p class="stackNote" role="status"></p>'+
      '<div class="gapKey"><span>'+T('Full')+'</span><span>'+T('Missing')+'</span><span class="stackOpen"></span></div>'+
      '<div class="stackActions" dir="ltr"><button aria-label="'+T('Rotate left')+'">'+icon()+'</button><button></button><button aria-label="'+T('Rotate right')+'">'+icon(true)+'</button></div>';
    const canvas=root.querySelector('canvas'),picker=root.querySelector('.stackLayers');
    const openKey=root.querySelector('.stackOpen');
    const [back,split,next]=root.querySelectorAll('.stackActions button');
    // Reuse the same buffers while dragging on memory-constrained phones.
    const buffers=Array.from({length:model.open.size?3:2},()=>document.createElement('canvas'));
    let frame=0,closed=false,drag=null;
    const note=root.querySelector('.stackNote'),size=T('Rows (R) {r}, columns (C) {c}, layers (L) {l}.',{r:rows,c:cols,l:layers});
    let over=0;
    const paint=()=>{
      frame=0;if(closed)return;
      const seen=render(canvas,model,state,buffers);if(!seen)return;
      over=seen.over>12?seen.over:0;
      canvas.classList.toggle('drags',!!over);
      const text=seen.hidden?T('Hidden inside: {n}. Separate the layers to see.',{n:seen.hidden}):
        over&&seen.high-seen.low+1<layers?seen.low===seen.high?T('Layer {a} of {n}. Drag up or down for the rest.',{a:seen.low,n:layers}):T('Layers {a} to {b} of {n}. Drag up or down for the rest.',{a:seen.low,b:seen.high,n:layers}):size;
      if(note.textContent!==text)note.textContent=text;
      note.classList.toggle('stackHidden',!!seen.hidden);
    };
    const schedule=()=>{if(!frame&&!closed)frame=requestAnimationFrame(paint)};
    document.addEventListener('themechange',schedule);
    const scheme=typeof matchMedia==='function'?matchMedia('(prefers-color-scheme: dark)'):null;scheme?.addEventListener?.('change',schedule);
    const name=z=>z===layers?T('Top'):z===1?T('Bottom'):T('Layer {z}',{z});
    const left=z=>({a:model.left[z-1],b:model.area});
    const label=z=>z?T('{x}, {a} of {b}',{x:name(z),...left(z)}):T('All layers');
    function sync(){
      for(const b of picker.querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.value===state.isolate));
      const select=picker.querySelector('select');if(select)select.value=String(state.isolate);
      const z=state.isolate;
      const shown=[...model.open].filter(([id])=>!z||Math.floor(id/model.area)===z-1);
      openKey.hidden=!shown.length;
      openKey.textContent=T('{n} open, {m} left',{n:shown.length,m:shown.reduce((sum,[,n])=>sum+n,0)});
      canvas.classList.toggle('apart',state.separate&&!z);
      split.textContent=T(layers===1?'Reset view':z?'Show all layers':state.separate?'Stack layers':'Separate layers');
      canvas.setAttribute('aria-label',(z?T('{x} in stock',{x:label(z)}):T(layers===1?'{r} rows, {c} columns, {l} layer. {m} missing.':'{r} rows, {c} columns, {l} layers. {m} missing.',{r:rows,c:cols,l:layers,m:model.empty.length-model.left.reduce((a,b)=>a+b,0)}))+(shown.length?' '+openKey.textContent+'.':'')+' '+T('Use arrow keys to rotate.'));
      schedule();
    }
    if(layers===1)picker.hidden=true;
    else if(layers===2){
      for(const z of [2,1,0]){
        const button=document.createElement('button');button.value=z;button.textContent=label(z);
        button.onclick=()=>{state.isolate=z;sync()};picker.append(button);
      }
    }else{
      const select=document.createElement('select');select.setAttribute('aria-label',T('Layer to inspect'));
      select.add(new Option(T('All {n} layers',{n:layers}),'0'));
      for(let z=layers;z>0;z--)select.add(new Option(T('{x} in stock',{x:T('{x}, {a} of {b}',{x:T(z===layers?'Layer {z} (top)':z===1?'Layer {z} (bottom)':'Layer {z}',{z}),...left(z)})}),String(z)));
      select.onchange=()=>{state.isolate=+select.value;sync()};picker.append(select);
    }
    split.onclick=()=>{
      if(layers===1){state.angle=32;state.tilt=32}
      else if(state.isolate)state.isolate=0;
      else{state.separate=!state.separate;state.pan=1}
      sync();
    };
    const rotate=(x,y=0)=>{
      state.angle=(state.angle+x)%360;
      // With more layers than fit, moving up and down goes through them instead of tilting.
      if(over&&state.separate&&!state.isolate)state.pan=Math.max(-1,Math.min(1,state.pan+(y/.32)/(over/2)));
      else state.tilt=Math.max(14,Math.min(74,state.tilt+y));
      schedule();
    };
    back.onclick=()=>rotate(-45);next.onclick=()=>rotate(45);
    canvas.onkeydown=e=>{
      const change={ArrowLeft:[-15],ArrowRight:[15],ArrowUp:[0,over?24:6],ArrowDown:[0,over?-24:-6]}[e.key];
      if(change){e.preventDefault();rotate(...change)}
    };
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      rotate((drag.x-e.clientX)*.6,(e.clientY-drag.y)*.32);
      drag.x=e.clientX;drag.y=e.clientY;
    };
    canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    observer?.observe(canvas);window.addEventListener('resize',schedule);
    sync();
    return ()=>{
      closed=true;cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('resize',schedule);document.removeEventListener('themechange',schedule);scheme?.removeEventListener?.('change',schedule);
      for(const buffer of [...buffers,canvas])buffer.width=buffer.height=1;
      root.replaceChildren();
    };
  }
  // A still picture of the same stack, for the count screen. Read-only, like the full view.
  function picture(canvas,rows,cols,layers,positions,opened){
    const model=snapshot(rows,cols,layers,positions,opened);
    const buffers=Array.from({length:model.open.size?3:2},()=>document.createElement('canvas'));
    const seen=render(canvas,model,{isolate:0,separate:false,angle:32,tilt:32,pan:1},buffers);
    for(const b of buffers)b.width=b.height=1;
    return seen?{hidden:seen.hidden,missing:model.empty.length-model.left.reduce((a,b)=>a+b,0),open:model.open.size}:null;
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={snapshot,layerCount,camera,render,concealed};
  else window.PharmacyStack={mount,picture};
})();
