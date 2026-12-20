// Grøftekompisen — hovedmeny v3.2.
// Legg denne filen sist i index.html, etter alle eksisterende tilleggsfiler.
// Endrer kun navigasjon og design; ingen beregninger, lagring eller prosjektdata endres.
;(() => {
  'use strict';
  const normalized=text=>String(text??'').toLocaleLowerCase('nb-NO').replace(/\s+/g,' ').trim();
  const drawingLabel=text=>normalized(text).includes('les høyder fra tegning')||normalized(text)==='tegningsleser';
  if(typeof module!=='undefined'&&module.exports)module.exports={normalized,drawingLabel};
  if(typeof document==='undefined')return;
  function init(){
    if(document.getElementById('gk-menu-home'))return;
    const main=document.querySelector('main');
    if(!main)return;
    const nav=main.querySelector('nav');
    const result=main.querySelector('#result');
    const calc=Array.from(main.children).find(el=>el.tagName==='SECTION'&&el.contains(result))||result?.closest('section');
    const hint=main.querySelector('#hint');
    // Fail safely if the app's original layout differs from the expected one.
    if(!nav||!calc||!result)return;
    const calculationNodes=[nav,calc,hint].filter(Boolean);
    const hideClass='gkm-menu-hidden';
    const home=document.createElement('div');
    home.id='gk-menu-home';home.setAttribute('aria-labelledby','gkm-heading');
    const back=document.createElement('div');
    back.id='gk-menu-back';back.classList.add(hideClass);
    const style=document.createElement('style');
    style.id='gk-menu-styles';
    style.textContent=`
      main .gkm-menu-hidden{display:none!important}
      #gk-menu-home,#gk-menu-back{box-sizing:border-box;width:100%;color:#142f43}
      #gk-menu-home * ,#gk-menu-back *{box-sizing:border-box}
      #gk-menu-home .gkm-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 20px;padding-top:16px}
      #gk-menu-home h2{font-size:clamp(24px,3.5vw,32px);line-height:1.2;font-weight:800;letter-spacing:-.6px;color:#142f43;margin:0}
      #gk-menu-home .gkm-setting{display:flex;align-items:center;gap:7px;min-height:44px;position:static;width:auto;margin:0;border:1px solid #d4dee5;border-radius:11px;padding:10px 13px;background:white;color:#142f43;font:700 14px system-ui,-apple-system,sans-serif;cursor:pointer;white-space:nowrap}
      #gk-menu-home .gkm-setting-icon{position:static;color:#425f71;display:inline;font-size:20px;font-weight:600;line-height:1}
      #gk-menu-home .gkm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:0 0 18px}
      #gk-menu-home .gkm-tile{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:8px;min-height:158px;width:100%;margin:0;padding:20px 44px 20px 20px;border:1px solid #d4dfe6;border-radius:17px;background:white;color:#142f43;box-shadow:0 3px 10px #17364b09;text-align:left;font:inherit;cursor:pointer}
      #gk-menu-home .gkm-tile:hover{border-color:#a2b8c6;box-shadow:0 5px 16px #17364b13}
      #gk-menu-home .gkm-tile:active{transform:translateY(1px)}
      #gk-menu-home .gkm-primary{background:#173c55;border-color:#173c55;color:white;box-shadow:0 6px 16px #17364b16}
      #gk-menu-home .gkm-primary:hover{background:#214861;border-color:#214861}
      #gk-menu-home .gkm-icon{width:44px;height:44px;display:grid;place-items:center;position:static;background:#fff0ce;border-radius:11px;color:#183b52;font:800 25px/1 system-ui,-apple-system,sans-serif;transform:none;margin:0 0 5px}
      #gk-menu-home .gkm-primary .gkm-icon{background:#ffbf43;color:#142f43}
      #gk-menu-home .gkm-name{display:block;position:static;color:inherit;font:800 clamp(16px,2.4vw,20px)/1.25 system-ui,-apple-system,sans-serif;letter-spacing:-.25px;overflow-wrap:anywhere;width:100%;margin:0;transform:none}
      #gk-menu-home .gkm-sub{display:block;position:static;color:#536c7c;font:400 14px/1.45 system-ui,-apple-system,sans-serif;white-space:normal;overflow-wrap:anywhere;margin:0;width:100%;transform:none;text-align:left}
      #gk-menu-home .gkm-primary .gkm-sub{color:#d5e3eb}
      #gk-menu-home .gkm-arrow{position:absolute;top:20px;right:17px;color:#607b8c;font:500 23px/1 system-ui,-apple-system,sans-serif;transform:none}
      #gk-menu-home .gkm-primary .gkm-arrow{color:#ffbf43}
      #gk-menu-home .gkm-secondary{display:flex;align-items:center;justify-content:space-between;gap:12px;position:static;width:100%;min-height:58px;margin:0;padding:12px 15px;border:1px solid #d4dfe6;border-radius:13px;background:#fff;color:#142f43;text-align:left;box-shadow:0 3px 10px #17364b06;font:700 15px/1.35 system-ui,-apple-system,sans-serif;cursor:pointer}
      #gk-menu-home .gkm-secondary .gkm-icon{width:34px;height:34px;margin:0;font-size:20px;flex-shrink:0}
      #gk-menu-home .gkm-secondary .gkm-name{flex:1;font-size:15px;line-height:1.4}
      #gk-menu-home .gkm-secondary .gkm-arrow{position:static;margin-left:auto}
      #gk-menu-home [hidden],#gk-menu-back [hidden]{display:none!important}
      #gk-menu-home .gkm-status{font-size:14px;color:#614513;background:#fff2d3;padding:10px;border-radius:8px;margin-top:12px}
      #gk-menu-back{display:flex;align-items:center;gap:12px;margin:0 0 15px}
      #gk-menu-back button{display:flex;gap:8px;align-items:center;position:static;min-height:44px;width:auto;background:white;color:#173c55;border:1px solid #cbd9e2;border-radius:10px;cursor:pointer;padding:10px 14px;margin:0;font:700 14px system-ui,-apple-system,sans-serif}
      #gk-menu-home button:focus-visible,#gk-menu-back button:focus-visible{outline:3px solid #2d75a3;outline-offset:3px}
      @media(max-width:600px){#gk-menu-home .gkm-heading{margin-bottom:15px}#gk-menu-home .gkm-grid{gap:10px}#gk-menu-home .gkm-tile{min-height:147px;padding:13px 13px 15px;gap:6px;border-radius:14px}#gk-menu-home .gkm-arrow{top:15px;right:11px;font-size:19px}#gk-menu-home .gkm-icon{width:38px;height:38px;border-radius:9px;font-size:22px;margin-bottom:5px}#gk-menu-home .gkm-sub{font-size:12px;line-height:1.45}#gk-menu-home .gkm-name{font-size:16px}#gk-menu-home .gkm-setting{font-size:13px;padding:9px 10px}#gk-menu-home h2{font-size:23px}}
      @media(max-width:350px){#gk-menu-home .gkm-grid{grid-template-columns:1fr}#gk-menu-home .gkm-tile{min-height:119px}}
      @media(prefers-reduced-motion:reduce){#gk-menu-home .gkm-tile:active{transform:none}}
    `;
    home.innerHTML=`
      <div class="gkm-heading">
        <h2 id="gkm-heading">Arbeidsverktøy</h2>
        <button type="button" class="gkm-setting" data-gkm="account" hidden><span class="gkm-setting-icon" aria-hidden="true">⚙︎</span><span>Innstillinger</span></button>
      </div>
      <div class="gkm-grid">
        <button type="button" class="gkm-tile gkm-primary" data-gkm="calc">
          <span class="gkm-icon" aria-hidden="true">±</span><span class="gkm-name">Beregninger</span><span class="gkm-sub">Fall, koter, grøft, masser og laser</span><span class="gkm-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" class="gkm-tile" data-gkm="kum" hidden>
          <span class="gkm-icon" aria-hidden="true">▤</span><span class="gkm-name">Kumbygger</span><span class="gkm-sub">Kumringer og byggehøyde</span><span class="gkm-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" class="gkm-tile" data-gkm="docs" hidden>
          <span class="gkm-icon" aria-hidden="true">▣</span><span class="gkm-name">Dokumentasjon</span><span class="gkm-sub">Bilder, målinger og rapporter</span><span class="gkm-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" class="gkm-tile" data-gkm="drawing" hidden>
          <span class="gkm-icon" aria-hidden="true">▧</span><span class="gkm-name">Tegningsleser</span><span class="gkm-sub">Les høyder fra tegning</span><span class="gkm-arrow" aria-hidden="true">›</span>
        </button>
      </div>
      <button type="button" class="gkm-secondary" data-gkm="guide" hidden>
        <span class="gkm-icon" aria-hidden="true">≡</span><span class="gkm-name">Leggeanvisninger og produktbibliotek</span><span class="gkm-arrow" aria-hidden="true">›</span>
      </button>
      <p class="gkm-status" data-gkm-status hidden aria-live="polite"></p>
    `;
    back.innerHTML='<button type="button" data-gkm-back><span aria-hidden="true">←</span> Tilbake til meny</button>';
    const tiles=new Map(Array.from(home.querySelectorAll('[data-gkm]')).map(el=>[el.dataset.gkm,el]));
    const originals=new Map(),shadowLaunchers=new Map(),status=home.querySelector('[data-gkm-status]');
    let lastLauncher=null, calcVisible=false;
    const setStatus=message=>{status.textContent=message;status.hidden=!message;};
    const originalButton=key=>{
      if(key==='kum')return document.getElementById('gk-kum-button');
      if(key==='docs')return document.getElementById('gk-doc-button');
      if(key==='account')return document.getElementById('gk-account-button');
      if(key==='guide')return document.getElementById('guideButton');
      if(key==='drawing'){
        // Tegningsleseren har en egen åpen shadow root, ikke vanlige DOM-knapper.
        const root=document.getElementById('gk-tegningsleser')?.shadowRoot;
        const button=root?.getElementById('open');
        if(button&&drawingLabel(button.textContent))return button;
        return Array.from(main.querySelectorAll('button')).find(el=>!home.contains(el)&&!back.contains(el)&&drawingLabel(el.textContent))||null;
      }
      return null;
    };
    function inMain(source){
      if(!source)return false;
      const host=source.getRootNode()?.host;
      return main.contains(source)||(host&&main.contains(host));
    }
    function hideOriginal(source){
      const root=source.getRootNode(),host=root?.host;
      if(!host){source.classList.add(hideClass);return;}
      if(shadowLaunchers.has(source))return;
      // Skjul bare den gamle knappen; behold hosten og dialogen slik at
      // showModal, kamera, OCR og opprinnelige hendelser fortsatt fungerer.
      shadowLaunchers.set(source,{hidden:source.hidden,margin:host.style.margin,display:source.style.getPropertyValue('display'),priority:source.style.getPropertyPriority('display'),host,root});
      source.hidden=true;
      source.style.setProperty('display','none','important');
      host.style.margin='0';
      root.addEventListener('close',onDialogClose,true);
    }
    function restoreOriginal(source){
      const saved=shadowLaunchers.get(source);
      if(!saved){source.classList.remove(hideClass);return;}
      source.hidden=saved.hidden;
      if(saved.display)source.style.setProperty('display',saved.display,saved.priority);
      else source.style.removeProperty('display');
      saved.host.style.margin=saved.margin;
      saved.root.removeEventListener('close',onDialogClose,true);
      shadowLaunchers.delete(source);
    }
    function onDialogClose(e){
      if(e.target.tagName!=='DIALOG'||calcVisible)return;
      if(document.querySelector('dialog[open]')||document.getElementById('gk-tegningsleser')?.shadowRoot?.querySelector('dialog[open]'))return;
      const tile=lastLauncher||(e.target.id==='gk-account-dialog'?tiles.get('calc'):null);
      if(!tile)return;
      lastLauncher=null;
      requestAnimationFrame(()=>{if(!calcVisible&&!tile.hidden)tile.focus({preventScroll:true});});
    }
    function syncSources(){
      for(const key of ['kum','drawing','docs','guide','account']){
        const tile=tiles.get(key),source=originalButton(key),old=originals.get(key);
        if(old&&old!==source)restoreOriginal(old);
        if(inMain(source)&&typeof source.click==='function'){
          originals.set(key,source);hideOriginal(source);tile.hidden=false;
        }else{originals.delete(key);tile.hidden=true;}
      }
    }
    function showCalculations(){
      calcVisible=true;
      setStatus('');
      home.classList.add(hideClass);back.classList.remove(hideClass);
      calculationNodes.forEach(el=>el.classList.remove(hideClass));
      window.scrollTo(0,0);
      back.querySelector('button').focus({preventScroll:true});
    }
    function showHome(){
      calcVisible=false;
      calculationNodes.forEach(el=>el.classList.add(hideClass));
      back.classList.add(hideClass);home.classList.remove(hideClass);
      syncSources();
      window.scrollTo(0,0);
      tiles.get('calc').focus({preventScroll:true});
    }
    function launch(key){
      setStatus('');
      if(key==='calc'){showCalculations();return;}
      const source=originalButton(key),tile=tiles.get(key);
      if(!source||source.disabled){setStatus('Denne funksjonen er ikke tilgjengelig akkurat nå.');return;}
      lastLauncher=tile;
      // Click the original control synchronously so its own behavior,
      // handlers, data and browser permissions are preserved.
      source.click();
      if(key==='docs'){
        const dialog=document.getElementById('gk-doc-dialog');
        if(dialog?.open){
          const resetScroll=()=>{
            if(!dialog.open)return;
            dialog.querySelector('[data-close]')?.focus({preventScroll:true});
            dialog.scrollTop=0;
          };
          resetScroll();
          requestAnimationFrame(resetScroll);
        }
      }
    }
    try{
      document.head.append(style);
      main.prepend(home,back);
      syncSources();
      calculationNodes.forEach(el=>el.classList.add(hideClass));
      for(const [key,tile] of tiles)tile.onclick=()=>launch(key);
      back.querySelector('button').onclick=showHome;
      // A saved calculation must reopen in the calculation view, not behind the home screen.
      const historyButton=document.getElementById('historyBtn');
      historyButton?.addEventListener('click',()=>{if(!calcVisible)showCalculations();},true);
      // Return keyboard focus to the visible menu tile when an existing dialog closes.
      // A nested dialog (e.g. Privacy under Account) does not steal focus from its parent.
      document.addEventListener('close',onDialogClose,true);
      // Support a tool whose script inserts the original launch button a little later.
      setTimeout(syncSources,300);setTimeout(syncSources,1200);
    }catch(err){
      // Restore original controls if initialization fails.
      calculationNodes.forEach(el=>el.classList.remove(hideClass));
      for(const source of originals.values())restoreOriginal(source);
      document.removeEventListener('close',onDialogClose,true);
      home.remove();back.remove();style.remove();
      console.error('Grøftekompisen: hovedmenyen kunne ikke lastes.',err);
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
