/* Grøftekompisen - Tegningsleser, første prøveversjon.
   Alle bilder og OCR-resultater behandles i nettleseren. */
;(function () {
  'use strict';

  function parseMetres(text) {
    const value = String(text).trim().replace(/−/g, '-');
    if (!/^[+-]?\d{1,7}(?:[,.]\d{1,3})?$/.test(value)) return null;
    const mm = Math.round(Number(value.replace(',', '.')) * 1000);
    return Number.isSafeInteger(mm) ? mm : null;
  }

  function formatMetres(mm) {
    return (mm / 1000).toFixed(3).replace('.', ',');
  }

  function stangmaal(laserText, koteText) {
    const laser = parseMetres(laserText);
    const kote = parseMetres(koteText);
    if (laser === null || kote === null) return {error: 'Kontroller laserhøyde og kote.'};
    const mm = laser - kote;
    if (mm < 0) return {error: 'Koten ligger over laserplanet.'};
    return {mm, value: formatMetres(mm)};
  }

  function extractCandidates(text) {
    const result = [];
    for (const line of String(text).split(/\r?\n/)) {
      // Hvert tall beholdes med sin originale OCR-linje.
      // Desimaltall er forslag. OCR kan også lese lengder eller andre mål.
      const pattern = /(^|[^\d.,+−-])([+−-]?\d{1,7}[.,]\d{2,3})(?![\d.,])/g;
      for (const match of line.matchAll(pattern)) {
        const mm = parseMetres(match[2]);
        if (mm !== null) result.push({source: line.trim(), cote: formatMetres(mm)});
      }
    }
    return result;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {parseMetres, formatMetres, stangmaal, extractCandidates};
    return;
  }

  const scriptURL = document.currentScript && document.currentScript.src;
  const base = new URL('.', scriptURL || location.href);
  if (document.getElementById('gk-tegningsleser')) return;
  const anchor = document.getElementById('guideButton') || document.querySelector('nav');
  if (!anchor) return;

  // Eget shadow DOM: søkefelt og dialog påvirker ikke kalkulatorene.
  const host = document.createElement('div');
  host.id = 'gk-tegningsleser';
  anchor.after(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host{display:block;margin:0 0 18px;color:#132c40;font:16px system-ui}
      *{box-sizing:border-box}
      button,input{font:inherit;color:inherit}
      button,a,input{touch-action:manipulation}
      button{cursor:pointer;border:0;border-radius:10px;background:#edf2f5;padding:12px 15px;min-height:46px;font-weight:650}
      button:disabled{opacity:.5;cursor:default}
      button:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid #3676a0;outline-offset:3px}
      .open{width:100%;background:#102e45;color:white;display:flex;align-items:center;justify-content:space-between;padding:16px 18px;text-align:left;gap:12px}
      .intro{display:flex;align-items:center;gap:12px}
      .open svg{width:22px;height:22px;flex-shrink:0}
      dialog{width:min(760px,calc(100% - 20px));max-height:calc(100% - 20px);margin:auto;padding:0;border:1px solid #dce3e8;border-radius:18px;background:#f3f5f6;color:#132c40;overflow:auto;font:16px system-ui}
      dialog::backdrop{background:#102b40b5}
      header{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;background:#102b40;color:white;padding:14px 18px;gap:12px}
      header button{background:#244359;color:white;flex-shrink:0}
      h2,h3,p{margin:0}
      h2{font-size:22px}h3{font-size:16px;margin-bottom:12px}
      p{line-height:1.45;font-size:14px}
      .badge{display:inline-block;color:#ffca63;font-size:12px;font-weight:700;margin-top:4px}
      .body{padding:16px;display:grid;gap:14px}
      .panel{background:white;border:1px solid #dfe5e8;border-radius:13px;padding:15px;display:grid;gap:10px}
      .muted{color:#526675}
      .primary{background:#ffbf43;color:#132c40}
      .actions{display:flex;flex-wrap:wrap;gap:8px}
      .actions button{flex:1 1 135px}
      .preview{background:#f6f7f8;border:1px solid #dae1e5;padding:8px;border-radius:10px;text-align:center}
      .preview img{max-width:100%;max-height:250px;object-fit:contain;display:block;margin:0 auto 8px}
      .preview a{color:#1b4c6b;font-weight:650;display:inline-block;padding:8px}
      progress{width:100%;accent-color:#d99e31}
      label{display:block;font-weight:650;font-size:14px}
      input[type=text]{width:100%;min-height:48px;border:1px solid #b8c9d3;border-radius:10px;background:#f9fbfc;padding:10px 12px;font-size:18px;font-weight:650}
      input[type=checkbox]{width:22px;height:22px;margin:0;flex:none;accent-color:#102e45}
      .laser{background:#102e45;color:white;padding:14px;border-radius:12px;display:grid;gap:8px}
      .laser input{font-size:23px;color:#132c40}
      .laser p{color:#cee0eb}
      .warning{background:#fff4dd;border-left:4px solid #bc801a;color:#674715;padding:10px 12px;border-radius:8px}
      .row{display:grid;gap:9px;border:1px solid #dfe5e8;border-radius:10px;padding:12px;background:#fcfdfe}
      .rowtop,.confirm{display:flex;gap:10px;align-items:center;justify-content:space-between}
      .confirm{justify-content:flex-start;font-weight:500;line-height:1.35}
      .fields{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.75fr);gap:8px}
      .fields label{display:grid;gap:5px}
      .source{font-size:12px;overflow-wrap:anywhere}
      .result{border-radius:8px;padding:10px 12px;background:#eaf0f4;color:#132c40;font-size:14px;display:flex;justify-content:space-between;align-items:center;gap:8px}
      .result strong{font-size:23px;color:#183c54}
      .result.ready{background:#102e45;color:white}
      .result.ready strong{color:#ffca63}
      .remove{min-height:35px;padding:6px 10px;font-size:13px}
      details{font-size:14px}
      summary{cursor:pointer;font-weight:650;padding:7px 0}
      pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:170px;overflow:auto;background:#f0f3f5;border-radius:8px;padding:10px;font-size:13px;margin:8px 0 0}
      [hidden]{display:none!important}
      @media(max-width:440px){header{padding:12px}.body{padding:10px}h2{font-size:19px}.panel{padding:12px}.fields{grid-template-columns:1fr}.open{padding:14px}}
    </style>
    <button class="open" id="open">
      <span class="intro"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 8V4H8m8 0h4v4m0 8v4h-4m-8 0H4v-4M7 12h10"/></svg>
      <span>Les høyder fra tegning</span></span><span aria-hidden="true">›</span>
    </button>
    <dialog id="dialog" aria-labelledby="title">
      <header><div><h2 id="title">Tegningsleser</h2><span class="badge">PRØVEVERSJON</span></div><button id="close" type="button">Lukk</button></header>
      <div class="body">
        <p class="warning">Kontroller alle avleste tall og kote-/referansetype mot originaltegningen. Bruk kun godkjent og gjeldende tegningsrevisjon.</p>
        <section class="panel">
          <h3>1. Legg inn et bilde</h3>
          <p class="muted">Ta et tydelig bilde av området med kotehøydene, eller prøv testtegningen.</p>
          <input id="file" type="file" accept="image/*" hidden>
          <div class="actions">
            <button id="choose" class="primary" type="button">Velg bilde / kamera</button>
            <button id="demo" type="button">Prøv testtegning</button>
          </div>
          <div class="preview" id="preview" hidden><img id="image" alt="Forhåndsvisning av valgt bilde"><a id="full" target="_blank" rel="noopener">Se originalbildet</a></div>
          <button id="read" class="primary" type="button" disabled>Les høyder fra bildet</button>
          <p id="status" class="muted" role="status">Bildet behandles lokalt i nettleseren.</p>
          <progress id="progress" max="1" value="0" hidden aria-label="Fremdrift for tekstgjenkjenning"></progress>
          <details id="rawDetails" hidden><summary>Vis avlest tekst fra bildet</summary><pre id="raw"></pre></details>
        </section>
        <section class="panel">
          <h3>2. Angi laserhøyde</h3>
          <div class="laser"><label for="laser">Laserplanets kote (m)</label><input id="laser" type="text" inputmode="decimal" placeholder="F.eks. 54,660"><p>Bruk laserhøyden fra en kontrollert oppstilling med vannrett laser. Oppdater verdien hvis laseren flyttes.</p></div>
        </section>
        <section class="panel">
          <h3>3. Kontroller og bekreft høydene</h3>
          <p class="muted" id="count" aria-live="polite">Ingen høyder lagt inn.</p>
          <div id="rows" style="display:grid;gap:9px"></div>
          <button type="button" id="add">+ Legg til høyde manuelt</button>
          <p class="muted">Gi hvert punkt et kjennetegn fra tegningen. Beregningen vises først når du har bekreftet at det er riktig kote i meter.</p>
        </section>
      </div>
    </dialog>`;

  const $ = id => root.getElementById(id);
  const dialog = $('dialog');
  const laser = $('laser');
  let imageBlob = null;
  let previewURL = '';
  let rows = [];
  let running = false;
  let nextId = 1;
  let enginePromise;
  const localHTTP = ['http:', 'https:'].includes(base.protocol);

  $('open').onclick = () => dialog.showModal();
  $('close').onclick = () => dialog.close();
  $('choose').onclick = () => $('file').click();
  $('add').onclick = () => addRow({source:'Lagt inn manuelt',cote:''});
  laser.oninput = updateAll;
  $('file').onchange = () => { const chosen = $('file').files[0]; if (chosen) loadImage(chosen); $('file').value=''; };
  $('demo').onclick = async () => {
    if (!localHTTP) {
      $('status').textContent = 'Åpne prosjektet via en lokal webserver for å laste testtegningen. Se README.';
      return;
    }
    $('demo').disabled = true;
    try {
      const res = await fetch(new URL('testtegning.png', base));
      if (!res.ok) throw new Error('Testbildet ble ikke funnet.');
      loadImage(await res.blob());
    } catch(err) { $('status').textContent = 'Kunne ikke åpne testtegningen. Kontroller at mappen er komplett.'; }
    finally { $('demo').disabled = running; }
  };
  $('read').onclick = recognize;
  if (!localHTTP) $('status').textContent = 'Bilder kan vises fra fil, men automatisk OCR trenger HTTP/HTTPS. Se README for lokal testing.';

  function loadImage(blob) {
    if (running) return;
    if (blob.size > 25 * 1024 * 1024) {
      $('status').textContent='Bildet er for stort. Velg et bilde under 25 MB.';
      return;
    }
    if (previewURL) URL.revokeObjectURL(previewURL);
    imageBlob = blob;
    previewURL = URL.createObjectURL(blob);
    $('image').src = previewURL;
    $('full').href = previewURL;
    $('preview').hidden = false;
    $('read').disabled = false;
    $('rawDetails').hidden = true;
    $('raw').textContent = '';
    clearRows();
    $('status').textContent = 'Bildet er klart. Trykk Les høyder fra bildet.';
  }

  function loadEngine() {
    if (!enginePromise) {
      enginePromise = new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = new URL('ocr/tesseract.min.js',base).href;
        script.onload = () => globalThis.Tesseract ? resolve(globalThis.Tesseract) : reject(new Error('OCR-motoren ble ikke lastet.'));
        script.onerror = () => reject(new Error('OCR-motoren ble ikke funnet.'));
        document.head.append(script);
      }).catch(err => {enginePromise = null; throw err;});
    }
    return enginePromise;
  }

  // Unngå at en manglende lokal OCR-fil låser menyen.
  function withTimeout(promise, milliseconds, onLateResolve = () => {}) {
    let expired = false;
    let timer;
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => {
        expired = true;
        reject(new Error('Tidsavbrudd'));
      }, milliseconds);
    });
    const work = Promise.resolve(promise).then(value => {
      if (expired) onLateResolve(value);
      return value;
    });
    return Promise.race([work, limit]).finally(() => clearTimeout(timer));
  }

  async function recognize() {
    if (!imageBlob || running) return;
    if (!localHTTP) {
      $('status').textContent = 'Start appen via en lokal webserver eller HTTPS for å lese bildet automatisk. Du kan legge inn høyder manuelt nå.';
      return;
    }
    running = true;
    for (const id of ['choose','demo','read','add']) $(id).disabled = true;
    $('status').textContent='Starter tekstgjenkjenning …';
    $('progress').value=0;
    $('progress').hidden=false;
    let worker;
    try {
      await $('image').decode();
      const source = $('image');
      if (!source.naturalWidth || !source.naturalHeight) throw new Error('Ugyldig bilde');
      // Behold detaljene i utsnittet, og begrens minnebruk på mobil.
      const ratio = Math.min(1, 3000 / Math.max(source.naturalWidth, source.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(source.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(source.naturalHeight * ratio));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source,0,0,canvas.width,canvas.height);

      const engine = await withTimeout(loadEngine(), 30000);
      let rejectWorker;
      const initializationError = new Promise((_, reject) => { rejectWorker = reject; });
      const initializing = engine.createWorker('eng',1,{
        workerPath:new URL('ocr/worker.min.js',base).href,
        corePath:new URL('ocr/tesseract-core-lstm.js',base).href,
        langPath:new URL('ocr',base).href,
        gzip:true,
        workerBlobURL:false,
        cacheMethod:'none',
        errorHandler: error => rejectWorker(new Error(String(error))),
        logger: info => {
          if(info.status === 'recognizing text') {
            $('status').textContent='Leser bildet … '+Math.round(info.progress*100)+' %';
            $('progress').value=info.progress;
          } else {
            $('status').textContent='Laster lokal OCR-motor og språkmodell …';
          }
        }
      });
      worker = await withTimeout(Promise.race([initializing, initializationError]), 120000, late => {
        late.terminate().catch(()=>{});
      });
      await withTimeout(worker.setParameters({tessedit_pageseg_mode: '11'}), 30000);
      const {data} = await withTimeout(worker.recognize(canvas), 180000);
      const extracted = extractCandidates(data.text);
      $('raw').textContent=data.text || 'Ingen tekst ble gjenkjent.';
      $('rawDetails').hidden=false;
      // Ingen resultater aktiveres automatisk. Alle forslag starter ubekreftet.
      clearRows();
      for (const record of extracted.slice(0,150)) addRow(record);
      $('status').textContent = extracted.length
        ? 'Fant '+extracted.length+' mulige tall'+(extracted.length>150?' (viser 150 – ta et mindre utsnitt)':'')+'. Sammenlign hvert tall med originalbildet.'
        : 'Fant ingen desimaltall med to eller tre desimaler. Prøv et nærmere utsnitt eller legg inn høyder manuelt.';
      $('progress').value=1;
    } catch(err) {
      console.error('[Grøftekompisen] OCR-feil',err);
      $('status').textContent='Kunne ikke lese bildet. Prøv et tydelig JPG- eller PNG-bilde, og kontroller at OCR-mappen ligger på webserveren.';
    } finally {
      if(worker) await worker.terminate().catch(()=>{});
      running=false;
      for (const id of ['choose','demo','add']) $(id).disabled=false;
      $('read').disabled=!imageBlob;
      $('progress').hidden=true;
    }
  }

  function clearRows() {
    rows=[];
    $('rows').replaceChildren();
    nextId=1;
    updateCount();
  }

  function addRow(record) {
    const row={id:nextId++, confirmed:false};
    const el=document.createElement('div');
    el.className='row';
    el.innerHTML=`
      <div class="rowtop"><b>Mulig kote</b><button type="button" class="remove">Fjern</button></div>
      <p class="muted source"></p>
      <div class="fields">
        <label>Punkt / type<input class="point" type="text" placeholder="F.eks. OV2 bunnrør"></label>
        <label>Kote (m)<input class="cote" type="text" inputmode="decimal" placeholder="52,690"></label>
      </div>
      <label class="confirm"><input class="check" type="checkbox"><span>Jeg har kontrollert punkt, verdi og enhet mot tegningen.</span></label>
      <div class="result" aria-live="polite"><span></span><strong></strong></div>
    `;
    row.el=el;
    row.point=el.querySelector('.point');
    row.cote=el.querySelector('.cote');
    row.check=el.querySelector('.check');
    row.result=el.querySelector('.result');
    el.querySelector('.source').textContent=record.source || 'Lagt inn manuelt';
    row.cote.value=record.cote || '';
    const invalidate=()=>{row.check.checked=false;row.confirmed=false;updateRow(row);updateCount();};
    row.point.oninput=invalidate;
    row.cote.oninput=invalidate;
    row.check.onchange=()=>{
      if (row.check.checked && (!row.point.value.trim() || parseMetres(row.cote.value)===null)) {
        row.check.checked=false;
        row.confirmed=false;
        updateRow(row);
        row.result.querySelector('span').textContent='Skriv inn punktnavn og gyldig kote først.';
        updateCount();
        return;
      }
      row.confirmed=row.check.checked;
      updateRow(row);updateCount();
    };
    el.querySelector('.remove').onclick=()=>{rows=rows.filter(r=>r!==row);el.remove();updateCount();};
    rows.push(row);
    $('rows').append(el);
    updateRow(row);
    updateCount();
  }

  function updateRow(row) {
    const status=row.result.querySelector('span');
    const val=row.result.querySelector('strong');
    val.textContent='';
    row.result.classList.remove('ready');
    if (!row.confirmed) {status.textContent='Ikke bekreftet';return;}
    const result=stangmaal(laser.value,row.cote.value);
    if (result.error) {status.textContent=result.error;return;}
    status.textContent='Stangmål';
    val.textContent=result.value+' m';
    row.result.classList.add('ready');
  }

  function updateCount() {
    const confirmed=rows.filter(row=>row.confirmed).length;
    $('count').textContent=rows.length ? confirmed+' av '+rows.length+' høyder bekreftet' : 'Ingen høyder lagt inn.';
  }
  function updateAll() {rows.forEach(updateRow);updateCount();}
})();
