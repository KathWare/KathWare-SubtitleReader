// KWComment MODULO: Comprueba comandos de la extensión y sus avisos.
const {test}=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'../Extension/content',p),'utf8');
function fixture(delayed=false){
 let now=1000,id=0;const timers=new Map(),events={},messages=[],writes=[],notices=[];
 class El{constructor(tag){this.tagName=tag.toUpperCase();this.style={};this.attrs={};this.children=[];this.textContent='';}
 setAttribute(k,v){this.attrs[k]=v;} getAttribute(k){return this.attrs[k];}
 appendChild(e){e.remove();e.parentNode=this;this.children.push(e);return e;}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;}}
 const document={documentElement:new El('html'),fullscreenElement:null,createElement:t=>new El(t),getElementById:()=>null,addEventListener:(k,f)=>(events[k]??=[]).push(f)};
 const app={state:{extensionActiva:false,modoNarradorGlobal:'lector',fuenteSubGlobal:'auto'},CFG:{},api:{storage:{local:{set:x=>writes.push(x)}},runtime:{onMessage:{addListener:f=>messages.push(f)}}},
 voice:{detenerLectura(){if(app.state.liveRegion)app.state.liveRegion.textContent='';},prepareLiveRegion(){}},
 overlay:{updateOverlayStatus(){},updateOverlayTracksList(){},setPanelOpen(){},setOverlayVisible(){},ensureOverlay(){}},
 video:{getMainVideo:()=>null},track:{videoHasUsableTracks:()=>false},log(){},storage:{cargarConfigDesdeStorage:f=>{if(delayed)app.finish=f;else f();}}};
 const ctx={window:{KWSR:app},document,location:{hostname:'test',href:'https://test/'},Date:{now:()=>now},setTimeout:(f,d)=>{timers.set(++id,{f,at:now+d});return id;},clearTimeout:i=>timers.delete(i),setInterval:()=>++id,clearInterval(){},console};
 vm.createContext(ctx);
 const run=p=>vm.runInContext(read(p),ctx);
 run('ui/kwsr.toast.js');run('core/kwsr.pipeline.js');run('core/kwsr.hotkeys.js');
 return {app,document,El,writes,events,messages,advance(ms){now+=ms;for(const [i,t]of [...timers])if(t.at<=now){timers.delete(i);t.f();}},key(key,repeat=false){const e={key,repeat,altKey:true,shiftKey:true,ctrlKey:false,metaKey:false,preventDefault(){},stopPropagation(){}};for(const f of events.keydown)f(e);},command(action){for(const f of messages)f({action},{},()=>{});}};
}
test('startup announcement contains remembered output and source for all combinations',()=>{
 for(const mode of ['lector','sintetizador','off'])for(const source of ['auto','track','visual','ocr','ai']){
 const f=fixture();f.app.state.modoNarradorGlobal=mode;f.app.state.fuenteSubGlobal=source;
 f.command('toggleExtension');f.advance(100);
 const t=f.app.state.toastLiveRegion.textContent;
 assert.match(t,/SubtitleReader activada/);assert.match(t,/Fuente seleccionada/);
 assert.ok(t.includes({lector:'lector de pantalla',sintetizador:'sintetizador del sistema',off:'desactivada'}[mode]));
 assert.ok(t.includes({auto:'automático',track:'pista del video',visual:'texto del reproductor',ocr:'OCR local',ai:'inteligencia artificial'}[source]));
 }});
test('shutdown announcement survives stopping captions, also in voice or off mode',()=>{
 for(const mode of ['lector','sintetizador','off']){const f=fixture();f.app.state.modoNarradorGlobal=mode;
 f.command('toggleExtension');f.advance(500);f.command('toggleExtension');f.advance(100);
 assert.match(f.app.state.toastLiveRegion.textContent,/SubtitleReader desactivada/);
 assert.equal(f.app.state.toastLiveRegion.getAttribute('role'),'alert');
 assert.equal(f.app.state.toastLiveRegion.getAttribute('aria-live'),'assertive');}});
test('chrome command and panel share persisted source order; disabled source selection stays disabled',()=>{
 const f=fixture();for(const source of ['track','visual','ocr','ai','auto']){f.command('cycleSubtitleSource');assert.equal(f.app.state.fuenteSubGlobal,source);assert.equal(f.writes.at(-1).fuenteSub,source);f.advance(500);}
 assert.equal(f.app.state.extensionActiva,false);
 f.app.pipeline.setSource('ocr');assert.equal(f.app.state.fuenteSubGlobal,'ocr');});
test('keyboard fallback plus chrome message acts once and ignores key repeat',()=>{
 const f=fixture();f.key('m');f.command('cycleSubtitleSource');f.key('m',true);assert.equal(f.app.state.fuenteSubGlobal,'track');
 f.key('k');f.command('toggleExtension');assert.equal(f.app.state.extensionActiva,true);});
test('activation waits for saved settings instead of announcing defaults',()=>{
 const f=fixture(true);f.command('toggleExtension');assert.equal(f.app.state.extensionActiva,false);
 Object.assign(f.app.state,{modoNarradorGlobal:'sintetizador',fuenteSubGlobal:'ai'});f.app.finish();f.advance(100);
 assert.match(f.app.state.toastLiveRegion.textContent,/sintetizador del sistema/);assert.match(f.app.state.toastLiveRegion.textContent,/inteligencia artificial/);});
test('alerts follow fullscreen, can be repeated and do not use caption delivery',()=>{
 const f=fixture(),player=new f.El('section');f.document.documentElement.appendChild(player);
 f.app.toast.notify('Mensaje');f.advance(100);assert.equal(f.app.state.toastLiveRegion.textContent,'Mensaje');
 f.document.fullscreenElement=player;for(const h of f.events.fullscreenchange)h();f.advance(100);
 assert.equal(f.app.state.toastLiveRegion.parentNode,player);
 f.app.toast.notify('Mensaje');assert.equal(f.app.state.toastLiveRegion.textContent,'');f.app.voice.detenerLectura();f.advance(100);
 assert.equal(f.app.state.toastLiveRegion.textContent,'Mensaje');});
