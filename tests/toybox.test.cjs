const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function boot(){
 const nodes=new Map();let next,now=100,strokes=0,rect={left:0,top:0,width:800,height:600}; const sounds=[];
 class E {
   hidden=false;events={};attrs={};style={};dataset={};value='0';marks=new Set();
   classList={add:(...m)=>m.forEach(x=>this.marks.add(x)),remove:(...m)=>m.forEach(x=>this.marks.delete(x)),toggle:(k,v)=>v?this.marks.add(k):this.marks.delete(k)};
   addEventListener(k,fn){(this.events[k]??=[]).push(fn)}
   emit(k,e={}){for(const fn of this.events[k]??[])fn({preventDefault(){},currentTarget:this,...e})}
   setAttribute(k,v){this.attrs[k]=v}
   setPointerCapture(id){this.capture=id}
   releasePointerCapture(id){assert.equal(this.capture,id);this.capture=undefined}
   getBoundingClientRect(){return rect}
 }
 const el=id=>{if(!nodes.has(id))nodes.set(id,new E());return nodes.get(id)};
 const cards=['hypercube','hypersphere','simplex','cross'].map(shape=>Object.assign(new E(),{dataset:{shape}}));
 const ctx=new Proxy({createLinearGradient(){return {addColorStop(){}}},createRadialGradient(){return {addColorStop(){}}},stroke(){strokes++}},{get:(o,k)=>o[k]??(()=>{})});
 el('world').getContext=()=>ctx;
 const document={getElementById:el,querySelectorAll:()=>cards,querySelector:()=>cards.find(c=>c.marks.has('selected'))};
 const window=Object.assign(new E(),{devicePixelRatio:3});
 window.AudioContext=class {
   state='suspended'; currentTime=0; destination={};
   resume(){this.state='running'}
   createOscillator(){return {frequency:{setValueAtTime:f=>sounds.push(f)},connect(){},start(){},stop(){}}}
   createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}
 };
 const context=vm.createContext({document,window,performance:{now:()=>now},requestAnimationFrame(fn){next=fn}});
 vm.runInContext(fs.readFileSync('game.js','utf8'),context);
 return {el,cards,window,document,sounds,resize(width,height){rect={...rect,width,height};window.emit("resize")},frame(){now+=16;next(now)},strokes:()=>strokes};
}
test('shape, slice, pause and reset controls update the actual toybox entry',()=>{
 const b=boot(),e=b.el;
 assert.equal(e('toyCount').textContent,'01');assert.equal(e('world').width,1600);
 for(const card of b.cards){card.emit('click');const n=b.strokes();b.frame();assert.ok(b.strokes()>n);assert.equal(card.attrs['aria-pressed'],'true');}
 e('addToyButton').emit('click');b.frame();assert.equal(e('toyCount').textContent,'02');
 e('sliceSlider').value='1';e('sliceSlider').emit('input');b.frame();assert.match(e('sliceReadout').innerHTML,/1\.00/);
 b.window.emit('keydown',{key:'ArrowLeft',shiftKey:true});assert.ok(Math.abs(Number(e('sliceSlider').value)-0.85)<1e-10);
 b.window.emit('keydown',{key:' ',code:'Space'});b.frame();assert.equal(e('pauseText').textContent,'RESUME');
 e('clearButton').emit('click');b.frame();assert.equal(e('toyCount').textContent,'00');
 assert.equal(e('worldObjectLabel').textContent,'NO TOYS IN THE BOX');
 e('resetButton').emit('click');b.frame();assert.equal(e('toyCount').textContent,'01');assert.equal(e('pauseText').textContent,'PAUSE');
 assert.equal(e('sliceSlider').value,'0');
});
test('pointer selection and orbit capture release cleanly; switches and axis reset stay accessible',()=>{
 const b=boot(),e=b.el,w=e('canvasWrap');
 const hit={clientX:400,clientY:273,pointerId:1,button:0,pointerType:'mouse'};
 w.emit('pointerdown',{...hit,button:2});
 assert.equal(w.capture,undefined);
 w.emit('pointerdown',hit);
 assert.equal(w.capture,1);
 assert.ok(w.marks.has('dragging'));
 w.emit('pointermove',{...hit,clientX:475,clientY:248});
 w.emit('pointerup',hit);
 assert.equal(w.capture,undefined);
 assert.ok(!w.marks.has('dragging'));
 w.emit('pointerdown',{...hit,clientX:0,clientY:0});
 w.emit('pointermove',{...hit,clientX:40,clientY:50});
 w.emit('pointercancel',hit);
 assert.equal(w.capture,undefined);
 assert.equal(e('toyCount').textContent,'01');
 for(const id of ['gravityToggle','spinToggle']) {
   e(id).emit('click');assert.equal(e(id).attrs['aria-checked'],'false');
   e(id).emit('click');assert.equal(e(id).attrs['aria-checked'],'true');
 }
 for(const id of ['xwSlider','ywSlider']) {e(id).value='35';e(id).emit('input')}
 e('rotationReset').emit('click');
 assert.equal(e('xwSlider').value,'18');
 assert.equal(e('ywSlider').value,'-12');
 e('soundButton').emit('click');assert.equal(e('soundButton').attrs['aria-label'],'Mute sound');
 e('soundButton').emit('click');assert.equal(e('soundButton').attrs['aria-label'],'Enable sound');
 b.frame();
});
test('empty toybox recovers via the selected card, and a distant sphere slice still redraws',()=>{
 const b=boot(),e=b.el;
 b.cards.find(c=>c.dataset.shape==='hypersphere').emit('click');
 e('clearButton').emit('click');b.frame();assert.equal(e('toyCount').textContent,'00');
 e('addToyButton').emit('click');b.frame();assert.equal(e('toyCount').textContent,'01');
 assert.match(e('worldObjectLabel').innerHTML,/HYPERSPHERE/i);
 const previous=b.strokes();
 e('sliceSlider').value='2.2';e('sliceSlider').emit('input');b.frame();
 assert.ok(b.strokes()>previous);assert.match(e('sliceReadout').innerHTML,/2\.20/);
 e('clearButton').emit('click'); const simplex=b.cards.find(c=>c.dataset.shape==='simplex');simplex.emit('click');
 b.frame();assert.equal(e('toyCount').textContent,'01');assert.equal(simplex.attrs['aria-pressed'],'true');
});
test('focused controls suppress global shortcuts; scene recovers after zero-size layout and pause sounds',()=>{
 const b=boot(),e=b.el;
 b.document.activeElement={tagName:'INPUT'};
 e('sliceSlider').value='0';b.window.emit('keydown',{key:'ArrowRight'});assert.equal(e('sliceSlider').value,'0');
 b.document.activeElement={tagName:'BUTTON'};
 b.window.emit('keydown',{key:' ',code:'Space'});b.frame();assert.equal(e('pauseText').textContent,'PAUSE');
 b.document.activeElement=undefined;
 b.window.emit('keydown',{key:'ArrowRight'});assert.equal(e('sliceSlider').value,'0.04');
 b.window.devicePixelRatio=0;b.resize(0,0);assert.equal(e('world').width,1);
 b.resize(300,200); assert.equal(e('world').width,300);assert.equal(e('world').height,200);
 e("canvasWrap").emit("wheel",{deltaY:100});b.frame();assert.equal(e("zoomReadout").textContent,"94%");
 e("fitView").emit("click");b.frame();assert.equal(e("zoomReadout").textContent,"100%");
 e('soundButton').emit('click');e('pauseButton').emit('click');b.frame();
 assert.equal(e('pauseText').textContent,'RESUME');e('pauseButton').emit('click');b.frame();
 assert.equal(e('pauseText').textContent,'PAUSE');assert.deepEqual(b.sounds,[660,390,560]);
});
