/* MZEKO shared UI - v1: command palette */
(function(){
'use strict';
var doc=document,W=window;
var MZ=window.MZ=window.MZ||{};
var vm=doc.querySelector('meta[name="site-version"]'); MZ.version=vm?vm.content:'dev';
var cs=doc.currentScript;
MZ.base=cs?((cs.getAttribute('src')||'assets/site.js').replace(/[^/]*$/,'')):'assets/';

MZ.norm=function(s){return String(s==null?'':s).toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g,'')
  .replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
  .replace(/\s+/g,' ').trim();};
MZ.esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];});};
MZ.store={
  get:function(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},
  set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
};

var DATA=null,loading=null;
function data(){
  if(DATA) return Promise.resolve(DATA);
  if(loading) return loading;
  loading=fetch(MZ.base+'tools.json',{cache:'force-cache'}).then(function(r){return r.json()}).then(function(d){
    d.tools=d.tools||[];d.pages=d.pages||[];d.cats=d.cats||[];
    d.tools.forEach(function(t){t._n=MZ.norm(t.n+' '+t.e+' '+t.c+' '+(t.d||''))});
    d.pages.forEach(function(p){p._n=MZ.norm(p.n+' '+p.k)});
    DATA=d;return d;
  }).catch(function(){DATA={tools:[],pages:[],cats:[]};return DATA});
  return loading;
}
MZ.data=data;

function score(q,t){
  if(!q) return 1;
  var n=t._n||MZ.norm(t.n),i=n.indexOf(q);
  if(i>=0) return 1000-i-n.length*0.01;
  var qi=0,last=-1,s=0,start=-1;
  for(var k=0;k<n.length&&qi<q.length;k++){
    if(n[k]===q[qi]){if(start<0)start=k;s+=(k===last+1?3:1);last=k;qi++;}
  }
  if(qi<q.length) return 0;
  return 100+s-start*0.5-n.length*0.01;
}
MZ.score=score;

/* ---------- command palette ---------- */
var pal=null,inp=null,list=null,items=[],sel=0,lastFocus=null;

function recents(){var r=MZ.store.get('mz_pal_rec',[]);return Array.isArray(r)?r:[]}
function find(s){var d=DATA;if(!d)return null;for(var i=0;i<d.tools.length;i++)if(d.tools[i].s===s)return d.tools[i];for(var j=0;j<d.pages.length;j++)if(d.pages[j].s===s)return d.pages[j];return null}

function build(){
  pal=doc.createElement('div');
  pal.className='mz-pal';pal.hidden=true;
  pal.innerHTML='<div class="mz-pal-bg" data-x="1"></div>'
   +'<div class="mz-pal-box" role="dialog" aria-modal="true" aria-label="بحث سريع في الموقع">'
   +'<input class="mz-pal-in" id="mz-pal-in" type="text" role="combobox" aria-expanded="true" aria-controls="mz-pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="ابحث عن أداة أو صفحة…">'
   +'<ul class="mz-pal-list" id="mz-pal-list" role="listbox" aria-label="النتائج"></ul>'
   +'<div class="mz-pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> تنقّل</span><span><kbd>Enter</kbd> فتح</span><span><kbd>Esc</kbd> إغلاق</span><span class="mz-pal-n" id="mz-pal-n"></span></div>'
   +'</div>';
  doc.body.appendChild(pal);
  inp=pal.querySelector('.mz-pal-in');list=pal.querySelector('.mz-pal-list');
  pal.addEventListener('mousedown',function(e){if(e.target.dataset&&e.target.dataset.x)close()});
  inp.addEventListener('input',render);
  inp.addEventListener('keydown',onKey);
}

function render(){
  var q=MZ.norm(inp.value),d=DATA||{tools:[],pages:[]},res=[];
  if(!q){
    res=recents().map(find).filter(Boolean).slice(0,6);
    if(!res.length) res=d.tools.slice(0,6);
  }else{
    var sc=[];
    d.tools.forEach(function(t){var s=score(q,t);if(s>0)sc.push([s,t])});
    sc.sort(function(a,b){return b[0]-a[0]});
    res=sc.slice(0,8).map(function(x){return x[1]});
    var ps=d.pages.map(function(p){return [score(q,p),p]}).filter(function(x){return x[0]>0})
      .sort(function(a,b){return b[0]-a[0]}).slice(0,3).map(function(x){return x[1]});
    res=res.concat(ps);
  }
  items=res;sel=0;
  var html='',last=null;
  res.forEach(function(t,i){
    var isTool=!!t.c||t.d!=null;
    if(isTool!==last){html+='<li class="mz-pal-h" role="presentation">'+(isTool?'أدوات':'صفحات')+'</li>';last=isTool;}
    html+='<li class="mz-pal-i'+(i===0?' on':'')+'" role="option" id="mz-pal-o'+i+'" aria-selected="'+(i===0)+'" data-i="'+i+'">'
      +'<a href="'+MZ.esc(t.s)+'"><b>'+MZ.esc(t.n)+'</b>'+(t.c?'<small>'+MZ.esc(t.c)+'</small>':'')+'</a></li>';
  });
  if(!res.length) html='<li class="mz-pal-e" role="presentation">مفيش نتائج. جرّب كلمة تانية.</li>';
  list.innerHTML=html;
  var n=pal.querySelector('#mz-pal-n');if(n)n.textContent=res.length?res.length+' نتيجة':'';
  inp.setAttribute('aria-activedescendant',res.length?'mz-pal-o0':'');
}

function mark(){
  var els=list.querySelectorAll('.mz-pal-i');
  for(var i=0;i<els.length;i++){var on=+els[i].dataset.i===sel;els[i].classList.toggle('on',on);els[i].setAttribute('aria-selected',on?'true':'false');}
  inp.setAttribute('aria-activedescendant','mz-pal-o'+sel);
  var a=list.querySelector('.mz-pal-i.on');if(a&&a.scrollIntoView)a.scrollIntoView({block:'nearest'});
}
function move(d){if(!items.length)return;sel=(sel+d+items.length)%items.length;mark();}
function go(i){
  var t=items[i];if(!t)return;
  var r=recents().filter(function(x){return x!==t.s});r.unshift(t.s);MZ.store.set('mz_pal_rec',r.slice(0,8));
  location.href=t.s;
}
function onKey(e){
  var k=e.key;
  if(k==='ArrowDown'){e.preventDefault();move(1)}
  else if(k==='ArrowUp'){e.preventDefault();move(-1)}
  else if(k==='Enter'){e.preventDefault();go(sel)}
  else if(k==='Escape'){e.preventDefault();close()}
  else if(k==='Tab'){close()}
}
function open(){
  if(!pal)build();
  lastFocus=doc.activeElement;
  pal.hidden=false;
  doc.documentElement.style.overflow='hidden';
  inp.value='';
  data().then(function(){render();inp.focus()});
  inp.focus();
}
function close(){
  if(!pal||pal.hidden)return;
  pal.hidden=true;
  doc.documentElement.style.overflow='';
  if(lastFocus&&lastFocus.focus)lastFocus.focus();
}
MZ.palette={open:open,close:close,isOpen:function(){return !!pal&&!pal.hidden}};

function headerBtn(){
  var nav=doc.querySelector('header nav');
  if(!nav||doc.querySelector('.mz-kbd'))return;
  var b=doc.createElement('button');
  b.type='button';b.className='mz-kbd';b.setAttribute('aria-label','بحث سريع في الموقع (Ctrl+K)');
  b.innerHTML='<span>بحث</span><kbd>Ctrl K</kbd>';
  b.addEventListener('click',function(e){e.preventDefault();open()});
  nav.insertBefore(b,nav.firstChild);
}

doc.addEventListener('keydown',function(e){
  var k=(e.key||'').toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='k'){e.preventDefault();(pal&&!pal.hidden)?close():open();return;}
  if(e.key==='Escape'&&pal&&!pal.hidden){e.preventDefault();close();}
});


/* ---------- v2: tool page intelligence ---------- */
function curPage(){var p=location.pathname.split('/').pop()||'index.html';return p}
function toolCtx(){
  var main=doc.querySelector('main');if(!main)return null;
  if(main.querySelector('.grid'))return null;
  var h1=main.querySelector('h1');if(!h1)return null;
  if(!main.querySelector('.tag'))return null;
  return {main:main,h1:h1};
}
function progress(){
  if(doc.getElementById('mz-prog'))return;
  var b=doc.createElement('div');b.id='mz-prog';b.setAttribute('aria-hidden','true');b.innerHTML='<i></i>';
  doc.body.appendChild(b);
  var bar=b.firstChild;
  function upd(){
    var h=doc.documentElement;
    var max=(h.scrollHeight-h.clientHeight);
    var v=max>0?Math.min(100,Math.max(0,(h.scrollTop||doc.body.scrollTop)/max*100)):0;
    bar.style.width=v+'%';
  }
  addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd);upd();
}
function toc(ctx){
  var hs=[].slice.call(ctx.main.querySelectorAll('h2'));
  if(hs.length<2)return;
  var nav=doc.createElement('nav');nav.className='mz-toc';nav.setAttribute('aria-label','محتويات الصفحة');
  var ol=doc.createElement('ol');
  hs.forEach(function(h,i){
    if(!h.id)h.id='mz-s'+(i+1);
    var li=doc.createElement('li'),a=doc.createElement('a');
    a.href='#'+h.id;a.textContent=h.textContent.trim();a.dataset.t=h.id;
    li.appendChild(a);ol.appendChild(li);
  });
  nav.innerHTML='<b>محتويات الصفحة</b>';
  nav.appendChild(ol);
  var anchor=ctx.main.querySelector('p');if(anchor&&anchor.nextSibling)ctx.main.insertBefore(nav,anchor.nextSibling);else ctx.main.insertBefore(nav,hs[0]);
  if('IntersectionObserver' in W){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(e.isIntersecting){
          var as=nav.querySelectorAll('a');
          for(var i=0;i<as.length;i++)as[i].classList.toggle('on',as[i].dataset.t===e.target.id);
        }
      });
    },{rootMargin:'-20% 0px -70% 0px'});
    hs.forEach(function(h){io.observe(h)});
  }
}
function related(ctx,d){
  var cur=curPage();
  var me=null;
  for(var i=0;i<d.tools.length;i++)if(d.tools[i].s===cur){me=d.tools[i];break;}
  if(!me||!me.c)return;
  var same=d.tools.filter(function(t){return t.c===me.c&&t.s!==cur});
  if(!same.length)return;
  var idx=d.tools.indexOf(me);
  var picks=[];for(var k=1;k<=same.length&&picks.length<4;k++){picks.push(same[(k-1)%same.length])}
  var box=doc.createElement('section');box.className='mz-rel';
  var h=doc.createElement('h2');h.textContent='أدوات ذات صلة في '+me.c;box.appendChild(h);
  var g=doc.createElement('div');g.className='mz-rel-grid';
  picks.forEach(function(t){
    var a=doc.createElement('a');a.href=t.s;
    a.innerHTML='<b>'+MZ.esc(t.n)+'</b><small>'+MZ.esc(t.p||'')+'</small>';
    g.appendChild(a);
  });
  box.appendChild(g);
  // prev / next inside category
  var ci=d.tools.filter(function(t){return t.c===me.c});
  var pos=ci.indexOf(me),prev=ci[(pos-1+ci.length)%ci.length],next=ci[(pos+1)%ci.length];
  if(ci.length>1){
    var pn=doc.createElement('nav');pn.className='mz-pn';pn.setAttribute('aria-label','التنقل داخل التصنيف');
    pn.innerHTML='<a href="'+MZ.esc(prev.s)+'"><small>السابق في '+MZ.esc(me.c)+'</small><b>'+MZ.esc(prev.n)+'</b></a>'
      +'<a class="nx" href="'+MZ.esc(next.s)+'"><small>التالي في '+MZ.esc(me.c)+'</small><b>'+MZ.esc(next.n)+'</b></a>';
    box.appendChild(pn);
  }
  var date=ctx.main.querySelector('p.date');
  if(date)ctx.main.insertBefore(box,date.nextSibling);else ctx.main.appendChild(box);
  // breadcrumb
  var crumb=doc.createElement('nav');crumb.className='mz-crumb';crumb.setAttribute('aria-label','مسار التنقل');
  crumb.innerHTML='<a href="index.html">الرئيسية</a><span>›</span><a href="index.html#q='+encodeURIComponent(me.c)+'">'+MZ.esc(me.c)+'</a><span>›</span><span>'+MZ.esc(me.n)+'</span>';
  var back=ctx.main.querySelector('a[href="index.html"]');
  if(back)back.replaceWith(crumb);else ctx.main.insertBefore(crumb,ctx.main.firstChild);
}
function initTool(){
  var ctx=toolCtx();if(!ctx)return;
  progress();toc(ctx);
  data().then(function(d){related(ctx,d)});
}
function init(){headerBtn();data();initTool();}
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init);else init();
})();
