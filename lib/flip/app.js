// @ts-nocheck
/* Lógica de la app (portada del artifact original). La capa de datos usa Supabase. */
export function start({ supabase, userId, email }) {
const DEF_RUBROS=[["Precio de compra","compra"],["Gastos de compra (escritura, sellos, comisión)","compra"],["Mano de obra","obra"],["Materiales","obra"],["Electricista","obra"],["Gasista","obra"],["Plomero","obra"],["Pintura","obra"],["Albañilería","obra"],["Carpintería y aberturas","obra"],["Demolición y volquetes","obra"],["Honorarios profesionales","obra"],["Expensas","fijos"],["ABL e impuestos","fijos"],["Servicios (luz, agua, gas)","fijos"],["Seguro","fijos"],["Otros","otros"]].map(([n,g])=>({n,g}));
const DEF_GV=[{n:"Comisión inmobiliaria",tipo:"%",v:3},{n:"Honorarios escribano / escritura",tipo:"%",v:1},{n:"Certificados y trámites",tipo:"USD",v:400}];
const GRUPOS={compra:"Compra",obra:"Obra",fijos:"Gastos fijos",otros:"Otros"};
const TD={blue:"Blue",mep:"MEP",oficial:"Oficial"};
const TABS=[["tablero","Tablero"],["resumen","Resumen"],["movimientos","Gastos y aportes"],["venta","Venta y ganancia"],["m2","m² y mercado"],["socios","Socios"],["proveedores","Proveedores"],["ajustes","Ajustes"]];
const CAJA="Caja del proyecto";
const S={wait:true,proy:{},movs:{},provs:{},cot:{},cfg:null,cfgLoaded:false,loaded:{},admins:[],sel:null,view:"tablero",edit:null,pend:false,filt:{r:"",q:"",pp:""}};
try{S.sel=localStorage.getItem("flip.sel")}catch(e){}
const $=id=>document.getElementById(id);
const M=$("main");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nf0=new Intl.NumberFormat("es-AR",{maximumFractionDigits:0});
const nf1=new Intl.NumberFormat("es-AR",{maximumFractionDigits:1,minimumFractionDigits:1});
const nf2=new Intl.NumberFormat("es-AR",{maximumFractionDigits:2});
const fU=v=>isFinite(v)?(v<0?"−":"")+"US$ "+nf0.format(Math.abs(Math.round(v))):"—";
const fA=v=>isFinite(v)?(v<0?"−":"")+"$ "+nf0.format(Math.abs(Math.round(v))):"—";
const fP=v=>isFinite(v)?nf1.format(v*100)+"%":"—";
const cls=v=>v>=0?"pos":"neg";
const hoy=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const pd=s=>{if(!s)return null;const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const fD=s=>{if(!s)return"";const[y,m,d]=s.split("-");return d+"/"+m+"/"+y};
const num=v=>{if(typeof v==="number")return v;const s=String(v??"").trim().replace(/\s/g,"");if(!s)return 0;const t=s.includes(",")?s.replace(/\./g,"").replace(",","."):/^-?\d{1,3}(\.\d{3})+$/.test(s)?s.replace(/\./g,""):s;const n=parseFloat(t);return isFinite(n)?n:0};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const cfg=()=>S.cfg||{tipoDolar:"blue",rubros:DEF_RUBROS,gv:DEF_GV,medios:["Efectivo","Transferencia","Tarjeta","Cheque"],mods:{comp:true,estado:true,pres:true}};
const toast=(t,ms=4200)=>{const e=$("toast");e.textContent=t;e.style.display="block";clearTimeout(toast.h);toast.h=setTimeout(()=>e.style.display="none",ms)};
const banner=t=>{const b=$("banner");b.textContent=t||"";b.style.display=t?"block":"none"};

/* ---------- guardado (Supabase) ---------- */
// Todas las escrituras van en fila, en orden: así un proyecto nuevo existe antes que sus movimientos.
let chain=Promise.resolve();
const recent={};// rutas escritas hace poco desde esta pantalla: se ignora su eco en tiempo real
const nn=v=>v===""||v==null?null:v;
const TO_ROW={
  proyectos:o=>{const{id,n,...rest}=o;return{id,nombre:n||"Proyecto",datos:rest}},
  movimientos:o=>({id:o.id,proyecto_id:o.p,tipo:o.t||"gasto",fecha:o.f||hoy(),rubro:nn(o.r),detalle:nn(o.d),monto:num(o.m),moneda:o.mon||"ARS",tipo_dolar:nn(o.td),cotizacion:num(o.c),pago:nn(o.pp),medio:nn(o.medio),proveedor_id:nn(o.prov),estado:nn(o.est),vencimiento:nn(o.venc),cuota:nn(o.cuo),comprobante:o.comp||null,orden:Math.round(num(o.ts))}),
  proveedores:o=>({id:o.id,nombre:o.n||"Sin nombre",rubro:nn(o.rubro),tel:nn(o.tel),email:nn(o.email),notas:nn(o.notas)})};
const FROM_ROW={
  proyectos:r=>({...(r.datos||{}),id:r.id,n:r.nombre}),
  movimientos:r=>({id:r.id,p:r.proyecto_id,t:r.tipo,f:r.fecha,r:r.rubro||"",d:r.detalle||"",m:num(r.monto),mon:r.moneda,td:r.tipo_dolar||"",c:num(r.cotizacion),pp:r.pago||"",medio:r.medio||"",prov:r.proveedor_id||"",est:r.estado||"",venc:r.vencimiento||"",cuo:r.cuota||"",comp:r.comprobante||null,ts:num(r.orden)}),
  proveedores:r=>({id:r.id,n:r.nombre,rubro:r.rubro||"",tel:r.tel||"",email:r.email||"",notas:r.notas||""})};
async function write(path,obj){const[col,id]=path.split("/");recent[path]=Date.now();const o=JSON.parse(JSON.stringify(obj));let r;
  if(col==="config")r=await supabase.from("config").upsert({id:1,datos:o});
  else if(col==="cotizaciones"){const rows=["blue","mep","oficial"].filter(k=>num(o[k])>0).map(k=>({fecha:id,tipo:k,valor:num(o[k]),fuente:"manual",updated_at:new Date().toISOString()}));
    rows.forEach(x=>{S.cot[id]=S.cot[id]||{src:{}};S.cot[id].src={...(S.cot[id].src||{}),[x.tipo]:"manual"}});r=rows.length?await supabase.from("cotizaciones").upsert(rows):{}}
  else r=await supabase.from(col).upsert(TO_ROW[col](o));
  recent[path]=Date.now();if(r&&r.error)throw r.error}
async function remove(path){const[col,id]=path.split("/");recent[path]=Date.now();
  const r=col==="cotizaciones"?await supabase.from("cotizaciones").delete().eq("fecha",id):await supabase.from(col).delete().eq("id",id);if(r.error)throw r.error}
function save(path,obj){const run=()=>write(path,obj).catch(e=>{console.error(e);toast("No se pudo guardar ("+(e&&(e.message||e.code)||"error")+").")});chain=chain.then(run);return chain}
function del(path){chain=chain.then(()=>remove(path)).catch(e=>{console.error(e);toast("No se pudo borrar.")});return chain}
const timers={};
const saveP=p=>{clearTimeout(timers[p.id]);timers[p.id]=setTimeout(()=>save("proyectos/"+p.id,p),500)};
const saveCfg=()=>{if(!S.cfgLoaded){toast("Esperando datos…");return}S.cfg=S.cfg||JSON.parse(JSON.stringify(cfg()));clearTimeout(timers.cfg);timers.cfg=setTimeout(()=>save("config/main",S.cfg),400)};
const mcfg=()=>{if(!S.cfg)S.cfg=JSON.parse(JSON.stringify(cfg()));return S.cfg};

/* ---------- cálculos ---------- */
const P=()=>S.proy[S.sel];
const movsOf=id=>Object.values(S.movs).filter(m=>m.p===id).sort((a,b)=>(a.f||"").localeCompare(b.f||"")||(a.ts||0)-(b.ts||0));
const usd=m=>m.mon==="USD"?num(m.m):(num(m.c)>0?num(m.m)/num(m.c):0);
const ars=m=>m.mon==="ARS"?num(m.m):num(m.m)*num(m.c);
const grupo=r=>(cfg().rubros.find(x=>x.n===r)||{g:"otros"}).g;
const m2h=p=>num(p.m2c)+num(p.m2s)*(p.cs??0.5)+num(p.m2d)*(p.cd??0.3);
function cotDe(f,td){const ks=Object.keys(S.cot).filter(k=>k<=f&&num(S.cot[k][td])>0).sort();const k=ks[ks.length-1];return k?{v:num(S.cot[k][td]),f:k}:null}
function gvParts(p){let pc=0,fx=0;(p.venta?.gastos||[]).forEach(g=>{if(g.tipo==="%")pc+=num(g.v)/100;else fx+=num(g.v)});return{pc,fx}}
function xirr(fl){if(fl.length<2||!fl.some(x=>x.v>0)||!fl.some(x=>x.v<0))return NaN;const t0=fl[0].d;const f=r=>fl.reduce((s,x)=>s+x.v/Math.pow(1+r,(x.d-t0)/864e5/365),0);let lo=-0.99,hi=10,flo=f(lo),fhi=f(hi);if(flo*fhi>0)return NaN;for(let i=0;i<120;i++){const mid=(lo+hi)/2,fm=f(mid);if(flo*fm<=0){hi=mid}else{lo=mid;flo=fm}}return(lo+hi)/2}
function flows(gs,neto,fv){const fl=gs.map(m=>({d:pd(m.f),v:-usd(m)})).filter(x=>x.d&&x.v);if(neto>0&&fv)fl.push({d:pd(fv),v:neto});return fl.sort((a,b)=>a.d-b.d)}
function mercado(p){const ng=num(p.negoc??8)/100;const cs=(p.comps||[]).filter(c=>num(c.m2)>0&&num(c.precio)>0).map(c=>{const u=num(c.precio)/num(c.m2);return{...c,u,adj:c.est==="Vendido"?u:u*(1-ng)}});const a=cs.map(c=>c.adj).sort((x,y)=>x-y);const n=a.length;const med=n?(n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2):NaN;const mean=n?a.reduce((s,x)=>s+x,0)/n:NaN;const ref=num(p.refZona)>0?num(p.refZona):med;return{cs,n,min:a[0],max:a[n-1],med,mean,ref}}
function calc(p){const ms=movsOf(p.id);const gs=ms.filter(m=>m.t!=="aporte");const grp={compra:0,obra:0,fijos:0,otros:0},rub={};let tot=0,totA=0,pend=0;
  gs.forEach(m=>{const u=usd(m);tot+=u;totA+=ars(m);grp[grupo(m.r)]+=u;rub[m.r]=(rub[m.r]||0)+u;if(m.est&&m.est!=="pagado")pend+=u});
  const m2=m2h(p);const V=num(p.venta?.precio);const{pc,fx}=gvParts(p);const gv=V*pc+fx;const neto=V-gv;const gan=neto-tot;const obj=num(p.obj??20)/100;
  const minEq=pc<1?(tot+fx)/(1-pc):NaN;const minObj=pc<1?(tot*(1+obj)+fx)/(1-pc):NaN;const tir=xirr(flows(gs,neto,p.venta?.fecha));const mk=mercado(p);
  const d0=gs.length?pd(gs[0].f):null,d1=pd(p.venta?.fecha);const meses=d0&&d1?(d1-d0)/864e5/30.44:NaN;
  return{ms,gs,grp,rub,tot,totA,pend,m2,V,gv,neto,gan,roi:tot?gan/tot:NaN,minEq,minObj,obj,tir,mk,meses,pc,fx}}
function escen(p,c,V){const gv=V*c.pc+c.fx,neto=V-gv,gan=neto-c.tot;return{V,gv,neto,gan,roi:c.tot?gan/c.tot:NaN,tir:xirr(flows(c.gs,neto,p.venta?.fecha)),m2:c.m2?V/c.m2:NaN}}
function socios(p,c){const ss=(p.socios||[]).map(s=>({n:s.n,pct:num(s.pct)/100,ap:0,pg:0}));const by=n=>ss.find(s=>s.n===n);let caja=0;
  c.ms.forEach(m=>{const u=usd(m);if(m.t==="aporte"){const s=by(m.pp);if(s)s.ap+=u;caja+=u}else{if(m.pp===CAJA||!m.pp)caja-=u;else{const s=by(m.pp);if(s)s.pg+=u}}});
  const T=ss.reduce((a,s)=>a+s.ap+s.pg,0);ss.forEach(s=>{s.puso=s.ap+s.pg;s.corr=s.pct*T;s.dif=s.puso-s.corr;s.rep=s.puso+s.pct*c.gan});
  const deu=ss.filter(s=>s.dif<-1).map(s=>({n:s.n,v:-s.dif})),acr=ss.filter(s=>s.dif>1).map(s=>({n:s.n,v:s.dif}));const tr=[];let i=0,j=0;
  while(i<deu.length&&j<acr.length){const v=Math.min(deu[i].v,acr[j].v);tr.push({de:deu[i].n,a:acr[j].n,v});deu[i].v-=v;acr[j].v-=v;if(deu[i].v<1)i++;if(acr[j].v<1)j++}
  return{ss,caja,T,tr,sumPct:ss.reduce((a,s)=>a+s.pct,0)}}

/* ---------- navegación ---------- */
function nav(){$("nav").innerHTML=TABS.map(([k,t])=>`<a href="#${k}" class="${S.view===k?"on":""}">${t}</a>`).join("");
  const ps=Object.values(S.proy).sort((a,b)=>(a.n||"").localeCompare(b.n||""));
  $("psel").innerHTML=ps.length?ps.map(p=>`<option value="${esc(p.id)}" ${p.id===S.sel?"selected":""}>${esc(p.n||"Sin nombre")}</option>`).join(""):`<option>Sin proyectos</option>`}
function route(){const h=location.hash.slice(1);S.view=TABS.some(t=>t[0]===h)?h:"tablero";render()}
function select(id){S.sel=id;try{localStorage.setItem("flip.sel",id)}catch(e){}render()}
function busy(){const a=document.activeElement;return a&&M.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)}
function soft(){clearTimeout(soft.h);soft.h=setTimeout(()=>{if(busy()){S.pend=true;return}render()},120)}
M.addEventListener("focusout",()=>setTimeout(()=>{if(S.pend&&!busy()){S.pend=false;render()}},150));
function render(){if(S.wait&&!Object.keys(S.proy).length){nav();M.innerHTML='<p class="mut">Cargando datos…</p>';return}if(S.sel&&!S.proy[S.sel])S.sel=null;if(!S.sel){const f=Object.keys(S.proy)[0];if(f)S.sel=f}nav();
  const p=P();const v=S.view;let h="";
  if(v==="tablero")h=vTablero();else if(v==="proveedores")h=vProv();else if(v==="ajustes")h=vAjustes();
  else if(!p)h=`<div class="card empty"><h2>Todavía no hay proyectos</h2><p class="mut">Creá uno para empezar a cargar gastos.</p><button data-a="nuevo">Crear proyecto</button></div>`;
  else h={resumen:vResumen,movimientos:vMovs,venta:vVenta,m2:vM2,socios:vSocios}[v](p);
  M.innerHTML=h;draws.forEach(f=>f());if($("fmov")){if(!$("m_c").value){const k=cotDe($("m_f").value,$("m_td").value);if(k)$("m_c").value=String(k.v).replace(".",",")}syncForm()}}
const draws=[];
const ros=[];
function fig(id,fn){draws.push(()=>{const h=$(id);if(!h)return;const s=h.querySelector("svg");const d=()=>fn(s,h.clientWidth,h.clientHeight);d();const ro=new ResizeObserver(d);ro.observe(h);ros.push(ro)})}
const resetDraws=()=>{draws.length=0;ros.splice(0).forEach(r=>r.disconnect())};

/* ---------- vistas ---------- */
function trio(c){const vals=[["Costo",c.m2?c.tot/c.m2:NaN,"var(--ink)"],["Venta",c.m2&&c.V?c.V/c.m2:NaN,"var(--ok)"],["Mercado",c.mk.ref,"var(--dot)"]];const mx=Math.max(...vals.map(x=>isFinite(x[1])?x[1]:0),1);
  return `<div class="trio">${vals.map(([n,v,col])=>`<div class="bar"><span class="mut">${n}</span><div class="track"><div class="fill" style="width:${isFinite(v)?v/mx*100:0}%;background:${col}"></div></div><span class="v">${isFinite(v)?fU(v)+"/m²":"—"}</span></div>`).join("")}</div>`}
function vTablero(){resetDraws();const ps=Object.values(S.proy);
  if(!ps.length)return `<h1>Tus obras</h1><div class="card empty"><h2>Todavía no hay proyectos</h2><p class="mut">Cargá la primera propiedad con su precio de compra y sus socios.</p><button data-a="nuevo">Crear proyecto</button></div>`;
  const cs=ps.map(p=>({p,c:calc(p)}));const inv=cs.reduce((a,x)=>a+x.c.tot,0),gan=cs.reduce((a,x)=>a+(x.c.V?x.c.gan:0),0);const act=ps.filter(p=>p.estado!=="Vendido").length;
  return `<div class="hero"><div><h1>Tus obras</h1><p class="sub">${ps.length} proyecto${ps.length>1?"s":""}, ${act} en curso. Ganancia estimada total con los precios de venta cargados.</p></div><div><div class="big ${cls(gan)}">${fU(gan)}</div><div class="mut" style="text-align:right">sobre ${fU(inv)} invertidos</div></div></div>
  <div class="pcards">${cs.map(({p,c})=>`<div class="card pc" data-a="abrir" data-id="${esc(p.id)}" tabindex="0"><div class="row sp"><span class="t">${esc(p.n)}</span><span class="tag ${p.estado==="Vendido"?"o":""}">${esc(p.estado||"En obra")}</span></div><div class="mut">${esc([p.tipo,p.zona].filter(Boolean).join(" · "))}${c.m2?" · "+nf1.format(c.m2)+" m²":""}</div>${trio(c)}<div class="row sp"><span>Invertido <b>${fU(c.tot)}</b></span><span>${c.V?`<b class="${cls(c.gan)}">${fP(c.roi)}</b> ganancia`:'<span class="mut">sin precio de venta</span>'}</span></div></div>`).join("")}</div>
  <div class="card"><div class="row sp"><h2>Comparativo de rentabilidad</h2><div class="row"><button class="ghost mini" data-a="xls-todos">Excel de todos</button></div></div>
  <div class="scroll"><table><thead><tr><th>Proyecto</th><th class="n">m²</th><th class="n">Invertido</th><th class="n">Compra/m²</th><th class="n">Obra/m²</th><th class="n">Costo/m²</th><th class="n">Venta/m²</th><th class="n">Mercado/m²</th><th class="n">Ganancia</th><th class="n">% s/inv.</th><th class="n">TIR anual</th><th class="n">Meses</th></tr></thead><tbody>
  ${cs.map(({p,c})=>`<tr><td>${esc(p.n)}</td><td class="n">${nf1.format(c.m2)}</td><td class="n">${fU(c.tot)}</td><td class="n">${c.m2?fU(c.grp.compra/c.m2):"—"}</td><td class="n">${c.m2?fU(c.grp.obra/c.m2):"—"}</td><td class="n">${c.m2?fU(c.tot/c.m2):"—"}</td><td class="n">${c.m2&&c.V?fU(c.V/c.m2):"—"}</td><td class="n">${fU(c.mk.ref)}</td><td class="n ${cls(c.gan)}">${c.V?fU(c.gan):"—"}</td><td class="n">${c.V?fP(c.roi):"—"}</td><td class="n">${fP(c.tir)}</td><td class="n">${isFinite(c.meses)?nf1.format(c.meses):"—"}</td></tr>`).join("")}</tbody></table></div></div>`}

function vResumen(p){resetDraws();const c=calc(p);const ali=[];const t=hoy();
  c.ms.filter(m=>m.est&&m.est!=="pagado"&&m.venc).forEach(m=>{const d=(pd(m.venc)-pd(t))/864e5;if(d<0)ali.push(`<div class="alert">Vencido el ${fD(m.venc)}: ${esc(m.d||m.r)}, ${fU(usd(m))}${m.cuo?" (cuota "+esc(m.cuo)+")":""}.</div>`);else if(d<=7)ali.push(`<div class="alert w">Vence el ${fD(m.venc)}: ${esc(m.d||m.r)}, ${fU(usd(m))}${m.cuo?" (cuota "+esc(m.cuo)+")":""}.</div>`)});
  const pres=p.pres||{};if(cfg().mods.pres)Object.keys(pres).forEach(r=>{const b=num(pres[r]),re=c.rub[r]||0;if(b>0&&re>b)ali.push(`<div class="alert">${esc(r)}: gastado ${fU(re)}, ${fP(re/b-1)} por encima del presupuesto de ${fU(b)}.</div>`);else if(b>0&&re>b*.9)ali.push(`<div class="alert w">${esc(r)}: ya usaste el ${fP(re/b)} del presupuesto.</div>`)});
  const rs=Object.keys({...c.rub,...(cfg().mods.pres?pres:{})}).map(r=>({r,v:c.rub[r]||0,b:num(pres[r])})).filter(x=>x.v||x.b).sort((a,b)=>b.v-a.v);const mx=Math.max(1,...rs.map(x=>Math.max(x.v,x.b)));
  const presT=Object.values(pres).reduce((a,v)=>a+num(v),0);
  fig("cum",(s,W,H)=>drawCum(s,W,H,c,presT));
  return `<div class="hero"><div><h1>${esc(p.n)}</h1><p class="sub">${esc([p.tipo,p.dir,p.zona].filter(Boolean).join(" · "))}${c.m2?" · "+nf1.format(c.m2)+" m² homogeneizados":""}</p></div><div><div class="mut" style="text-align:right">Ganancia estimada</div><div class="big ${cls(c.gan)}">${c.V?fU(c.gan):"—"}</div></div></div>
  ${ali.join("")}
  <div class="kpis"><div class="kpi"><span>Invertido total</span><b>${fU(c.tot)}</b><small>${fA(c.totA)} a cotiz. de cada pago</small></div><div class="kpi"><span>Compra</span><b>${fU(c.grp.compra)}</b><small>${c.m2?fU(c.grp.compra/c.m2)+"/m²":""}</small></div><div class="kpi"><span>Obra</span><b>${fU(c.grp.obra)}</b><small>${c.m2?fU(c.grp.obra/c.m2)+"/m²":""}</small></div><div class="kpi"><span>Gastos fijos</span><b>${fU(c.grp.fijos+c.grp.otros)}</b><small>expensas, ABL, servicios</small></div><div class="kpi"><span>Rentabilidad</span><b class="${cls(c.gan)}">${c.V?fP(c.roi):"—"}</b><small>TIR anual ${fP(c.tir)}</small></div>${c.pend?`<div class="kpi"><span>Pendiente de pago</span><b class="neg">${fU(c.pend)}</b><small>incluido en el total</small></div>`:""}</div>
  <div class="grid g2"><div class="card cflex"><h2>Gasto acumulado</h2><p class="note">En dólares, a la cotización de cada pago${presT?". La línea roja es el presupuesto total.":"."}</p><div class="fig" id="cum"><svg></svg></div></div>
  <div class="card"><div class="row sp"><h2>Por rubro</h2>${cfg().mods.pres?`<button class="ghost mini" data-a="pres">Presupuesto</button>`:""}</div><div class="bars">${rs.length?rs.map(x=>`<div class="bar"><span>${esc(x.r)}</span><div class="track"><div class="fill ${x.b&&x.v>x.b?"over":""}" style="width:${x.v/mx*100}%"></div>${x.b?`<div class="budget" style="left:${x.b/mx*100}%" title="Presupuesto"></div>`:""}</div><span class="v">${fU(x.v)}${x.b?`<br><small class="mut">de ${fU(x.b)}</small>`:""}</span></div>`).join(""):'<p class="mut">Sin gastos cargados.</p>'}</div></div></div>
  <div class="row sec"><button data-a="ir" data-v="movimientos">+ Cargar gasto</button><button class="ghost" data-a="xls">Exportar Excel</button><button class="ghost" data-a="pdf">Exportar PDF</button><button class="ghost" data-a="datos">Datos del proyecto</button></div>`}

function drawCum(s,W,H,c,presT){const g=c.gs.filter(m=>m.f);if(!g.length){s.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle">Sin gastos todavía</text>`;return}
  const pts=[];let a=0;g.forEach(m=>{a+=usd(m);pts.push({d:pd(m.f),a})});const L=W<520?44:62,R=14,T=14,B=28;const d0=pts[0].d,d1=new Date(Math.max(pts[pts.length-1].d,d0.getTime()+864e5*20));
  const ymax=Math.max(a,presT)*1.08;const x=d=>L+(d-d0)/(d1-d0)*(W-L-R),y=v=>H-B-v/ymax*(H-T-B);const st=Math.pow(10,Math.floor(Math.log10(ymax/4)));const step=[1,2,2.5,5,10].map(k=>k*st).find(k=>ymax/k<=5);
  let o="";for(let v=0;v<=ymax;v+=step)o+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${v>=1000?nf0.format(v/1000)+"k":nf0.format(v)}</text>`;
  const ms=[];const m0=new Date(d0.getFullYear(),d0.getMonth()+1,1);for(let d=m0;d<=d1;d=new Date(d.getFullYear(),d.getMonth()+1,1))ms.push(d);const every=Math.ceil(ms.length/(W<520?4:8));
  ms.forEach((d,i)=>{if(i%every)return;o+=`<line x1="${x(d)}" x2="${x(d)}" y1="${H-B}" y2="${H-B+4}" stroke="var(--mute)"/><text x="${x(d)}" y="${H-8}" text-anchor="middle">${d.toLocaleDateString("es-AR",{month:"short"})}${d.getMonth()===0?" "+String(d.getFullYear()).slice(2):""}</text>`});
  let path=`M${x(pts[0].d)},${y(0)}`;let prev=0;pts.forEach(p=>{path+=`L${x(p.d)},${y(prev)}L${x(p.d)},${y(p.a)}`;prev=p.a});path+=`L${W-R},${y(prev)}`;
  o+=`<path d="${path}L${W-R},${y(0)}Z" fill="var(--ink)" opacity=".12"/><path d="${path}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>`;
  if(presT)o+=`<line x1="${L}" x2="${W-R}" y1="${y(presT)}" y2="${y(presT)}" stroke="var(--brick)" stroke-width="2" stroke-dasharray="6 4"/>`;
  o+=`<line x1="${L}" x2="${W-R}" y1="${y(0)}" y2="${y(0)}" stroke="var(--ink)"/><text x="${W-R}" y="${y(a)-8}" text-anchor="end" font-weight="700">${fU(a)}</text>`;s.innerHTML=o}

function selOpts(arr,v,extra=""){return arr.map(x=>{const[val,t]=Array.isArray(x)?x:[x,x];return `<option value="${esc(val)}" ${val===v?"selected":""}>${esc(t)}</option>`}).join("")+extra}
function vMovs(p){resetDraws();const c=calc(p);const e=S.edit&&S.movs[S.edit]?S.movs[S.edit]:null;const C=cfg();
  const f=e||{t:"gasto",r:(C.rubros.find(r=>r.g==="obra")||C.rubros[0]).n,f:hoy(),mon:"ARS",td:C.tipoDolar,est:"pagado",pp:(p.socios||[])[0]?.n||CAJA,medio:C.medios[1]||C.medios[0]};
  const pps=[CAJA,...(p.socios||[]).map(s=>s.n)];if(f.pp&&!pps.includes(f.pp))pps.push(f.pp);
  const provs=Object.values(S.provs).sort((a,b)=>(a.n||"").localeCompare(b.n||""));
  // acumulados
  const ac={},ar={};let at=0;c.ms.forEach(m=>{if(m.t==="aporte")return;at+=usd(m);ar[m.r]=(ar[m.r]||0)+usd(m);ac[m.id]={t:at,r:ar[m.r]}});
  const F=S.filt;const q=F.q.toLowerCase();const list=c.ms.filter(m=>(!F.r||m.r===F.r||(F.r==="__ap"&&m.t==="aporte"))&&(!F.pp||m.pp===F.pp)&&(!q||[m.d,m.r,m.pp,S.provs[m.prov]?.n].join(" ").toLowerCase().includes(q))).reverse();
  const fs=list.reduce((a,m)=>a+(m.t==="aporte"?0:usd(m)),0);
  return `<h1>Gastos y aportes</h1><p class="sub">${esc(p.n)} · ${c.gs.length} gastos por ${fU(c.tot)}</p>
  <form class="card" id="fmov"><div class="row sp"><h2>${e?"Editar movimiento":"Cargar movimiento"}</h2>${e?'<button type="button" class="ghost mini" data-a="cancel">Cancelar edición</button>':""}</div>
  <div class="fgrid">
  <div><label for="m_t">Tipo</label><select id="m_t">${selOpts([["gasto","Gasto"],["aporte","Aporte de capital"]],f.t)}</select></div>
  <div><label for="m_f">Fecha de pago</label><input type="date" id="m_f" value="${esc(f.f)}"></div>
  <div class="w2 xg"><label for="m_r">Rubro</label><select id="m_r">${C.rubros.map(r=>`<option ${r.n===f.r?"selected":""}>${esc(r.n)}</option>`).join("")}<option value="__new">+ Nuevo rubro…</option></select></div>
  <div class="xg" id="nr" hidden><label for="m_rn">Nombre del rubro nuevo</label><input id="m_rn"></div>
  <div class="xg" id="nrg" hidden><label for="m_rg">Grupo</label><select id="m_rg">${selOpts(Object.entries(GRUPOS),"obra")}</select></div>
  <div class="w2"><label for="m_d">Detalle</label><input id="m_d" value="${esc(f.d)}" placeholder="Ej.: cableado completo, 2º pago"></div>
  <div><label for="m_m">Monto</label><input id="m_m" inputmode="decimal" value="${f.m!=null?esc(String(f.m).replace(".",",")):""}" placeholder="0"></div>
  <div><label for="m_mon">Moneda</label><select id="m_mon">${selOpts([["ARS","Pesos"],["USD","Dólares"]],f.mon)}</select></div>
  <div><label for="m_td">Dólar</label><select id="m_td">${selOpts(Object.entries(TD),f.td||C.tipoDolar)}</select></div>
  <div><label for="m_c">Cotización ($ por US$)</label><input id="m_c" inputmode="decimal" value="${f.c?esc(String(f.c).replace(".",",")):""}"></div>
  <div class="w2"><label>Equivalente</label><div id="m_eq" class="note" style="min-height:44px;display:flex;align-items:center"></div></div>
  <div><label for="m_pp" id="l_pp">Pagó</label><select id="m_pp">${selOpts(pps,f.pp)}<option value="__new">+ Otra persona…</option></select></div>
  <div id="npp" hidden><label for="m_ppn">Nombre</label><input id="m_ppn"></div>
  <div class="xg"><label for="m_medio">Medio de pago</label><select id="m_medio">${selOpts(C.medios,f.medio)}</select></div>
  <div class="xg"><label for="m_prov">Proveedor</label><select id="m_prov"><option value="">—</option>${provs.map(x=>`<option value="${esc(x.id)}" ${x.id===f.prov?"selected":""}>${esc(x.n)}</option>`).join("")}<option value="__new">+ Nuevo proveedor…</option></select></div>
  <div id="npv" hidden><label for="m_pvn">Nombre del proveedor</label><input id="m_pvn"></div>
  <div id="npt" hidden><label for="m_pvt">Teléfono</label><input id="m_pvt" type="tel"></div>
  ${C.mods.estado?`<div class="xg"><label for="m_est">Estado</label><select id="m_est">${selOpts([["pagado","Pagado"],["pendiente","Pendiente"],["cuotas","En cuotas"]],f.est||"pagado")}</select></div>
  <div class="xg ve"><label for="m_venc">Vencimiento</label><input type="date" id="m_venc" value="${esc(f.venc)}"></div>
  <div class="xg ve"><label for="m_cuo">Cuota</label><input id="m_cuo" value="${esc(f.cuo)}" placeholder="Ej.: 2 de 6"></div>`:""}
  ${C.mods.comp?`<div class="w2 xg"><label for="m_file">Comprobante (opcional)</label><input type="file" id="m_file" accept="image/*,application/pdf">${f.comp?`<div class="note">Adjunto: <a href="#" data-a="vcomp" data-path="${esc(f.comp.path)}">${esc(f.comp.name||"ver")}</a></div>`:""}</div>`:""}
  </div><div class="row sec"><button type="submit">${e?"Guardar cambios":"Guardar"}</button><span class="note" id="m_msg"></span></div></form>
  <div class="card sec"><div class="row sp"><h2>Libro de movimientos</h2><div class="row"><button class="ghost mini" data-a="xls">Excel</button><button class="ghost mini" data-a="pdf">PDF</button></div></div>
  <div class="fgrid" style="margin-bottom:12px"><div><label for="f_q">Buscar</label><input id="f_q" value="${esc(F.q)}" placeholder="Detalle, proveedor…"></div><div><label for="f_r">Rubro</label><select id="f_r"><option value="">Todos</option><option value="__ap" ${F.r==="__ap"?"selected":""}>Solo aportes</option>${Object.keys(c.rub).map(r=>`<option ${r===F.r?"selected":""}>${esc(r)}</option>`).join("")}</select></div><div><label for="f_pp">Pagó</label><select id="f_pp"><option value="">Todos</option>${selOpts(pps,F.pp)}</select></div><div class="note">Filtrado: ${list.length} movimientos, gastos ${fU(fs)}</div></div>
  <div class="scroll"><table><thead><tr><th>Fecha</th><th>Rubro</th><th>Detalle</th><th>Pagó</th><th class="n">Monto</th><th class="n">Cotiz.</th><th class="n">US$</th><th class="n">Acum. obra</th><th class="n">Acum. rubro</th><th></th></tr></thead><tbody>
  ${list.map(m=>{const a=ac[m.id];const pr=S.provs[m.prov];return `<tr><td style="white-space:nowrap">${fD(m.f)}</td><td>${m.t==="aporte"?'<span class="tag o">Aporte</span>':esc(m.r)}</td><td>${esc(m.d)}${pr?`<div class="note">${esc(pr.n)}</div>`:""}${m.est&&m.est!=="pagado"?` <span class="tag r">${m.est==="cuotas"?"Cuotas "+esc(m.cuo||""):"Pendiente"}${m.venc?" · vence "+fD(m.venc):""}</span>`:""}${m.comp?` <a href="#" data-a="vcomp" data-path="${esc(m.comp.path)}">comprobante</a>`:""}</td><td>${esc(m.pp)}<div class="note">${esc(m.medio)}</div></td><td class="n">${m.mon==="USD"?fU(num(m.m)):fA(num(m.m))}</td><td class="n">${m.mon==="ARS"?nf2.format(num(m.c)):"—"}<div class="note">${esc(TD[m.td]||"")}</div></td><td class="n"><b>${fU(usd(m))}</b></td><td class="n">${a?fU(a.t):""}</td><td class="n">${a?fU(a.r):""}</td><td class="n"><button class="ghost mini" data-a="emov" data-id="${esc(m.id)}">Editar</button> <button class="ghost mini" data-a="dmov" data-id="${esc(m.id)}" aria-label="Borrar">✕</button></td></tr>`}).join("")||'<tr><td colspan="10" class="mut">No hay movimientos con estos filtros.</td></tr>'}
  </tbody></table></div></div>`}

function syncForm(){const g=id=>$(id);if(!g("fmov"))return;const t=g("m_t").value;document.querySelectorAll(".xg").forEach(x=>x.hidden=t==="aporte");
  if(t!=="aporte"){g("nr").hidden=g("nrg").hidden=g("m_r").value!=="__new"}else{g("nr").hidden=g("nrg").hidden=true}
  g("l_pp").textContent=t==="aporte"?"Aportó":"Pagó";g("npp").hidden=g("m_pp").value!=="__new";
  const pv=g("m_prov");if(pv){g("npv").hidden=g("npt").hidden=pv.value!=="__new"||t==="aporte"}
  const es=g("m_est");if(es)document.querySelectorAll(".ve").forEach(x=>x.hidden=es.value==="pagado"||t==="aporte");
  const m=num(g("m_m").value),c=num(g("m_c").value),mon=g("m_mon").value;
  const k=cotDe(g("m_f").value,g("m_td").value);
  let note=k?`${TD[g("m_td").value]} del ${fD(k.f)}: $ ${nf2.format(k.v)}`:"Sin cotización cargada para esa fecha: escribila a mano o cargala en Ajustes.";
  g("m_eq").textContent=(m&&c?(mon==="ARS"?fU(m/c):fA(m*c))+" · ":"")+note}
function autoCot(){const k=cotDe($("m_f").value,$("m_td").value);if(k)$("m_c").value=String(k.v).replace(".",",");syncForm()}

async function submitMov(){const p=P();const C=mcfg();const g=id=>$(id);const t=g("m_t").value;const e=S.edit&&S.movs[S.edit];
  const m=num(g("m_m").value);if(!m){toast("Falta el monto.");return}const c=num(g("m_c").value);if(!c){toast("Falta la cotización del dólar para convertir.");return}
  let r=g("m_r").value;if(t==="gasto"&&r==="__new"){r=g("m_rn").value.trim();if(!r){toast("Escribí el nombre del rubro.");return}if(!C.rubros.some(x=>x.n===r)){C.rubros.push({n:r,g:g("m_rg").value});saveCfg()}}
  let pp=g("m_pp").value;if(pp==="__new"){pp=g("m_ppn").value.trim()||CAJA}
  let prov=g("m_prov")?g("m_prov").value:"";if(prov==="__new"){const n=g("m_pvn").value.trim();if(n){const id=uid();const o={id,n,tel:g("m_pvt").value.trim(),rubro:r};S.provs[id]=o;save("proveedores/"+id,o);prov=id}else prov=""}
  const o={...(e||{}),id:e?e.id:uid(),p:p.id,t,f:g("m_f").value||hoy(),r:t==="aporte"?"Aporte de capital":r,d:g("m_d").value.trim(),m,mon:g("m_mon").value,td:g("m_td").value,c,pp,ts:e?.ts||Date.now()};
  if(t==="gasto"){o.medio=g("m_medio").value;o.prov=prov;if(g("m_est")){o.est=g("m_est").value;o.venc=o.est==="pagado"?"":g("m_venc").value;o.cuo=o.est==="cuotas"?g("m_cuo").value.trim():""}}
  const file=g("m_file")?.files?.[0];
  if(file&&t==="gasto"){if(file.size>10*1024*1024){toast("El comprobante pesa más de 10 MB: no se subió.")}else{g("m_msg").textContent="Subiendo comprobante…";const path=o.id+"/"+Date.now()+"-"+(file.name||"archivo").normalize("NFD").replace(/[^\w.\-]+/g,"_");const up=await supabase.storage.from("comprobantes").upload(path,file,{upsert:true,contentType:file.type||undefined});if(up.error)toast("No se pudo subir el comprobante ("+up.error.message+").");else{if(o.comp?.path)supabase.storage.from("comprobantes").remove([o.comp.path]);o.comp={path,name:file.name}}}}
  S.movs[o.id]=o;S.edit=null;await save("movimientos/"+o.id,o);
  const c2=calc(p);toast(t==="aporte"?`Aporte guardado: ${fU(usd(o))} de ${o.pp}.`:`Guardado ${fU(usd(o))}. Acumulado obra: ${fU(c2.tot)} · ${o.r}: ${fU(c2.rub[o.r]||0)}`,6000);render()}

function vVenta(p){resetDraws();const c=calc(p);const v=p.venta||{};const sc=(p.esc&&p.esc.length?p.esc:[c.minEq,c.minObj,c.V||c.mk.ref*c.m2].filter(x=>isFinite(x)&&x>0)).map(V=>escen(p,c,num(V)));
  const mx=Math.max(1,...sc.map(s=>Math.abs(s.gan)));
  return `<div class="hero"><div><h1>Venta y ganancia</h1><p class="sub">${esc(p.n)} · invertido ${fU(c.tot)}${isFinite(c.meses)?" · "+nf1.format(c.meses)+" meses de inversión":""}</p></div><div><div class="mut" style="text-align:right">${v.vendido?"Ganancia real":"Ganancia si vendés a "+fU(c.V)}</div><div class="big ${cls(c.gan)}">${c.V?fU(c.gan):"—"}</div></div></div>
  <div class="kpis"><div class="kpi"><span>Neto de la venta</span><b>${fU(c.neto)}</b><small>gastos de venta ${fU(c.gv)}</small></div><div class="kpi"><span>Ganancia sobre inversión</span><b class="${cls(c.gan)}">${c.V?fP(c.roi):"—"}</b><small>ganancia ÷ invertido</small></div><div class="kpi"><span>TIR anual</span><b>${fP(c.tir)}</b><small>según fechas de cada pago</small></div><div class="kpi"><span>Precio mínimo sin perder</span><b>${fU(c.minEq)}</b><small>${c.m2?fU(c.minEq/c.m2)+"/m²":""}</small></div><div class="kpi"><span>Precio para ganar ${nf0.format(c.obj*100)}%</span><b>${fU(c.minObj)}</b><small>${c.m2?fU(c.minObj/c.m2)+"/m²":""}</small></div></div>
  <div class="grid g2"><div class="card"><h2>Datos de la venta</h2><div class="fgrid">
   <div><label for="v_p">Precio de venta (US$)</label><input id="v_p" data-pv="precio" inputmode="decimal" value="${v.precio?esc(v.precio):""}"></div>
   <div><label for="v_f">Fecha de venta${v.vendido?"":" estimada"}</label><input type="date" id="v_f" data-pv="fecha" value="${esc(v.fecha)}"></div>
   <div><label for="v_o">Ganancia objetivo %</label><input id="v_o" data-pf="obj" inputmode="decimal" value="${esc(p.obj??20)}"></div>
   <div><label for="v_v">Estado</label><select id="v_v" data-pv="vendido">${selOpts([["","Estimada"],["1","Ya vendida"]],v.vendido?"1":"")}</select></div></div>
   <h3 class="sec">Gastos de venta</h3><p class="note">Porcentaje sobre el precio o monto fijo en dólares. Editables para este proyecto; la plantilla para proyectos nuevos está en Ajustes.</p>
   <div class="scroll"><table><tbody>${(v.gastos||[]).map((g,i)=>`<tr><td><input data-gv="${i}" data-k="n" value="${esc(g.n)}" aria-label="Concepto"></td><td style="width:110px"><select data-gv="${i}" data-k="tipo" aria-label="Tipo">${selOpts([["%","%"],["USD","US$"]],g.tipo)}</select></td><td style="width:110px"><input data-gv="${i}" data-k="v" inputmode="decimal" value="${esc(g.v)}" aria-label="Valor"></td><td class="n">${fU(g.tipo==="%"?c.V*num(g.v)/100:num(g.v))}</td><td><button class="ghost mini" data-a="dgv" data-i="${i}" aria-label="Quitar">✕</button></td></tr>`).join("")}<tr class="tot"><td colspan="3">Total gastos de venta</td><td class="n">${fU(c.gv)}</td><td></td></tr></tbody></table></div>
   <button class="ghost mini sec" data-a="agv">+ Agregar gasto de venta</button></div>
  <div class="card"><h2>Simulador de escenarios</h2><p class="note">Probá varios precios a la vez. Si no cargás ninguno, se muestran el precio mínimo, el del objetivo y tu precio estimado.</p>
   <div class="row" style="margin:10px 0"><input id="esc_in" inputmode="decimal" placeholder="Precio en US$" style="max-width:200px"><button class="mini" data-a="aesc">Agregar</button>${p.esc&&p.esc.length?'<button class="ghost mini" data-a="cesc">Limpiar</button>':""}</div>
   <div class="scroll"><table><thead><tr><th class="n">Precio</th><th class="n">US$/m²</th><th class="n">Neto</th><th class="n">Ganancia</th><th class="n">%</th><th class="n">TIR</th><th></th></tr></thead><tbody>${sc.map((s,i)=>`<tr><td class="n"><b>${fU(s.V)}</b></td><td class="n">${fU(s.m2)}</td><td class="n">${fU(s.neto)}</td><td class="n ${cls(s.gan)}">${fU(s.gan)}<div class="track" style="height:6px;margin-top:4px"><div class="fill ${s.gan<0?"over":""}" style="width:${Math.abs(s.gan)/mx*100}%;${s.gan>=0?"background:var(--ok)":""}"></div></div></td><td class="n">${fP(s.roi)}</td><td class="n">${fP(s.tir)}</td><td>${p.esc&&p.esc.length?`<button class="ghost mini" data-a="desc" data-i="${i}" aria-label="Quitar">✕</button>`:""}</td></tr>`).join("")}</tbody></table></div>
   <p class="note sec">La TIR toma cada gasto en su fecha y el neto de la venta en la fecha ${v.vendido?"":"estimada "}de venta. Los aportes de los socios no cuentan como flujo: son la forma de financiar los gastos.</p></div></div>`}

function vM2(p){resetDraws();const c=calc(p);const mk=c.mk;const m2=c.m2;const ng=num(p.negoc??8);
  const per=v=>m2?v/m2:NaN;const costo=per(c.tot),venta=c.V?per(c.V):NaN,compra=per(c.grp.compra),minE=per(c.minEq);
  const vMerc=mk.ref*m2,gMerc=isFinite(vMerc)?escen(p,c,vMerc):null;
  fig("ruler",(s,W,H)=>drawRuler(s,W,H,mk,[["Compra",compra,"var(--mute)"],["Costo total",costo,"var(--ink)"],["Precio mínimo",minE,"var(--brick)"],["Tu venta",venta,"var(--ok)"],[num(p.refZona)>0?"Referencia zona":"Mediana zona",mk.ref,"var(--dot)"]]));
  const row=(n,v,ex="")=>`<tr><td>${n}</td><td class="n"><b>${fU(v)}</b></td><td class="n">${isFinite(mk.ref)&&isFinite(v)?fP(v/mk.ref-1):"—"}</td><td class="note">${ex}</td></tr>`;
  return `<h1>Metro cuadrado y mercado</h1><p class="sub">${esc(p.n)} · ${esc(p.zona||"zona sin cargar")} · ${nf1.format(m2)} m² homogeneizados</p>
  <div class="kpis"><div class="kpi"><span>Costo total por m²</span><b>${fU(costo)}</b><small>${isFinite(mk.ref)?fP(costo/mk.ref-1)+" vs mercado":""}</small></div><div class="kpi"><span>Compraste a</span><b>${fU(compra)}/m²</b><small>${isFinite(mk.ref)?fP(compra/mk.ref-1)+" vs mercado":"cargá comparables"}</small></div><div class="kpi"><span>Mercado de la zona</span><b>${fU(mk.ref)}/m²</b><small>${num(p.refZona)>0?"referencia manual":mk.n+" comparables, mediana"}</small></div><div class="kpi"><span>Si vendés a precio de mercado</span><b class="${gMerc?cls(gMerc.gan):""}">${gMerc?fU(gMerc.gan):"—"}</b><small>${gMerc?fU(vMerc)+" · "+fP(gMerc.roi):""}</small></div><div class="kpi"><span>Margen de seguridad</span><b>${isFinite(mk.ref)&&isFinite(minE)?fP(1-minE/mk.ref):"—"}</b><small>cuánto puede bajar el mercado sin perder</small></div></div>
  <div class="card"><h2>Dónde está tu obra en la regla de la zona</h2><div class="legend"><span><i style="background:var(--dot)"></i>Comparable vendido</span><span><i style="background:transparent;border:2px solid var(--dot)"></i>Publicado (ajustado −${nf0.format(ng)}% de negociación)</span></div><div class="fig" id="ruler" style="min-height:250px"><svg></svg></div></div>
  <div class="grid g2 sec"><div class="card"><h2>Tus números por m²</h2><div class="scroll"><table><thead><tr><th>Concepto</th><th class="n">US$/m²</th><th class="n">vs mercado</th><th></th></tr></thead><tbody>
   ${row("Compra (precio + gastos)",compra)}${row("Obra",per(c.grp.obra))}${row("Gastos fijos y otros",per(c.grp.fijos+c.grp.otros))}${row("Costo total",costo)}${row("Precio mínimo sin perder",minE,"incluye gastos de venta")}${row("Precio para objetivo "+nf0.format(c.obj*100)+"%",per(c.minObj))}${row("Tu precio de venta",venta)}<tr><td>Ganancia por m²</td><td class="n"><b class="${cls(c.gan)}">${c.V?fU(per(c.gan)):"—"}</b></td><td></td><td></td></tr>
   </tbody></table></div>
   <h3 class="sec">Superficie</h3><div class="fgrid"><div><label for="s_c">Cubiertos m²</label><input id="s_c" data-pf="m2c" inputmode="decimal" value="${esc(p.m2c??"")}"></div><div><label for="s_s">Semicubiertos m²</label><input id="s_s" data-pf="m2s" inputmode="decimal" value="${esc(p.m2s??"")}"></div><div><label for="s_d">Descubiertos m²</label><input id="s_d" data-pf="m2d" inputmode="decimal" value="${esc(p.m2d??"")}"></div><div><label for="s_cs">Coef. semicub.</label><input id="s_cs" data-pf="cs" inputmode="decimal" value="${esc(p.cs??0.5)}"></div><div><label for="s_cd">Coef. descub.</label><input id="s_cd" data-pf="cd" inputmode="decimal" value="${esc(p.cd??0.3)}"></div></div>
   <p class="note">m² homogeneizados = cubiertos + semicubiertos × coef. + descubiertos × coef. Cargá los m² de cada comparable con el mismo criterio para que la comparación sea pareja.</p></div>
  <div class="card"><h2>Mercado de la zona</h2><div class="kpis sm" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr))"><div class="kpi"><span>Mínimo</span><b>${fU(mk.min)}</b></div><div class="kpi"><span>Mediana</span><b>${fU(mk.med)}</b></div><div class="kpi"><span>Promedio</span><b>${fU(mk.mean)}</b></div><div class="kpi"><span>Máximo</span><b>${fU(mk.max)}</b></div></div>
   <div class="fgrid"><div><label for="z_n">Descuento negociación publicados %</label><input id="z_n" data-pf="negoc" inputmode="decimal" value="${esc(ng)}"></div><div><label for="z_r">Referencia manual US$/m²</label><input id="z_r" data-pf="refZona" inputmode="decimal" value="${esc(p.refZona||"")}" placeholder="vacío = mediana"></div></div>
   <p class="note">Los avisos publicados suelen cerrar por debajo del precio pedido; el descuento los lleva a un valor de cierre estimado. La referencia manual sirve para cargar un valor de un informe (por ejemplo, de escribanos o portales) y reemplaza a la mediana.</p></div></div>
  <div class="card sec"><div class="row sp"><h2>Comparables</h2><button class="mini" data-a="acomp">+ Agregar comparable</button></div><div class="scroll"><table><thead><tr><th>Dirección / descripción</th><th class="n">m²</th><th class="n">Precio US$</th><th>Estado</th><th class="n">US$/m²</th><th class="n">Ajustado</th><th>Link</th><th></th></tr></thead><tbody>
   ${(p.comps||[]).map((k,i)=>{const x=mk.cs.find(y=>y.id===k.id);return `<tr><td><input data-cp="${i}" data-k="dir" value="${esc(k.dir)}" aria-label="Dirección"></td><td class="n" style="width:90px"><input data-cp="${i}" data-k="m2" inputmode="decimal" value="${esc(k.m2)}" aria-label="m²"></td><td class="n" style="width:130px"><input data-cp="${i}" data-k="precio" inputmode="decimal" value="${esc(k.precio)}" aria-label="Precio"></td><td style="width:130px"><select data-cp="${i}" data-k="est" aria-label="Estado">${selOpts(["Publicado","Vendido"],k.est)}</select></td><td class="n">${x?fU(x.u):"—"}</td><td class="n"><b>${x?fU(x.adj):"—"}</b></td><td style="width:170px"><input data-cp="${i}" data-k="link" value="${esc(k.link)}" placeholder="https://…" aria-label="Link">${/^https:\/\//.test(k.link||"")?`<a href="${esc(k.link)}" target="_blank" rel="noopener" class="note">abrir</a>`:""}</td><td><button class="ghost mini" data-a="dcomp" data-i="${i}" aria-label="Quitar">✕</button></td></tr>`}).join("")||'<tr><td colspan="8" class="mut">Cargá avisos o ventas cercanas de propiedades parecidas para comparar.</td></tr>'}
  </tbody></table></div></div>`}

function drawRuler(s,W,H,mk,marks){const vals=[...mk.cs.map(c=>c.adj),...marks.map(m=>m[1])].filter(v=>isFinite(v)&&v>0);if(!vals.length){s.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle">Cargá superficie, gastos y comparables para ver la regla</text>`;return}
  let lo=Math.min(...vals),hi=Math.max(...vals);const pad=(hi-lo||hi*.2)*.1;lo=Math.max(0,lo-pad);hi+=pad;const L=16,R=16;const x=v=>L+(v-lo)/(hi-lo)*(W-L-R);const ay=96;let o="";
  const st=Math.pow(10,Math.floor(Math.log10((hi-lo)/4)));const step=[1,2,2.5,5,10].map(k=>k*st).find(k=>(hi-lo)/k<=(W<520?4:8));
  for(let v=Math.ceil(lo/step)*step;v<=hi;v+=step)o+=`<line x1="${x(v)}" x2="${x(v)}" y1="${ay-6}" y2="${ay+6}" stroke="var(--mute)"/><text x="${x(v)}" y="${ay+22}" text-anchor="middle" fill="var(--mute)">${nf0.format(v)}</text>`;
  o+=`<line x1="${L}" x2="${W-R}" y1="${ay}" y2="${ay}" stroke="var(--ink)" stroke-width="2"/>`;
  if(isFinite(mk.min)&&mk.n>1)o+=`<rect x="${x(mk.min)}" y="${ay-58}" width="${Math.max(2,x(mk.max)-x(mk.min))}" height="52" fill="var(--soft)"/>`;
  const used=[];mk.cs.forEach(c=>{const cx=x(c.adj);let lv=0;while(used.some(u=>u.l===lv&&Math.abs(u.x-cx)<12))lv++;used.push({x:cx,l:lv});const cy=ay-14-lv*13;o+=c.est==="Vendido"?`<circle cx="${cx}" cy="${cy}" r="5.5" fill="var(--dot)"><title>${esc(c.dir)}: ${fU(c.adj)}/m²</title></circle>`:`<circle cx="${cx}" cy="${cy}" r="4.5" fill="var(--panel)" stroke="var(--dot)" stroke-width="2"><title>${esc(c.dir)}: ${fU(c.u)}/m² publicado</title></circle>`});
  if(mk.n)o+=`<text x="${L}" y="16" fill="var(--mute)">Comparables de la zona, US$/m²</text>`;
  const ms=marks.filter(m=>isFinite(m[1])&&m[1]>0).map(m=>({n:m[0],v:m[1],col:m[2],x:x(m[1])})).sort((a,b)=>a.x-b.x);const lanes=[];let tl="";
  ms.forEach(m=>{const lab=m.n+" "+nf0.format(m.v);const w=lab.length*7.2+8;let anchor="middle",lx=m.x-w/2;if(lx<L){lx=L;anchor="start"}if(lx+w>W-R){lx=W-R-w;anchor="end"}let ln=0;while(lanes[ln]!=null&&lanes[ln]>lx)ln++;lanes[ln]=lx+w;const ly=ay+48+ln*22;const tx=anchor==="middle"?m.x:anchor==="start"?L:W-R;
   o+=`<line x1="${m.x}" x2="${m.x}" y1="${ay-4}" y2="${ly-13}" stroke="${m.col}" stroke-width="2"/><path d="M${m.x-6},${ay+2}L${m.x+6},${ay+2}L${m.x},${ay-6}Z" fill="${m.col}"/>`;tl+=`<text x="${tx}" y="${ly}" text-anchor="${anchor}" font-weight="700" fill="${m.col}">${esc(lab)}</text>`});
  s.innerHTML=o+tl}

function vSocios(p){resetDraws();const c=calc(p);const so=socios(p,c);
  return `<h1>Socios</h1><p class="sub">${esc(p.n)} · quién puso cuánto, cuánto le corresponde y cómo quedan</p>
  <div class="grid g2"><div class="card"><h2>Participación</h2><div class="scroll"><table><thead><tr><th>Socio</th><th class="n">% participación</th><th></th></tr></thead><tbody>${(p.socios||[]).map((s,i)=>`<tr><td><input data-so="${i}" data-k="n" value="${esc(s.n)}" aria-label="Nombre"></td><td style="width:140px"><input data-so="${i}" data-k="pct" inputmode="decimal" value="${esc(s.pct)}" aria-label="Porcentaje"></td><td><button class="ghost mini" data-a="dso" data-i="${i}" aria-label="Quitar">✕</button></td></tr>`).join("")}</tbody></table></div>
   ${Math.abs(so.sumPct-1)>.001&&so.ss.length?`<div class="alert w sec">Los porcentajes suman ${fP(so.sumPct)}; deberían sumar 100%.</div>`:""}
   <div class="row sec"><button class="ghost mini" data-a="aso">+ Agregar socio</button><button class="mini" data-a="ir" data-v="movimientos">+ Registrar aporte</button></div>
   <p class="note sec">Un aporte de capital entra a la "${CAJA}". Los gastos pagados con la caja no suman a nadie; los que paga un socio de su bolsillo cuentan como puestos por él.</p></div>
  <div class="card"><h2>Cómo quedan hoy</h2><div class="scroll"><table><thead><tr><th>Socio</th><th class="n">Aportes</th><th class="n">Pagó directo</th><th class="n">Puso</th><th class="n">Le corresponde</th><th class="n">Diferencia</th></tr></thead><tbody>${so.ss.map(s=>`<tr><td>${esc(s.n)}</td><td class="n">${fU(s.ap)}</td><td class="n">${fU(s.pg)}</td><td class="n"><b>${fU(s.puso)}</b></td><td class="n">${fU(s.corr)}</td><td class="n ${cls(s.dif)}">${fU(s.dif)}</td></tr>`).join("")}<tr class="tot"><td>Total</td><td colspan="2" class="n">Caja: ${fU(so.caja)}</td><td class="n">${fU(so.T)}</td><td></td><td></td></tr></tbody></table></div>
   <h3 class="sec">Para quedar parejos</h3>${so.tr.length?so.tr.map(t=>`<p style="margin:4px 0"><b>${esc(t.de)}</b> le debe <b>${fU(t.v)}</b> a <b>${esc(t.a)}</b></p>`).join(""):'<p class="mut">Están parejos según sus porcentajes.</p>'}
   ${c.V?`<h3 class="sec">Reparto al vender a ${fU(c.V)}</h3><div class="scroll"><table><tbody>${so.ss.map(s=>`<tr><td>${esc(s.n)}</td><td class="n">devuelve ${fU(s.puso)}</td><td class="n">+ ganancia ${fU(s.pct*c.gan)}</td><td class="n"><b>${fU(s.rep)}</b></td></tr>`).join("")}</tbody></table></div><p class="note">Cada socio recupera lo que puso y se lleva su porcentaje de la ganancia; así no hace falta compensar antes de la venta.</p>`:""}</div></div>`}

function vProv(){resetDraws();const ps=Object.values(S.provs).sort((a,b)=>(a.n||"").localeCompare(b.n||""));const all=Object.values(S.movs);
  return `<div class="row sp"><div><h1>Proveedores y contratistas</h1><p class="sub">Contacto e historial de pagos en todos los proyectos</p></div><button data-a="aprov">+ Proveedor</button></div>
  <div class="card"><div class="scroll"><table><thead><tr><th>Nombre</th><th>Rubro</th><th>Contacto</th><th class="n">Pagos</th><th class="n">Total pagado</th><th>Último pago</th><th></th></tr></thead><tbody>${ps.map(v=>{const ms=all.filter(m=>m.prov===v.id).sort((a,b)=>(b.f||"").localeCompare(a.f||""));const t=ms.reduce((a,m)=>a+usd(m),0);
   return `<tr><td><b>${esc(v.n)}</b>${v.notas?`<div class="note">${esc(v.notas)}</div>`:""}</td><td>${esc(v.rubro)}</td><td>${esc(v.tel)}${v.email?`<div class="note">${esc(v.email)}</div>`:""}</td><td class="n">${ms.length}</td><td class="n">${fU(t)}</td><td>${ms[0]?fD(ms[0].f)+" · "+esc(S.proy[ms[0].p]?.n||""):"—"}</td><td class="n"><button class="ghost mini" data-a="hprov" data-id="${esc(v.id)}">Historial</button> <button class="ghost mini" data-a="eprov" data-id="${esc(v.id)}">Editar</button></td></tr>`}).join("")||'<tr><td colspan="7" class="mut">Todavía no hay proveedores. También se crean al cargar un gasto.</td></tr>'}</tbody></table></div></div>`}

function vAjustes(){resetDraws();const C=cfg();const ks=Object.keys(S.cot).sort().reverse();
  return `<h1>Ajustes</h1><p class="sub">Todo lo que usan los proyectos: dólar, rubros, gastos de venta, cotizaciones y módulos opcionales</p>
  <div class="grid g2"><div class="card"><h2>Dólar y módulos</h2><div class="fgrid"><div><label for="a_td">Dólar por defecto</label><select id="a_td" data-cf="tipoDolar">${selOpts(Object.entries(TD),C.tipoDolar)}</select></div></div>
   <h3 class="sec">Módulos opcionales</h3>${[["comp","Comprobante adjunto a cada gasto"],["estado","Estado del pago, cuotas y vencimientos"],["pres","Presupuesto por rubro con alertas"]].map(([k,t])=>`<label style="display:flex;gap:10px;align-items:center;color:var(--ink);min-height:40px"><input type="checkbox" data-mod="${k}" ${C.mods[k]?"checked":""} style="width:22px;min-height:22px"> ${t}</label>`).join("")}
   <h3 class="sec">Medios de pago</h3><input id="a_med" data-cf="medios" value="${esc(C.medios.join(", "))}"><p class="note">Separados por coma.</p>
   <h3 class="sec">Administradores</h3><p class="note">Todos los usuarios son administradores: cargan, editan y ven todo, y pueden sumar a otros.</p>
   <div class="scroll"><table><tbody>${S.admins.filter(a=>a.is_admin).map(a=>`<tr><td><b>${esc(a.nombre||"")}</b><div class="note">${esc(a.email)}</div></td><td class="n">${a.id===userId?'<span class="tag">Vos</span>':`<button class="ghost mini" data-a="dadm" data-id="${esc(a.id)}">Quitar acceso</button>`}</td></tr>`).join("")||'<tr><td class="mut">Cargando…</td></tr>'}</tbody></table></div>
   <div class="row sec"><button class="mini" data-a="aadm">+ Hacer administrador a alguien</button><a href="/cuenta" class="note">Cambiar mi contraseña</a></div></div>
  <div class="card"><h2>Rubros</h2><p class="note">Son la plantilla de todos los proyectos. El grupo define si cuenta como compra, obra o gasto fijo en los cálculos por m².</p><div class="scroll"><table><tbody>${C.rubros.map((r,i)=>`<tr><td><input data-ru="${i}" data-k="n" value="${esc(r.n)}" aria-label="Rubro"></td><td style="width:150px"><select data-ru="${i}" data-k="g" aria-label="Grupo">${selOpts(Object.entries(GRUPOS),r.g)}</select></td><td><button class="ghost mini" data-a="dru" data-i="${i}" aria-label="Quitar">✕</button></td></tr>`).join("")}</tbody></table></div><button class="ghost mini sec" data-a="aru">+ Rubro</button></div></div>
  <div class="grid g2 sec"><div class="card"><h2>Plantilla de gastos de venta</h2><p class="note">Se copia a cada proyecto nuevo; después se edita en cada uno.</p><div class="scroll"><table><tbody>${C.gv.map((g,i)=>`<tr><td><input data-tg="${i}" data-k="n" value="${esc(g.n)}" aria-label="Concepto"></td><td style="width:100px"><select data-tg="${i}" data-k="tipo" aria-label="Tipo">${selOpts([["%","%"],["USD","US$"]],g.tipo)}</select></td><td style="width:100px"><input data-tg="${i}" data-k="v" inputmode="decimal" value="${esc(g.v)}" aria-label="Valor"></td><td><button class="ghost mini" data-a="dtg" data-i="${i}" aria-label="Quitar">✕</button></td></tr>`).join("")}</tbody></table></div><button class="ghost mini sec" data-a="atg">+ Concepto</button></div>
  <div class="card"><h2>Cotizaciones del dólar</h2><p class="note">Precio de venta por fecha. Se actualizan solas todos los días (dolarapi.com y argentinadatos.com); las que cargás a mano quedan marcadas con ✎ y la actualización nunca las pisa. Al cargar un gasto se usa la de esa fecha o la anterior más cercana, y siempre se puede cambiar a mano.</p>
   <div class="row" style="margin-bottom:12px"><button class="ghost mini" data-a="ucot">Actualizar ahora</button><label style="display:flex;gap:6px;align-items:center;margin:0">Traer historial desde <input type="date" id="c_desde" value="2024-01-01" style="width:auto"></label><button class="ghost mini" data-a="hcot">Traer</button></div>
   <div class="fgrid"><div><label for="c_f">Fecha</label><input type="date" id="c_f" value="${hoy()}"></div><div><label for="c_b">Blue</label><input id="c_b" inputmode="decimal"></div><div><label for="c_m">MEP</label><input id="c_m" inputmode="decimal"></div><div><label for="c_o">Oficial</label><input id="c_o" inputmode="decimal"></div><div><button class="mini" data-a="acot">Guardar</button></div></div>
   <div class="scroll sec" style="max-height:320px;overflow-y:auto"><table><thead><tr><th>Fecha</th><th class="n">Blue</th><th class="n">MEP</th><th class="n">Oficial</th><th></th></tr></thead><tbody>${ks.slice(0,200).map(k=>`<tr><td>${fD(k)}</td>${["blue","mep","oficial"].map(t=>`<td class="n">${num(S.cot[k][t])?nf2.format(num(S.cot[k][t])):"—"}${S.cot[k].src?.[t]==="manual"?' <span title="Cargada a mano">✎</span>':""}</td>`).join("")}<td class="n"><button class="ghost mini" data-a="dcot" data-id="${esc(k)}" aria-label="Borrar">✕</button></td></tr>`).join("")||'<tr><td colspan="5" class="mut">Sin cotizaciones cargadas.</td></tr>'}</tbody></table></div>
   <details class="sec"><summary>Pegar muchas de una vez</summary><p class="note">Una por línea: fecha;blue;mep;oficial (fecha como 2026-12-02 o 02/12/2026). Sirve para pegar desde una planilla.</p><textarea id="c_bulk" placeholder="02/12/2026;1670;1657,79;1640"></textarea><button class="mini" data-a="bcot">Importar</button></details></div></div>`}

/* ---------- diálogos ---------- */
function dlg(html,onok){const f=$("dlgf");f.innerHTML=html+`<div class="row sec" style="justify-content:flex-end"><button value="cancel" class="ghost" formnovalidate>Cancelar</button><button value="ok" id="dlgok">Guardar</button></div>`;const d=$("dlg");d.returnValue="";d.onclose=()=>{if(d.returnValue==="ok")onok(f)};d.showModal()}
function dNuevo(){const C=cfg();dlg(`<h2>Nuevo proyecto</h2><div class="fgrid"><div class="w2"><label for="n_n">Nombre</label><input id="n_n" required placeholder="Ej.: PH Gorriti"></div><div><label for="n_t">Tipo</label><select id="n_t">${selOpts(["Departamento","PH","Casa","Local","Otro"],"Departamento")}</select></div><div class="w2"><label for="n_d">Dirección</label><input id="n_d"></div><div><label for="n_z">Zona / barrio</label><input id="n_z"></div><div><label for="n_m">m² cubiertos</label><input id="n_m" inputmode="decimal"></div><div><label for="n_f">Fecha de compra</label><input type="date" id="n_f" value="${hoy()}"></div><div><label for="n_p">Precio de compra US$</label><input id="n_p" inputmode="decimal"></div><div><label for="n_g">Gastos de compra US$</label><input id="n_g" inputmode="decimal" placeholder="escritura, comisión"></div><div class="w2"><label for="n_s">Socios y %</label><input id="n_s" placeholder="Martín 50, Juan 50"></div></div><p class="note">El precio y los gastos de compra se cargan como movimientos pagados por el primer socio; después los podés editar.</p>`,f=>{
  const n=$("n_n").value.trim()||"Proyecto nuevo";const id=uid();const so=$("n_s").value.split(",").map(x=>x.trim()).filter(Boolean).map(x=>{const m=x.match(/^(.*?)\s*(\d+(?:[.,]\d+)?)\s*%?$/);return m?{n:m[1].trim(),pct:num(m[2])}:{n:x,pct:0}});
  if(so.length&&so.every(s=>!s.pct))so.forEach(s=>s.pct=+(100/so.length).toFixed(2));const fc=$("n_f").value||hoy();const fv=pd(fc);fv.setMonth(fv.getMonth()+8);
  const p={id,n,tipo:$("n_t").value,dir:$("n_d").value.trim(),zona:$("n_z").value.trim(),m2c:num($("n_m").value),m2s:0,m2d:0,cs:.5,cd:.3,fc,estado:"En obra",socios:so,obj:20,negoc:8,comps:[],pres:{},esc:[],venta:{precio:0,fecha:fv.getFullYear()+"-"+String(fv.getMonth()+1).padStart(2,"0")+"-"+String(fv.getDate()).padStart(2,"0"),gastos:JSON.parse(JSON.stringify(C.gv))}};
  S.proy[id]=p;save("proyectos/"+id,p);const pp=so[0]?.n||CAJA;const k=cotDe(fc,C.tipoDolar);
  [[num($("n_p").value),"Precio de compra","Compra del inmueble"],[num($("n_g").value),"Gastos de compra (escritura, sellos, comisión)","Escritura, sellos y comisión"]].forEach(([v,r,d],i)=>{if(!v)return;const m={id:uid(),p:id,t:"gasto",f:fc,r,d,m:v,mon:"USD",td:C.tipoDolar,c:k?k.v:0,pp,medio:"Transferencia",est:"pagado",ts:Date.now()+i};S.movs[m.id]=m;save("movimientos/"+m.id,m)});
  select(id);location.hash="resumen"})}
function dDatos(){const p=P();dlg(`<h2>Datos del proyecto</h2><div class="fgrid"><div class="w2"><label for="e_n">Nombre</label><input id="e_n" value="${esc(p.n)}"></div><div><label for="e_t">Tipo</label><select id="e_t">${selOpts(["Departamento","PH","Casa","Local","Otro"],p.tipo)}</select></div><div class="w2"><label for="e_d">Dirección</label><input id="e_d" value="${esc(p.dir)}"></div><div><label for="e_z">Zona / barrio</label><input id="e_z" value="${esc(p.zona)}"></div><div><label for="e_f">Fecha de compra</label><input type="date" id="e_f" value="${esc(p.fc)}"></div><div><label for="e_e">Estado</label><select id="e_e">${selOpts(["En obra","En venta","Vendido"],p.estado)}</select></div></div><details class="sec"><summary class="neg">Borrar proyecto</summary><p class="note">Borra el proyecto y todos sus movimientos. No se puede deshacer.</p><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="e_del" style="width:22px;min-height:22px"> Sí, borrar "${esc(p.n)}"</label></details>`,()=>{
  if($("e_del").checked){movsOf(p.id).forEach(m=>{delete S.movs[m.id];del("movimientos/"+m.id)});delete S.proy[p.id];del("proyectos/"+p.id);S.sel=null;location.hash="tablero";render();return}
  Object.assign(p,{n:$("e_n").value.trim()||p.n,tipo:$("e_t").value,dir:$("e_d").value.trim(),zona:$("e_z").value.trim(),fc:$("e_f").value,estado:$("e_e").value});save("proyectos/"+p.id,p);render()})}
function dPres(){const p=P();const C=cfg();const others=Object.values(S.proy).filter(x=>x.id!==p.id&&x.pres&&Object.keys(x.pres).length);
  dlg(`<h2>Presupuesto por rubro (US$)</h2>${others.length?`<div class="row" style="margin-bottom:12px"><select id="pr_src" style="max-width:260px"><option value="">Copiar de otro proyecto…</option>${others.map(o=>`<option value="${esc(o.id)}">${esc(o.n)}</option>`).join("")}</select><label style="display:flex;gap:6px;align-items:center;color:var(--ink);margin:0"><input type="checkbox" id="pr_m2" checked style="width:20px;min-height:20px"> ajustar por m²</label><button type="button" class="ghost mini" id="pr_go">Copiar</button></div>`:""}<div class="fgrid">${C.rubros.map((r,i)=>`<div><label for="pr_${i}">${esc(r.n)}</label><input id="pr_${i}" inputmode="decimal" value="${num((p.pres||{})[r.n])||""}"></div>`).join("")}</div>`,()=>{
  const pr={};C.rubros.forEach((r,i)=>{const v=num($("pr_"+i).value);if(v)pr[r.n]=v});p.pres=pr;save("proyectos/"+p.id,p);render()});
  const go=$("pr_go");if(go)go.onclick=()=>{const o=S.proy[$("pr_src").value];if(!o)return;const k=$("pr_m2").checked&&m2h(o)&&m2h(p)?m2h(p)/m2h(o):1;C.rubros.forEach((r,i)=>{const v=num(o.pres[r.n]);$("pr_"+i).value=v?Math.round(v*k):""})}}
function dProv(v){v=v||{id:uid()};dlg(`<h2>${v.n?"Editar proveedor":"Nuevo proveedor"}</h2><div class="fgrid"><div class="w2"><label for="v_n">Nombre</label><input id="v_n" value="${esc(v.n)}" required></div><div><label for="v_r">Rubro</label><select id="v_r"><option value="">—</option>${selOpts(cfg().rubros.map(r=>r.n),v.rubro)}</select></div><div><label for="v_t">Teléfono</label><input id="v_t" type="tel" value="${esc(v.tel)}"></div><div class="w2"><label for="v_e">Email</label><input id="v_e" type="email" value="${esc(v.email)}"></div><div class="w2"><label for="v_x">Notas</label><input id="v_x" value="${esc(v.notas)}" placeholder="CUIT, alias, matrícula…"></div></div>${v.n?`<label style="display:flex;gap:8px;align-items:center;color:var(--ink);margin-top:12px"><input type="checkbox" id="v_del" style="width:22px;min-height:22px"> Borrar proveedor (los pagos quedan)</label>`:""}`,()=>{
  if($("v_del")?.checked){delete S.provs[v.id];del("proveedores/"+v.id);render();return}const o={...v,n:$("v_n").value.trim()||"Sin nombre",rubro:$("v_r").value,tel:$("v_t").value.trim(),email:$("v_e").value.trim(),notas:$("v_x").value.trim()};S.provs[o.id]=o;save("proveedores/"+o.id,o);render()})}
function dHist(v){const ms=Object.values(S.movs).filter(m=>m.prov===v.id).sort((a,b)=>(b.f||"").localeCompare(a.f||""));dlg(`<h2>${esc(v.n)}</h2><p class="note">${esc(v.tel)} ${esc(v.email)}</p><div class="scroll"><table><thead><tr><th>Fecha</th><th>Proyecto</th><th>Detalle</th><th class="n">US$</th></tr></thead><tbody>${ms.map(m=>`<tr><td>${fD(m.f)}</td><td>${esc(S.proy[m.p]?.n)}</td><td>${esc(m.d||m.r)}</td><td class="n">${fU(usd(m))}</td></tr>`).join("")||'<tr><td colspan="4" class="mut">Sin pagos.</td></tr>'}</tbody></table></div>`,()=>{});$("dlgok").hidden=true}

/* ---------- exportar ---------- */
const libs={};
function lib(src){return libs[src]||(libs[src]=new Promise((ok,ko)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>{delete libs[src];ko()};document.head.appendChild(s)}))}
async function dlSave(filename,data){const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));const a=document.createElement("a");a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
const slug=s=>String(s||"proyecto").normalize("NFD").replace(/[^\w]+/g,"-").replace(/^-|-$/g,"").toLowerCase();
function movRows(p){return movsOf(p.id).map(m=>({Fecha:m.f,Tipo:m.t==="aporte"?"Aporte":"Gasto",Rubro:m.r,Grupo:m.t==="aporte"?"":GRUPOS[grupo(m.r)],Detalle:m.d||"",Pagó:m.pp,Medio:m.medio||"",Proveedor:S.provs[m.prov]?.n||"",Moneda:m.mon,Monto:num(m.m),Dólar:TD[m.td]||"",Cotización:num(m.c),"US$":+usd(m).toFixed(2),"$":Math.round(ars(m)),Estado:m.est||"",Vencimiento:m.venc||"",Cuota:m.cuo||"",Comprobante:m.comp?.name||""}))}
function resumenRows(p,c){const so=socios(p,c);return[["Proyecto",p.n],["Dirección",p.dir||""],["Zona",p.zona||""],["m² homogeneizados",+c.m2.toFixed(2)],["Invertido total US$",Math.round(c.tot)],["Compra US$",Math.round(c.grp.compra)],["Obra US$",Math.round(c.grp.obra)],["Fijos y otros US$",Math.round(c.grp.fijos+c.grp.otros)],["Costo US$/m²",c.m2?Math.round(c.tot/c.m2):""],["Precio de venta US$",c.V],["Gastos de venta US$",Math.round(c.gv)],["Ganancia US$",Math.round(c.gan)],["Ganancia %",+(c.roi*100).toFixed(1)||""],["TIR anual %",isFinite(c.tir)?+(c.tir*100).toFixed(1):""],["Precio mínimo US$",Math.round(c.minEq)],["Mercado zona US$/m²",isFinite(c.mk.ref)?Math.round(c.mk.ref):""],[],["Socio","%","Puso US$","Le corresponde US$","Diferencia US$","Reparto al vender US$"],...so.ss.map(s=>[s.n,s.pct*100,Math.round(s.puso),Math.round(s.corr),Math.round(s.dif),Math.round(s.rep)])]}
async function xls(todos){try{toast("Preparando Excel…");await lib("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js")}catch(e){toast("No se pudo cargar el generador de Excel.");return}
  const X=window.XLSX,wb=X.utils.book_new();const ps=todos?Object.values(S.proy):[P()];
  if(todos)X.utils.book_append_sheet(wb,X.utils.json_to_sheet(ps.map(p=>{const c=calc(p);return{Proyecto:p.n,Estado:p.estado||"","m²":+c.m2.toFixed(1),"Invertido US$":Math.round(c.tot),"Compra/m²":c.m2?Math.round(c.grp.compra/c.m2):"","Obra/m²":c.m2?Math.round(c.grp.obra/c.m2):"","Costo/m²":c.m2?Math.round(c.tot/c.m2):"","Venta/m²":c.m2&&c.V?Math.round(c.V/c.m2):"","Mercado/m²":isFinite(c.mk.ref)?Math.round(c.mk.ref):"","Ganancia US$":c.V?Math.round(c.gan):"","Ganancia %":c.V?+(c.roi*100).toFixed(1):"","TIR %":isFinite(c.tir)?+(c.tir*100).toFixed(1):""}})),"Comparativo");
  ps.forEach((p,i)=>{const c=calc(p);const tag=todos?(" "+(i+1)):"";X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(resumenRows(p,c)),("Resumen"+tag).slice(0,31));X.utils.book_append_sheet(wb,X.utils.json_to_sheet(movRows(p)),("Movimientos"+tag).slice(0,31));
   X.utils.book_append_sheet(wb,X.utils.json_to_sheet(Object.entries(c.rub).map(([r,v])=>({Rubro:r,Grupo:GRUPOS[grupo(r)],"US$":Math.round(v),"Presupuesto US$":num((p.pres||{})[r])||"",...(c.m2?{"US$/m²":Math.round(v/c.m2)}:{})}))),("Por rubro"+tag).slice(0,31));
   if(!todos)X.utils.book_append_sheet(wb,X.utils.json_to_sheet(c.mk.cs.map(k=>({Comparable:k.dir,"m²":num(k.m2),"Precio US$":num(k.precio),Estado:k.est,"US$/m²":Math.round(k.u),"Ajustado US$/m²":Math.round(k.adj),Link:k.link||""}))),"Comparables")});
  const out=X.write(wb,{bookType:"xlsx",type:"array"});await dlSave((todos?"flipping-todos":slug(P().n))+"-"+hoy()+".xlsx",new Blob([out]))}
async function pdf(){const p=P();const c=calc(p);try{toast("Preparando PDF…");await lib("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");await lib("https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js")}catch(e){toast("No se pudo cargar el generador de PDF.");return}
  const doc=new window.jspdf.jsPDF({unit:"pt",format:"a4"});const t=s=>String(s).replace(/−/g,"-");doc.setFont("helvetica","bold");doc.setFontSize(20);doc.text(t(p.n),40,50);doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text(t([p.tipo,p.dir,p.zona].filter(Boolean).join(" · ")+" · informe del "+fD(hoy())),40,68);
  const st={styles:{fontSize:9},headStyles:{fillColor:[21,19,17]},margin:{left:40,right:40}};
  doc.autoTable({...st,startY:84,head:[["Indicador","Valor"]],body:resumenRows(p,c).slice(3,16).map(r=>[r[0],typeof r[1]==="number"?nf0.format(r[1]):String(r[1]??"")])});
  doc.autoTable({...st,startY:doc.lastAutoTable.finalY+18,head:[["Rubro","US$","US$/m²"]],body:Object.entries(c.rub).sort((a,b)=>b[1]-a[1]).map(([r,v])=>[r,t(fU(v)),c.m2?t(fU(v/c.m2)):""])});
  const so=socios(p,c);if(so.ss.length)doc.autoTable({...st,startY:doc.lastAutoTable.finalY+18,head:[["Socio","%","Puso","Le corresponde","Diferencia"]],body:so.ss.map(s=>[s.n,fP(s.pct),t(fU(s.puso)),t(fU(s.corr)),t(fU(s.dif))])});
  doc.autoTable({...st,startY:doc.lastAutoTable.finalY+18,head:[["Fecha","Rubro","Detalle","Pagó","Monto","US$"]],body:movsOf(p.id).map(m=>[fD(m.f),m.t==="aporte"?"Aporte":m.r,m.d||"",m.pp||"",t(m.mon==="USD"?fU(num(m.m)):fA(num(m.m))),t(fU(usd(m)))])});
  await dlSave(slug(p.n)+"-"+hoy()+".pdf",doc.output("blob"))}

/* ---------- eventos ---------- */
const A={nuevo:dNuevo,abrir:b=>{select(b.dataset.id);location.hash="resumen"},ir:b=>{location.hash=b.dataset.v},datos:dDatos,pres:dPres,
 cancel:()=>{S.edit=null;render()},emov:b=>{S.edit=b.dataset.id;render();scrollTo({top:0,behavior:"smooth"})},
 dmov:b=>{const m=S.movs[b.dataset.id];if(!m)return;if(A.dmov.arm!==m.id){A.dmov.arm=m.id;b.textContent="¿Borrar?";b.classList.add("red");return}delete S.movs[m.id];del("movimientos/"+m.id);if(m.comp?.path)supabase.storage.from("comprobantes").remove([m.comp.path]);toast("Movimiento borrado.");render()},
 agv:()=>{const p=P();p.venta=p.venta||{};(p.venta.gastos=p.venta.gastos||[]).push({n:"Nuevo gasto",tipo:"USD",v:0});saveP(p);render()},
 dgv:b=>{const p=P();p.venta.gastos.splice(+b.dataset.i,1);saveP(p);render()},
 aesc:()=>{const p=P();const v=num($("esc_in").value);if(!v)return;p.esc=[...(p.esc||[]),v].sort((a,b)=>a-b);saveP(p);render()},
 desc:b=>{const p=P();p.esc.splice(+b.dataset.i,1);saveP(p);render()},cesc:()=>{const p=P();p.esc=[];saveP(p);render()},
 acomp:()=>{const p=P();(p.comps=p.comps||[]).push({id:uid(),dir:"",m2:"",precio:"",est:"Publicado",link:""});saveP(p);render()},
 dcomp:b=>{const p=P();p.comps.splice(+b.dataset.i,1);saveP(p);render()},
 aso:()=>{const p=P();(p.socios=p.socios||[]).push({n:"Socio "+((p.socios.length||0)+1),pct:0});saveP(p);render()},
 dso:b=>{const p=P();p.socios.splice(+b.dataset.i,1);saveP(p);render()},
 aprov:()=>dProv(),eprov:b=>dProv(S.provs[b.dataset.id]),hprov:b=>dHist(S.provs[b.dataset.id]),
 aru:()=>{mcfg().rubros.push({n:"Rubro nuevo",g:"obra"});saveCfg();render()},dru:b=>{mcfg().rubros.splice(+b.dataset.i,1);saveCfg();render()},
 atg:()=>{mcfg().gv.push({n:"Nuevo concepto",tipo:"USD",v:0});saveCfg();render()},dtg:b=>{mcfg().gv.splice(+b.dataset.i,1);saveCfg();render()},
 acot:()=>{const f=$("c_f").value;if(!f)return;const o={blue:num($("c_b").value),mep:num($("c_m").value),oficial:num($("c_o").value)};if(!o.blue&&!o.mep&&!o.oficial){toast("Cargá al menos un valor.");return}const nv2=Object.fromEntries(Object.entries(o).filter(e=>e[1]));S.cot[f]={...(S.cot[f]||{}),...nv2};save("cotizaciones/"+f,nv2);render()},
 dcot:b=>{delete S.cot[b.dataset.id];del("cotizaciones/"+b.dataset.id);render()},
 bcot:()=>{let n=0;$("c_bulk").value.split(/\n/).forEach(l=>{const p=l.split(/[;\t]/).map(x=>x.trim());if(p.length<2)return;let f=p[0];const m=f.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)f=m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0");if(!/^\d{4}-\d{2}-\d{2}$/.test(f))return;const o={};["blue","mep","oficial"].forEach((k,i)=>{const v=num(p[i+1]);if(v)o[k]=v});if(!Object.keys(o).length)return;S.cot[f]={...(S.cot[f]||{}),...o};save("cotizaciones/"+f,o);n++});toast(n+" cotizaciones importadas.");render()},
 xls:()=>xls(false),"xls-todos":()=>xls(true),pdf:pdf,
 vcomp:async b=>{const w=window.open("","_blank");const{data,error}=await supabase.storage.from("comprobantes").createSignedUrl(b.dataset.path,600);if(error||!data){w&&w.close();toast("No se pudo abrir el comprobante.");return}if(w)w.location.href=data.signedUrl;else location.href=data.signedUrl},
 ucot:()=>traerCot(),hcot:()=>traerCot($("c_desde").value),
 aadm:dAdmin,
 dadm:async b=>{if(A.dadm.arm!==b.dataset.id){A.dadm.arm=b.dataset.id;b.textContent="¿Seguro?";b.classList.add("red");return}const r=await api("/api/admins","DELETE",{id:b.dataset.id});if(r){toast("Acceso quitado.");loadAdmins()}}};
async function api(url,method,body){try{const r=await fetch(url,{method,headers:{"content-type":"application/json"},body:body?JSON.stringify(body):undefined});const j=await r.json().catch(()=>({}));if(!r.ok){toast(j.error||("Error "+r.status));return null}return j}catch(e){toast("Sin conexión con el servidor.");return null}}
async function loadAdmins(){const r=await api("/api/admins","GET");if(r){S.admins=r;soft()}}
async function traerCot(desde){toast(desde?"Trayendo historial desde "+fD(desde)+"…":"Actualizando cotizaciones…",15000);const r=await api("/api/cotizaciones","POST",desde?{desde}:{});if(!r)return;await loadCot();toast(r.guardadas+" cotizaciones actualizadas"+(r.errores?.length?". Aviso: "+r.errores.join("; "):"."),7000);render()}
function dAdmin(){dlg(`<h2>Hacer administrador a alguien</h2><p class="note">Va a poder ver, cargar y editar todo, y sumar a otros. Pasale el email y la contraseña inicial por un canal privado; después la puede cambiar en Ajustes.</p><div class="fgrid"><div class="w2"><label for="ad_e">Email</label><input id="ad_e" type="email" required></div><div><label for="ad_n">Nombre</label><input id="ad_n"></div><div><label for="ad_p">Contraseña inicial</label><input id="ad_p" type="text" minlength="8" placeholder="mínimo 8 caracteres"></div></div><p class="note">Si esa persona ya tiene usuario, no hace falta contraseña: solo se le da acceso.</p>`,async()=>{const r=await api("/api/admins","POST",{email:$("ad_e").value,nombre:$("ad_n").value,password:$("ad_p").value});if(r){toast(r.existente?"Listo: ahora es administrador.":"Usuario creado como administrador.");loadAdmins()}})}
M.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;e.preventDefault();const f=A[b.dataset.a];if(f)f(b)});
M.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches(".pc"))A.abrir(e.target)});
M.addEventListener("submit",e=>{e.preventDefault();if(e.target.id==="fmov")submitMov()});
M.addEventListener("input",e=>{const t=e.target;if(t.closest("#fmov"))syncForm();if(/^f_/.test(t.id)&&t.id==="f_q"){S.filt.q=t.value;clearTimeout(timers.q);timers.q=setTimeout(()=>{const pos=t.selectionStart;render();const n=$("f_q");n.focus();n.setSelectionRange(pos,pos)},300)}});
M.addEventListener("change",e=>{const t=e.target;const p=P();const d=t.dataset;
  if(t.id==="m_f"||t.id==="m_td")return autoCot();if(t.closest("#fmov"))return syncForm();
  if(t.id==="f_r"||t.id==="f_pp"){S.filt[t.id.slice(2)]=t.value;return render()}
  const nv=v=>["pct","v","m2","precio"].includes(d.k)?num(v):v;
  if(d.pf){p[d.pf]=num(t.value);saveP(p);return render()}
  if(d.pv){p.venta=p.venta||{};p.venta[d.pv]=d.pv==="precio"?num(t.value):d.pv==="vendido"?!!t.value:t.value;if(d.pv==="vendido"&&t.value)p.estado="Vendido";saveP(p);return render()}
  if(d.gv!=null){p.venta.gastos[+d.gv][d.k]=nv(t.value);saveP(p);return render()}
  if(d.cp!=null){p.comps[+d.cp][d.k]=nv(t.value);saveP(p);return render()}
  if(d.so!=null){p.socios[+d.so][d.k]=nv(t.value);saveP(p);return render()}
  if(d.ru!=null){const C=mcfg();const old=C.rubros[+d.ru].n;C.rubros[+d.ru][d.k]=t.value;if(d.k==="n"&&old!==t.value){Object.values(S.movs).filter(m=>m.r===old).forEach(m=>{m.r=t.value;save("movimientos/"+m.id,m)})}saveCfg();return render()}
  if(d.tg!=null){mcfg().gv[+d.tg][d.k]=nv(t.value);saveCfg();return render()}
  if(d.cf){const C=mcfg();C[d.cf]=d.cf==="medios"?t.value.split(",").map(x=>x.trim()).filter(Boolean):t.value;saveCfg();return render()}
  if(d.mod){const C=mcfg();C.mods={...C.mods,[d.mod]:t.checked};saveCfg();return render()}});
$("psel").onchange=e=>select(e.target.value);$("bnew").onclick=dNuevo;
window.addEventListener("hashchange",route);

/* ---------- datos ---------- */
async function pageAll(q){const out=[];for(let from=0;;from+=1000){const{data,error}=await q().range(from,from+999);if(error)throw error;out.push(...data);if(data.length<1000)return out}}
async function loadCot(){const rows=await pageAll(()=>supabase.from("cotizaciones").select("fecha,tipo,valor,fuente").order("fecha"));const o={};rows.forEach(r=>{const k=r.fecha;o[k]=o[k]||{src:{}};o[k][r.tipo]=num(r.valor);o[k].src[r.tipo]=r.fuente});S.cot=o}
function applyCfg(d){S.cfg=JSON.parse(JSON.stringify({...cfg(),...(d||{}),mods:{...cfg().mods,...((d&&d.mods)||{})}}))}
function onChange(pl){const col=pl.table,ev=pl.eventType,row=ev==="DELETE"?pl.old:pl.new;if(!row)return;
  if(col==="cotizaciones"){const k=row.fecha;if(ev==="DELETE"){if(k&&S.cot[k])delete S.cot[k][row.tipo]}else{S.cot[k]=S.cot[k]||{src:{}};S.cot[k][row.tipo]=num(row.valor);S.cot[k].src={...(S.cot[k].src||{}),[row.tipo]:row.fuente}}return soft()}
  if(col==="config"){if(ev!=="DELETE"&&Date.now()-(recent["config/main"]||0)>3000){applyCfg(row.datos);soft()}return}
  const key={proyectos:"proy",movimientos:"movs",proveedores:"provs"}[col];if(!key)return;
  if(Date.now()-(recent[col+"/"+row.id]||0)<3000)return;
  if(ev==="DELETE")delete S[key][row.id];else S[key][row.id]=FROM_ROW[col](row);soft()}
async function boot(){route();const to=setTimeout(()=>{if(!S.loaded.proyectos)banner("No se pudo conectar con la base de datos todavía. Lo que ves puede estar incompleto.")},10000);
  const who=document.createElement("span");who.className="who";who.innerHTML=`<span>${esc(email)}</span><a href="#" id="salir">Salir</a>`;document.querySelector("header .hrow").appendChild(who);
  $("salir").onclick=async e=>{e.preventDefault();await supabase.auth.signOut();location.href="/login"};
  supabase.channel("cambios").on("postgres_changes",{event:"*",schema:"public"},onChange).subscribe();
  try{const[ps,ms,pv,cf]=await Promise.all([pageAll(()=>supabase.from("proyectos").select("*").order("id")),pageAll(()=>supabase.from("movimientos").select("*").order("id")),pageAll(()=>supabase.from("proveedores").select("*").order("id")),supabase.from("config").select("datos").eq("id",1).maybeSingle(),loadCot()]);
    if(cf.error)throw cf.error;
    S.proy=Object.fromEntries(ps.map(r=>[r.id,FROM_ROW.proyectos(r)]));S.movs=Object.fromEntries(ms.map(r=>[r.id,FROM_ROW.movimientos(r)]));S.provs=Object.fromEntries(pv.map(r=>[r.id,FROM_ROW.proveedores(r)]));
    if(cf.data&&cf.data.datos&&Object.keys(cf.data.datos).length)applyCfg(cf.data.datos);
    S.cfgLoaded=true;S.loaded.proyectos=true;S.wait=false;clearTimeout(to);banner("");render();
    loadAdmins();
    if(!Object.keys(S.cot).length)traerCot("2024-01-01");
  }catch(e){console.error(e);clearTimeout(to);S.wait=false;S.cfgLoaded=true;banner("Error al leer los datos ("+(e&&(e.message||e.code))+").");render()}}
boot();
}
