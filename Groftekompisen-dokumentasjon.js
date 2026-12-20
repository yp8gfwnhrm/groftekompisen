// Grøftekompisen — Grøftedokumentasjon v1 (lokal testversjon).
// Legg etter Groftekompisen-integrasjon.js i index.html.
;(() => {
  'use strict';
  const MAX_PHOTOS=6, MAX_FILE_BYTES=20*1024*1024;
  const DB_NAME='gk-groftedokumentasjon-v1', STORE='reports';
  const fields=[
    ['project','Prosjekt / anlegg',''],
    ['location','Strekning / sted',''],
    ['date','Dato',''],
    ['type','Rørtype',''],
    ['diameter','Rørdimensjon','mm'],
    ['length','Registrert rørlengde','m'],
    ['start','Innvendig bunnkote, start','m'],
    ['end','Innvendig bunnkote, slutt','m'],
    ['notes','Notater','']
  ];
  function decimal(v,name,{positive=false,integer=false}={}){
    const text=String(v??'').trim();
    if(!text)return '';
    if(!/^[+-]?(?:\d+[.,]?\d*|[.,]\d+)$/.test(text))throw new Error(name+' må være et gyldig tall.');
    const n=Number(text.replace(',','.'));
    if(!Number.isFinite(n)||(positive&&n<=0)||(integer&&!Number.isInteger(n)))throw new Error(name+' har en ugyldig verdi.');
    return text.replace('.',',');
  }
  function clean(raw){
    const r={};
    for(const [k] of fields)r[k]=String(raw[k]??'').trim();
    if(!r.project)throw new Error('Skriv inn prosjektnavn.');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date))throw new Error('Velg dato.');
    const date=new Date(r.date+'T12:00:00Z');
    if(!Number.isFinite(date.valueOf())||date.toISOString().slice(0,10)!==r.date)throw new Error('Velg en gyldig dato.');
    r.diameter=decimal(r.diameter,'Rørdimensjon',{positive:true,integer:true});
    r.length=decimal(r.length,'Rørlengde',{positive:true});
    r.start=decimal(r.start,'Startkote');
    r.end=decimal(r.end,'Sluttkote');
    if(raw.gps){
      const g=raw.gps;
      if(!Number.isFinite(g.lat)||!Number.isFinite(g.lon)||!Number.isFinite(g.accuracy)||Math.abs(g.lat)>90||Math.abs(g.lon)>180||g.accuracy<0)throw new Error('GPS-posisjonen er ugyldig.');
      r.gps={lat:g.lat,lon:g.lon,accuracy:g.accuracy,at:g.at};
    }else r.gps=null;
    r.photos=Array.isArray(raw.photos)?raw.photos.slice(0,MAX_PHOTOS):[];
    return r;
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={clean,decimal};
  if(typeof document==='undefined')return;
  function database(){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB){reject(new Error('Lokal lagring støttes ikke.'));return;}
      let request;
      try{request=indexedDB.open(DB_NAME,1);}catch(e){reject(e);return;}
      request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});};
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(new Error('Lagring er blokkert i en annen fane.'));
    });
  }
  async function transact(mode,action){
    const db=await database();
    try{return await new Promise((resolve,reject)=>{
      let tx,request;
      try{tx=db.transaction(STORE,mode);request=action(tx.objectStore(STORE));}catch(e){reject(e);return;}
      tx.oncomplete=()=>resolve(request?.result);
      tx.onerror=()=>reject(tx.error||request?.error||new Error('Lagring mislyktes.'));
      tx.onabort=()=>reject(tx.error||new Error('Lagringen ble avbrutt.'));
    });}finally{db.close();}
  }
  const getAll=()=>transact('readonly',s=>s.getAll());
  const saveReport=r=>transact('readwrite',s=>s.put(r));
  const deleteReport=id=>transact('readwrite',s=>s.delete(id));
  const deleteAll=()=>transact('readwrite',s=>s.clear());
  function localDate(){
    const d=new Date();
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  const formatDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('.'):v;
  function id(){return typeof globalThis.crypto?.randomUUID==='function'?globalThis.crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);}
  function loadImage(blob){
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(blob),img=new Image();
      img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};
      img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Bildet kunne ikke åpnes. Prøv JPEG eller PNG.'));};
      img.src=url;
    });
  }
  async function preparePhoto(file){
    if(!file.type.startsWith('image/'))throw new Error('Velg en bildefil.');
    if(file.size>MAX_FILE_BYTES)throw new Error('Bildet er for stort (maks 20 MB per bilde).');
    const img=await loadImage(file);
    if(!img.naturalWidth||!img.naturalHeight)throw new Error('Bildet kunne ikke leses.');
    const ratio=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Bildebehandling støttes ikke.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(x=>x?resolve(x):reject(new Error('Bildet kunne ikke lagres.')),'image/jpeg',.85));
    return {id:id(),blob};
  }
  function gpsText(g){
    return g?g.lat.toFixed(5)+', '+g.lon.toFixed(5)+' (oppgitt nøyaktighet ca. '+Math.round(g.accuracy)+' m)':'Ikke registrert';
  }
  function printReport(r){
    // Åpnes direkte fra et knappetrykk, uten ekstern URL eller overføring.
    const w=window.open('','_blank');
    if(!w)throw new Error('Nettleseren blokkerte rapportvinduet. Tillat sprettoppvinduer og prøv igjen.');
    try{w.opener=null;}catch{}
    const d=w.document;
    d.open();
    d.write(`<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Grøftekompisen – dokumentasjon</title><style>
      *{box-sizing:border-box}body{font:15px/1.5 system-ui,-apple-system,sans-serif;margin:0;color:#17364b;background:#eaf0f3}main{background:white;max-width:800px;margin:20px auto;padding:28px}header{border-bottom:3px solid #ffbf43;padding-bottom:15px;margin-bottom:20px}header small{font-weight:750;color:#506878}h1{font-size:27px;line-height:1.25;margin:3px 0}h2{font-size:19px;margin:23px 0 10px}p{white-space:pre-wrap;overflow-wrap:anywhere}.row{display:grid;grid-template-columns:minmax(120px,1fr) 1.5fr;gap:12px;border-bottom:1px solid #dce5ea;padding:8px 0;break-inside:avoid;overflow-wrap:anywhere}.row span{font-weight:700}.photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.photos figure{margin:0;break-inside:avoid}.photos img{display:block;width:100%;height:auto;max-height:100mm;object-fit:contain;background:#eef3f6}.photos figcaption{color:#506878;font-size:13px;padding:5px 0}.notice{font-size:13px;background:#fff5dc;border:1px solid #ddc68c;padding:11px;border-radius:8px;margin-top:22px}.actions{max-width:800px;margin:18px auto;padding:0 14px}.actions button{background:#ffbf43;color:#17364b;border:0;border-radius:9px;padding:13px 18px;font:700 15px system-ui;cursor:pointer}.actions p{margin:7px 0;font-size:13px}button:disabled{opacity:.6}
      @page{size:A4;margin:14mm}@media print{body{background:white}main{padding:0;margin:0;max-width:none}.actions{display:none}.notice{border:1px solid #aaa}}@media(max-width:500px){main{margin:0;padding:18px}.photos{grid-template-columns:1fr}}
      </style></head><body><div class="actions"><button id="print" disabled>Skriv ut / lagre som PDF</button><p>Velg «Lagre som PDF» i utskriftsvinduet der det er tilgjengelig.</p><p id="print-status" aria-live="polite"></p></div><main><header><small>GRØFTEKOMPISEN</small><h1>Grøftedokumentasjon</h1><p id="report-project"></p></header><div id="details"></div><h2>Notater</h2><p id="report-notes"></p><h2>Bilder</h2><div id="report-photos" class="photos"></div><p class="notice">Testversjon – dokumentasjonen er en registrering, ikke en kvalitetsgodkjenning. Kontroller målinger, bilder og plassering mot godkjent dokumentasjon før bruk.</p></main></body></html>`);
    d.close();
    const $=s=>d.getElementById(s);
    $('report-project').textContent=r.project;
    const details=$('details');
    function row(k,v){
      const el=d.createElement('div');el.className='row';
      const name=d.createElement('span'),value=d.createElement('div');
      name.textContent=k;value.textContent=v||'Ikke registrert';el.append(name,value);details.append(el);
    }
    for(const [k,label,unit] of fields){
      if(k==='notes'||k==='project')continue;
      row(label,k==='date'?formatDate(r[k]):r[k]?(r[k]+(unit?' '+unit:'')):'');
    }
    row('GPS (frivillig)',gpsText(r.gps));
    $('report-notes').textContent=r.notes||'Ingen notater.';
    const gallery=$('report-photos'),pending=[];
    if(!r.photos.length)gallery.textContent='Ingen bilder registrert.';
    for(const [i,p] of r.photos.entries()){
      const fig=d.createElement('figure'),img=d.createElement('img'),cap=d.createElement('figcaption');
      img.alt='Dokumentasjonsbilde '+(i+1);cap.textContent='Bilde '+(i+1);
      const url=w.URL.createObjectURL(p.blob);
      pending.push(new Promise(resolve=>{
        img.onload=()=>resolve(true);img.onerror=()=>{cap.textContent+=' – kunne ikke lastes.';resolve(false);};
        img.src=url;
      }));
      fig.append(img,cap);gallery.append(fig);
    }
    $('print').onclick=()=>w.print();
    Promise.all(pending).then(results=>{
      if(w.closed)return;
      $('print-status').textContent=results.includes(false)?'Ett eller flere bilder kunne ikke vises. Kontroller rapporten.':'Rapporten er klar. Se gjennom den før du lagrer.';
      $('print').disabled=false;
    });
  }
  function init(){
    if(document.getElementById('gk-doc-button'))return;
    const nav=document.querySelector('main nav')||document.querySelector('nav');
    if(!nav)return;
    const style=document.createElement('style');
    style.textContent=`
      /* Alle nye stiler er avgrenset til dokumentasjonen. */
      #gk-doc-button{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:49px;margin:0 0 14px;padding:12px 16px;border:1px solid #91a9b9;border-radius:12px;background:#183c54;color:white;font-size:16px;font-weight:750;text-align:left;cursor:pointer}
      #gk-doc-dialog{box-sizing:border-box;width:min(680px,calc(100% - 24px));max-height:92vh;overflow:auto;margin:auto;padding:22px;border:0;border-radius:17px;background:#fff;color:#17364b;text-align:left;box-shadow:0 18px 60px #071b2c50}
      #gk-doc-dialog::backdrop{background:#0c2135cc}
      #gk-doc-dialog *{box-sizing:border-box}
      #gk-doc-dialog [hidden]{display:none!important}
      #gk-doc-dialog section,#gk-doc-dialog form{display:block;position:static;float:none;background:none;border:0;padding:0;margin:0;box-shadow:none;width:auto}
      #gk-doc-dialog h2,#gk-doc-dialog h3{color:#17364b;margin:0;font-size:23px;line-height:1.25}
      #gk-doc-dialog h3{font-size:17px;margin:15px 0 8px}
      #gk-doc-dialog p{font-size:13px;line-height:1.5;color:#425e70;margin:10px 0}
      #gk-doc-dialog .gkd-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
      #gk-doc-dialog .gkd-note{background:#fff6df;color:#674913;border:1px solid #e8d6a7;padding:11px;border-radius:10px}
      #gk-doc-dialog .gkd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}
      #gk-doc-dialog .gkd-wide{grid-column:1/-1}
      #gk-doc-dialog label{display:block;position:static;font-size:13px;font-weight:700;color:#24445a;line-height:1.4;margin:0}
      #gk-doc-dialog label span{display:inline;position:static;width:auto;font-size:inherit;color:inherit;transform:none}
      #gk-doc-dialog input,#gk-doc-dialog select,#gk-doc-dialog textarea{display:block;width:100%;min-height:46px;position:static;margin:6px 0 0;padding:10px;border:1px solid #bbcbd4;border-radius:9px;background:#f8fafb;color:#17364b;font:inherit;font-size:16px}
      #gk-doc-dialog textarea{resize:vertical;min-height:105px}
      #gk-doc-dialog button{min-height:44px;position:static;width:auto;margin:0;border:1px solid #d3dfe6;border-radius:10px;padding:10px 13px;background:#edf3f6;color:#17364b;font:700 14px system-ui;cursor:pointer;text-align:center}
      #gk-doc-dialog button:disabled{cursor:not-allowed;opacity:.55}
      #gk-doc-dialog .gkd-primary{width:100%;background:#ffbf43;border-color:#e5ab39;font-size:16px}
      #gk-doc-dialog .gkd-tabs,#gk-doc-dialog .gkd-actions{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
      #gk-doc-dialog .gkd-tabs button[aria-pressed="true"]{background:#173c55;color:#fff}
      #gk-doc-dialog .gkd-actions button{flex:1 1 145px}
      #gk-doc-dialog .gkd-card{border:1px solid #d5e0e6;border-radius:12px;background:#f7f9fa;padding:12px;margin:10px 0}
      #gk-doc-dialog .gkd-card .gkd-name{font-weight:800;overflow-wrap:anywhere;font-size:16px}
      #gk-doc-dialog .gkd-photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:10px}
      #gk-doc-dialog .gkd-photo{border:1px solid #d5e0e6;border-radius:9px;overflow:hidden;padding:6px}
      #gk-doc-dialog .gkd-photo img{display:block;width:100%;height:118px;object-fit:cover;border-radius:5px;background:#edf3f6}
      #gk-doc-dialog .gkd-photo button{width:100%;margin-top:5px;font-size:12px;min-height:36px;padding:5px}
      #gk-doc-dialog .gkd-sep{border-top:1px solid #d5e0e6;margin-top:18px;padding-top:13px}
      #gk-doc-dialog :focus-visible,#gk-doc-button:focus-visible{outline:3px solid #286a95;outline-offset:2px}
      @media(max-width:410px){#gk-doc-dialog{padding:15px}#gk-doc-dialog .gkd-grid{grid-template-columns:1fr}#gk-doc-dialog .gkd-head h2{font-size:21px}}
      /* Rett to stilkonflikter som er synlige i den eksisterende innloggingsdialogen. */
      #gk-account-dialog .gk-notice strong{display:inline!important;font:inherit!important;font-weight:750!important;color:inherit!important;margin:0!important;padding:0!important}
      #gk-account-dialog .gk-check{display:flex!important;position:static!important;align-items:flex-start!important;gap:9px!important;margin:14px 0 8px!important;min-height:0!important}
      #gk-account-dialog .gk-check span{position:static!important;display:block!important;transform:none!important;width:auto!important;max-width:none!important;white-space:normal!important;font-size:13px!important;color:#365568!important;margin:0!important;padding:0!important;line-height:1.5!important;text-align:left!important}
      #gk-account-dialog .gk-check input{appearance:auto!important;position:static!important;width:18px!important;height:18px!important;min-height:0!important;flex-shrink:0!important;margin:2px 0 0!important}
      #gk-account-dialog .gk-links{position:static!important;display:flex!important;justify-content:center!important;gap:8px!important}
    `;
    document.head.append(style);
    const button=document.createElement('button');button.type='button';button.id='gk-doc-button';button.setAttribute('aria-haspopup','dialog');
    button.innerHTML='<span>Grøftedokumentasjon</span><span aria-hidden="true">›</span>';
    (document.getElementById('gk-account-button')||document.getElementById('gk-kum-button')||nav).after(button);
    const dialog=document.createElement('dialog');dialog.id='gk-doc-dialog';dialog.setAttribute('aria-labelledby','gkd-title');
    dialog.innerHTML=`
      <div class="gkd-head"><h2 id="gkd-title">Grøftedokumentasjon</h2><button type="button" data-close>Lukk</button></div>
      <p class="gkd-note">Test lokalt med eksempeldata. Bilder, notater og frivillig GPS lagres på denne enheten når du trykker Lagre. De er ikke beskyttet av en konto. Ikke bruk fortrolige prosjektdata.</p>
      <div class="gkd-tabs"><button type="button" data-new aria-pressed="true">Ny dokumentasjon</button><button type="button" data-list-tab aria-pressed="false">Lagret dokumentasjon</button></div>
      <section data-edit>
        <form>
          <div class="gkd-grid">
            <label class="gkd-wide">Prosjekt / anlegg<input name="project" placeholder="F.eks. Eksempelprosjekt" maxlength="120" required></label>
            <label>Strekning / sted<input name="location" placeholder="F.eks. Kum 1–2" maxlength="120"></label>
            <label>Dato<input name="date" type="date" required></label>
            <label>Rørtype<select name="type"><option value="">Velg rørtype (valgfritt)</option><option>OV – overvann</option><option>SP – spillvann</option><option>AF – fellesavløp</option><option>Vann</option><option>Drenering</option><option>Annet</option></select></label>
            <label>Rørdimensjon (mm)<input name="diameter" inputmode="numeric" placeholder="400" maxlength="12"></label>
            <label>Registrert rørlengde (m)<input name="length" inputmode="decimal" placeholder="25,0" maxlength="20"></label>
            <label>Innvendig bunnkote, start (m)<input name="start" inputmode="decimal" placeholder="52,940" maxlength="20"></label>
            <label>Innvendig bunnkote, slutt (m)<input name="end" inputmode="decimal" placeholder="52,690" maxlength="20"></label>
            <label class="gkd-wide">Notater<textarea name="notes" maxlength="4000" placeholder="Beskriv arbeidet, målinger eller eventuelle avvik."></textarea></label>
          </div>
          <div class="gkd-sep">
            <h3>GPS-posisjon (valgfritt)</h3><p data-gps-info>Ikke registrert. GPS kan være unøyaktig og er ikke grunnlag for innmåling.</p>
            <div class="gkd-actions"><button type="button" data-gps>Hent min posisjon</button><button type="button" data-gps-remove hidden>Fjern posisjon</button></div>
          </div>
          <div class="gkd-sep">
            <h3>Bilder</h3>
            <label>Ta eller velg bilder<input type="file" data-photo-input accept="image/*" multiple></label>
            <p data-photo-count>Maks 6 bilder. Originalene på telefonen endres ikke.</p>
            <div role="list" class="gkd-photos" data-photos></div>
          </div>
          <p data-status aria-live="polite"></p>
          <button type="submit" class="gkd-primary" data-save>Lagre lokalt</button>
          <div class="gkd-actions"><button type="button" data-print>Vis rapport / PDF</button><button type="button" data-example>Eksempeldata</button></div>
        </form>
      </section>
      <section data-list-view hidden>
        <h3>Dokumentasjon på denne enheten</h3>
        <p>Data synkroniseres ikke. Nettleseren kan slette lokal lagring. Ta vare på nødvendige kopier separat.</p>
        <p data-list-status aria-live="polite"></p><div data-list></div>
        <button type="button" data-delete-all hidden>Slett all lokal dokumentasjon</button>
      </section>
    `;
    document.body.append(dialog);
    const q=s=>dialog.querySelector(s),form=q('form'),photoInput=q('[data-photo-input]'),photosView=q('[data-photos]');
    let currentId=null,photos=[],gps=null,dirty=false,busy=false,gpsBusy=false,revision=0,urls=[],listToken=0;
    const status=s=>{q('[data-status]').textContent=s;};
    const listStatus=s=>{q('[data-list-status]').textContent=s;};
    function controls(){
      for(const s of ['[data-save]','[data-print]','[data-example]','[data-new]','[data-list-tab]'])q(s).disabled=busy||gpsBusy;
      photoInput.disabled=busy;
      q('[data-gps]').disabled=busy||gpsBusy;
      q('[data-gps-remove]').disabled=busy||gpsBusy;
    }
    function updateGps(){
      q('[data-gps-info]').textContent=gps?gpsText(gps)+' – omtrentlig posisjon.':'Ikke registrert. GPS kan være unøyaktig og er ikke grunnlag for innmåling.';
      q('[data-gps-remove]').hidden=!gps;
    }
    function resetURLs(){for(const url of urls)URL.revokeObjectURL(url);urls=[];}
    function displayPhotos(){
      resetURLs();photosView.replaceChildren();
      for(const [i,p] of photos.entries()){
        const box=document.createElement('div');box.className='gkd-photo';box.setAttribute('role','listitem');
        const img=document.createElement('img'),url=URL.createObjectURL(p.blob);urls.push(url);img.src=url;img.alt='Bilde '+(i+1);
        const remove=document.createElement('button');remove.type='button';remove.textContent='Fjern bilde '+(i+1);
        remove.onclick=()=>{if(!busy){photos=photos.filter(x=>x.id!==p.id);dirty=true;displayPhotos();}};
        box.append(img,remove);photosView.append(box);
      }
      q('[data-photo-count]').textContent=photos.length+' av '+MAX_PHOTOS+' bilder. Originalene på telefonen endres ikke.';
    }
    function read(){
      return clean(Object.assign(Object.fromEntries(fields.map(([k])=>[k,form.elements.namedItem(k).value])),{gps,photos}));
    }
    function load(r={}){
      revision++;currentId=r.id||null;gps=r.gps||null;photos=Array.isArray(r.photos)?r.photos.slice(0,MAX_PHOTOS):[];
      for(const [k] of fields)form.elements.namedItem(k).value=r[k]??(k==='date'?localDate():'');
      photoInput.value='';dirty=false;status('');displayPhotos();updateGps();
      q('[data-save]').textContent=currentId?'Lagre endringer':'Lagre lokalt';
    }
    function canLeave(){return !busy&&!gpsBusy&&(!dirty||confirm('Du har ulagrede endringer. Vil du forkaste dem?'));}
    function editMode(){
      listToken++;q('[data-edit]').hidden=false;q('[data-list-view]').hidden=true;
      q('[data-new]').setAttribute('aria-pressed','true');q('[data-list-tab]').setAttribute('aria-pressed','false');
    }
    async function listMode(){
      const token=++listToken;
      q('[data-edit]').hidden=true;q('[data-list-view]').hidden=false;
      q('[data-new]').setAttribute('aria-pressed','false');q('[data-list-tab]').setAttribute('aria-pressed','true');
      const list=q('[data-list]');list.replaceChildren();q('[data-delete-all]').hidden=true;listStatus('Laster lokal dokumentasjon …');
      try{
        const records=await getAll();if(token!==listToken)return;
        records.sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
        listStatus(records.length?records.length+' lagret':'Ingen lagret dokumentasjon ennå.');
        q('[data-delete-all]').hidden=!records.length;
        for(const r of records){
          const card=document.createElement('div');card.className='gkd-card';
          const title=document.createElement('div');title.className='gkd-name';title.textContent=r.project||'Uten navn';
          const meta=document.createElement('p');meta.textContent=formatDate(r.date)+' · '+(r.location||'Sted ikke angitt')+' · '+(r.photos?.length||0)+' bilder';
          const actions=document.createElement('div');actions.className='gkd-actions';
          const open=document.createElement('button');open.type='button';open.textContent='Åpne';open.onclick=()=>{load(r);editMode();};
          const print=document.createElement('button');print.type='button';print.textContent='Rapport / PDF';print.onclick=()=>{try{printReport(r);}catch(e){listStatus(e.message);}};
          const del=document.createElement('button');del.type='button';del.textContent='Slett';
          del.onclick=async()=>{if(!confirm('Slette denne dokumentasjonen fra enheten?'))return;del.disabled=true;try{await deleteReport(r.id);if(currentId===r.id)load();await listMode();}catch{listStatus('Kunne ikke slette dokumentasjonen.');del.disabled=false;}};
          actions.append(open,print,del);card.append(title,meta,actions);list.append(card);
        }
      }catch{if(token===listToken)listStatus('Lokal lagring er ikke tilgjengelig i denne nettleseren. Du kan fortsatt lage en rapport uten å lagre.');}
    }
    q('[data-new]').onclick=()=>{if(canLeave()){load();editMode();}};
    q('[data-list-tab]').onclick=()=>{if(canLeave()){load();listMode();}};
    q('[data-delete-all]').onclick=async()=>{
      if(!confirm('Slette ALLE lagrede grøfterapporter på denne enheten? Dette kan ikke angres.'))return;
      q('[data-delete-all]').disabled=true;
      try{await deleteAll();load();await listMode();}
      catch{listStatus('Kunne ikke slette dokumentasjonen.');}
      finally{q('[data-delete-all]').disabled=false;}
    };
    form.addEventListener('input',e=>{if(e.target!==photoInput){dirty=true;status('');}});
    photoInput.onchange=async()=>{
      const available=MAX_PHOTOS-photos.length;
      const selected=Array.from(photoInput.files||[]);
      if(!selected.length)return;
      if(!available){status('Du har nådd maks antall bilder.');photoInput.value='';return;}
      busy=true;controls();status('Behandler bilder lokalt …');
      const errors=[];
      for(const f of selected.slice(0,available)){
        try{photos.push(await preparePhoto(f));dirty=true;}catch(e){errors.push(e.message);}
      }
      if(selected.length>available)errors.push('Maks '+MAX_PHOTOS+' bilder per rapport.');
      photoInput.value='';busy=false;controls();displayPhotos();status(errors.join(' ')||'Bildene er lagt til.');
    };
    q('[data-gps]').onclick=()=>{
      if(!navigator.geolocation){status('GPS støttes ikke av denne nettleseren.');return;}
      if(!confirm('Registrere din nåværende omtrentlige posisjon i dokumentasjonen?'))return;
      const token=revision;gpsBusy=true;controls();status('Henter posisjon …');
      const finish=message=>{gpsBusy=false;controls();status(message);};
      try{navigator.geolocation.getCurrentPosition(p=>{
        if(token!==revision){gpsBusy=false;controls();return;}
        gps={lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,at:new Date(p.timestamp).toISOString()};
        dirty=true;updateGps();finish('Posisjon registrert. Kontroller at den er riktig.');
      },()=>finish('Posisjonen kunne ikke hentes. Sjekk tillatelser og prøv igjen, eller fortsett uten GPS.'),{enableHighAccuracy:false,timeout:12000,maximumAge:0});}
      catch{finish('Posisjon er ikke tilgjengelig. Fortsett uten GPS.');}
    };
    q('[data-gps-remove]').onclick=()=>{gps=null;dirty=true;updateGps();status('Posisjonen er fjernet.');};
    q('[data-example]').onclick=()=>{
      if(!canLeave())return;
      load({project:'Eksempelprosjekt',location:'Kum 1–2',date:localDate(),type:'OV – overvann',diameter:'400',length:'25,0',start:'52,940',end:'52,690',notes:'Fiktive testdata. Kontroll av grøftedokumentasjonen.'});
      dirty=true;status('Fiktive eksempeldata er lagt inn.');
    };
    form.onsubmit=async e=>{
      e.preventDefault();if(busy||gpsBusy||!form.reportValidity())return;
      let report;
      try{report={...read(),id:currentId||id(),updated:new Date().toISOString()};}catch(e){status(e.message);return;}
      busy=true;controls();status('Lagrer …');
      try{await saveReport(report);currentId=report.id;dirty=false;q('[data-save]').textContent='Lagre endringer';status('✓ Dokumentasjonen er lagret på denne enheten.');}
      catch{status('Kunne ikke lagre lokalt. Kontroller at nettleseren tillater lagring, eller bruk rapport/PDF.');}
      finally{busy=false;controls();}
    };
    q('[data-print]').onclick=()=>{if(busy||gpsBusy||!form.reportValidity())return;try{printReport(read());status('Rapport åpnet i ny fane eller nytt vindu.');}catch(e){status(e.message);}};
    q('[data-close]').onclick=()=>{if(canLeave()){load();dialog.close();}};
    dialog.addEventListener('cancel',e=>{if(!canLeave())e.preventDefault();else load();});
    dialog.addEventListener('close',()=>{resetURLs();button.focus();});
    button.onclick=()=>{if(dialog.open)return;load();editMode();dialog.showModal();};
    load();
    // Gjør den eksisterende personverninformasjonen konkret for den nye modulen.
    const privacy=document.getElementById('gk-privacy-dialog');
    if(privacy&&!privacy.querySelector('[data-doc-privacy]')){
      const section=document.createElement('section');section.dataset.docPrivacy='';
      const h=document.createElement('h3');h.textContent='Grøftedokumentasjon – lokal test';
      const p=document.createElement('p');p.textContent='Grøftedokumentasjonen kan lagre prosjektnavn, målinger, notater, valgte bilder og frivillig GPS i nettleserens lokale database (IndexedDB). Tillegget sender ikke disse opplysningene til en server. Data kan slettes enkeltvis eller samlet fra Lagret dokumentasjon. Eksportert PDF må håndteres og eventuelt slettes separat. Data på denne enheten er ikke beskyttet av innlogging. Bruk bare fiktive testdata inntil personvern, tilgangskontroll og behandling av reell dokumentasjon er avklart.';
      section.append(h,p);privacy.append(section);
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
