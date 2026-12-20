// Grøftekompisen — Kumbygger v1. Tillegg som kan legges etter eksisterende appkode.
;(() => {
  'use strict';
  function number(value) {
    const s = String(value).trim().replace(',', '.');
    return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  }
  function heights(value) {
    if (!String(value).trim()) return [];
    const xs = String(value).trim().split(/[\s,;]+/).map(Number);
    if (xs.some(x => !Number.isInteger(x) || x < 1 || x > 20000)) {
      throw new Error('Ringhøyder må være positive, hele millimeter.');
    }
    return [...new Set(xs)].sort((a, b) => b - a);
  }
  function solve(p) {
    const base = number(p.base), top = number(p.top), cone = number(p.cone),
          frame = number(p.frame), limit = number(p.limit);
    if (!Number.isFinite(base) || !Number.isFinite(top)) throw new Error('Fyll inn begge kotene.');
    if (![cone, frame].every(x => Number.isInteger(x) && x >= 0 && x <= 20000)) {
      throw new Error('Fyll inn faktiske byggehøyder i hele millimeter (0 hvis delen ikke brukes).');
    }
    const rise = Math.round((top - base) * 1000);
    if (rise <= 0 || rise > 20000) throw new Error('Høydeforskjellen må være mellom 1 og 20 000 mm.');
    const remaining = rise - cone - frame;
    if (remaining < 0) throw new Error('De faste delene er høyere enn tilgjengelig plass.');
    const main = heights(p.rings), adjust = heights(p.adjust);
    if (!main.length && !adjust.length && remaining > 0) throw new Error('Skriv inn tilgjengelige ringhøyder.');
    if (adjust.length && (!Number.isInteger(limit) || limit < 0 || limit > 10)) {
      throw new Error('Angi maks antall justeringsringer (0–10 etter valgt løsning).');
    }
    const cap = adjust.length ? limit : 0;
    // Dynamisk programmering: minst antall kumringer for hver oppnåelige høyde.
    const cost = new Int32Array(remaining + 1).fill(1e9);
    const prev = new Int32Array(remaining + 1);
    cost[0] = 0;
    for (let n=1; n<=remaining; n++) {
      for (const h of main) {
        if (h<=n && cost[n-h]+1<cost[n]) { cost[n]=cost[n-h]+1; prev[n]=h; }
      }
    }
    // Oppslag for nærmeste gyldige kumringhøyde uten å overskride målet.
    const nearest = new Int32Array(remaining + 1);
    for (let n=1;n<=remaining;n++) nearest[n]=cost[n]===1e9?nearest[n-1]:n;
    // Mulige justeringshøyder ved hvert tillatt antall.
    const layers = [new Map([[0, []]])];
    for (let c=1;c<=cap;c++) {
      const next = new Map();
      for (const [s, list] of layers[c-1]) for (const h of adjust) {
        if (s+h<=remaining && !next.has(s+h)) next.set(s+h, [...list,h]);
      }
      layers.push(next);
    }
    let best = {sum:0, ordinary:0, adjustment:[], count:0};
    // Velg minst resthøyde, deretter færrest deler, så færrest justeringsringer.
    for (const layer of layers) for (const [a, list] of layer) {
      const s=nearest[remaining-a];
      const sum=s+a, count=cost[s]+list.length;
        if (sum>best.sum || (sum===best.sum && (count<best.count ||
          (count===best.count && list.length<best.adjustment.length)))) {
          best={sum,ordinary:s,adjustment:list,count};
        }
    }
    const used=[];
    for (let n=best.ordinary;n>0;) { const h=prev[n]; used.push(h); n-=h; }
    const group = xs => [...new Set(xs)].sort((a,b)=>b-a)
      .map(h=>({height:h,quantity:xs.filter(x=>x===h).length}));
    return {rise,remaining,gap:remaining-best.sum,actual:base+(cone+frame+best.sum)/1000,
      cone,frame,main:group(used),adjust:group(best.adjustment)};
  }
  // Tillater enhetstesting uten nettleser.
  if (typeof module !== 'undefined' && module.exports) module.exports={solve};
  if (typeof document === 'undefined') return;
  function init() {
    if (document.getElementById('gk-kum-button')) return;
    const nav=document.querySelector('nav');
    if (!nav) return;
    const format=(v,d=3)=>v.toLocaleString('nb-NO',{minimumFractionDigits:d,maximumFractionDigits:d});
    const style=document.createElement('style');
    style.textContent=`
      #gk-kum-button{width:100%;margin:0 0 14px;min-height:52px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;border:1px solid #d99e31;background:#ffbf43;color:#132c40;border-radius:12px;font-size:17px;font-weight:750;text-align:left}
      #gk-kum-dialog{box-sizing:border-box;width:min(610px,calc(100% - 24px));max-height:90vh;overflow:auto;margin:auto;padding:20px;border:0;border-radius:16px;background:#fff;color:#163347;box-shadow:0 18px 60px #0005}
      #gk-kum-dialog::backdrop{background:#0c2135ad}
      #gk-kum-dialog *{box-sizing:border-box}
      #gk-kum-dialog h2,#gk-kum-dialog h3{color:#163347;margin:0}
      #gk-kum-dialog p{line-height:1.5;color:#395366;margin:10px 0;font-size:14px}
      #gk-kum-dialog .gk-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}
      #gk-kum-dialog .gk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:14px 0}
      #gk-kum-dialog label{display:block;font-size:13px;font-weight:650;line-height:1.4;color:#24445a;margin:0}
      #gk-kum-dialog input{display:block;width:100%;min-height:46px;margin:5px 0 0;padding:10px;border:1px solid #bbcbd4;border-radius:9px;background:#f8fafb;color:#163347;font:inherit;font-size:17px}
      #gk-kum-dialog .gk-wide{grid-column:1/-1}
      #gk-kum-dialog button{min-height:44px;border:0;border-radius:10px;padding:10px 14px;margin:0;background:#e6edf1;color:#163347;font-weight:700;font-size:14px;cursor:pointer}
      #gk-kum-dialog .gk-primary{width:100%;background:#ffbf43;font-size:16px;margin:0}
      #gk-kum-dialog .gk-output{margin:16px 0 0;padding:14px;border:1px solid #d5e0e7;background:#f4f8fa;border-radius:12px}
      #gk-kum-dialog .gk-value{display:block;font-size:31px;font-weight:800;color:#163347;margin:4px 0}
      #gk-kum-dialog .gk-row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid #d5e0e7;font-size:14px;color:#163347}
      #gk-kum-dialog .gk-stack{display:grid;gap:3px;margin:14px auto;max-width:270px}
      #gk-kum-dialog .gk-part{border:1px solid #7d93a2;background:#d1dde3;border-radius:3px;text-align:center;padding:7px 5px;font-size:13px;color:#163347;font-weight:700}
      #gk-kum-dialog .gk-cone{width:72%;justify-self:center;background:#aebfc9}
      #gk-kum-dialog .gk-cover{width:58%;justify-self:center;background:#263f51;color:white}
      #gk-kum-dialog .gk-gap{border:2px dashed #ab7216;text-align:center;padding:6px;color:#775015;font-size:13px}
      #gk-kum-dialog .gk-note{font-size:12px;color:#4e6575}
      #gk-kum-dialog :focus-visible,#gk-kum-button:focus-visible{outline:3px solid #24678f;outline-offset:2px}
      @media(max-width:380px){#gk-kum-dialog .gk-grid{grid-template-columns:1fr}#gk-kum-dialog{padding:14px}}
    `;
    document.head.append(style);
    const button=document.createElement('button');
    button.id='gk-kum-button'; button.type='button'; button.setAttribute('aria-haspopup','dialog');
    button.innerHTML='<span>Kumbygger</span><span aria-hidden="true">›</span>';
    (document.querySelector('#guideButton')||nav).after(button);
    const dialog=document.createElement('dialog');
    dialog.id='gk-kum-dialog';dialog.setAttribute('aria-labelledby','gk-kum-title');
    dialog.innerHTML=`
      <div class="gk-head"><h2 id="gk-kum-title">Kumbygger</h2><button type="button" data-close>Lukk</button></div>
      <p>Beregn oppbyggingen fra toppen av kumbunnen til ønsket ferdig toppkote. Bruk faktiske byggehøyder for kompatible deler.</p>
      <button type="button" data-example>Prøv med eksempeltall</button>
      <form>
        <div class="gk-grid">
          <label>Kote topp kumbunn (m)<input name="base" inputmode="decimal" placeholder="52,000" required></label>
          <label>Ønsket topp lokk (m)<input name="top" inputmode="decimal" placeholder="53,500" required></label>
          <label>Byggehøyde kjegle/dekke (mm)<input name="cone" inputmode="numeric" placeholder="500" required></label>
          <label>Byggehøyde ramme/lokk (mm)<input name="frame" inputmode="numeric" placeholder="100" required></label>
          <label class="gk-wide">Tilgjengelige kumringhøyder (mm)<input name="rings" inputmode="text" placeholder="F.eks. 250, 500, 1000"></label>
          <label>Justeringsringhøyder (mm)<input name="adjust" inputmode="text" placeholder="F.eks. 50, 100"></label>
          <label>Maks antall justeringsringer<input name="limit" inputmode="numeric" placeholder="Angi for valgt løsning"></label>
        </div>
        <p class="gk-note">Skill ringhøydene med komma. Bruk 0 mm hvis en fast del ikke brukes. Oppgi montert byggehøyde, ikke nødvendigvis nominell produkthøyde.</p>
        <button type="submit" class="gk-primary">Beregn kum</button>
      </form>
      <div data-output aria-live="polite" hidden></div>
      <p class="gk-note">Kun geometrisk beregning, ikke kontroll av kumdesign, styrke, skjøter, toleranser eller leverandørkrav. Kontroller resultat og valgte deler mot tegning og godkjent produktdokumentasjon før utførelse.</p>
    `;
    document.body.append(dialog);
    const form=dialog.querySelector('form'), output=dialog.querySelector('[data-output]');
    button.onclick=()=>{dialog.showModal();dialog.querySelector('[data-close]').focus();};
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>button.focus());
    const fields=['base','top','cone','frame','rings','adjust','limit'];
    const read=()=>Object.fromEntries(fields.map(k=>[k,form.elements[k].value]));
    const set=values=>fields.forEach(k=>form.elements[k].value=values[k]??'');
    const clear=()=>{output.hidden=true;output.replaceChildren();};
    form.addEventListener('input',clear);
    dialog.querySelector('[data-example]').onclick=()=>{
      set({base:'52,000',top:'53,500',cone:'500',frame:'100',rings:'250, 500, 1000',adjust:'50, 100',limit:'2'});
      calculate();
    };
    function calculate(){
      output.hidden=false;
      try{
        const r=solve(read());
        const row=(k,v)=>'<div class="gk-row"><span>'+k+'</span><b>'+v+'</b></div>';
        const parts=[...r.main.map(x=>({name:'Kumring',...x})),...r.adjust.map(x=>({name:'Justeringsring',...x}))];
        if(r.cone) parts.push({name:'Kjegle/dekke',height:r.cone,quantity:1});
        if(r.frame) parts.push({name:'Ramme/lokk',height:r.frame,quantity:1});
        const diagram=[
          r.frame?'<div class="gk-part gk-cover">Ramme/lokk · '+r.frame+' mm</div>':'',
          ...r.adjust.map(x=>'<div class="gk-part">'+x.quantity+' × '+x.height+' mm justering</div>'),
          r.cone?'<div class="gk-part gk-cone">Kjegle/dekke · '+r.cone+' mm</div>':'',
          ...r.main.map(x=>'<div class="gk-part">'+x.quantity+' × '+x.height+' mm kumring</div>'),
          '<div class="gk-part">Topp kumbunn</div>'
        ].join('');
        output.innerHTML='<section class="gk-output"><small>'+(r.gap===0?'MATEMATISK TREFF':'RESTHØYDE – IKKE FERDIG LØSNING')+'</small>'+
          '<span class="gk-value">'+format(r.gap,0)+' mm rest</span>'+
          row('Tilgjengelig totalhøyde',format(r.rise,0)+' mm')+
          row('Beregnet toppkote',format(r.actual)+' m')+
          '<div class="gk-stack" aria-label="Prinsippskisse, ikke i målestokk">'+(r.gap?'<div class="gk-gap">Rest '+r.gap+' mm</div>':'')+diagram+'</div>'+
          '<p class="gk-note">Prinsippskisse, ikke i målestokk. Delenes plassering må kontrolleres mot valgt system.</p>'+
          '<h3>Materialliste</h3>'+
          (parts.map(x=>row(x.name+' · '+x.height+' mm',x.quantity+' stk')).join('')||'<p>Ingen ekstra deler.</p>')+
          (r.gap?'<p>Forslaget når ikke toppkoten. Tilpass tilgjengelige deler eller godkjent løsning. Ikke fyll resthøyden uten kontroll.</p>':'')+
          '<button type="button" data-copy style="width:100%;margin-top:8px">Kopier materialliste</button><p data-copy-note aria-live="polite"></p></section>';
        const list='Kumbygger – beregningsforslag\n'+parts.map(x=>x.quantity+' stk '+x.name+' '+x.height+' mm').join('\n')+
          '\nBeregnet toppkote: '+format(r.actual)+' m\nResthøyde: '+r.gap+' mm\nKontroller mot tegning og produktdokumentasjon.';
        output.querySelector('[data-copy]').onclick=async()=>{
          const status=output.querySelector('[data-copy-note]');
          try{
            if(!navigator.clipboard?.writeText) throw new Error();
            await navigator.clipboard.writeText(list);status.textContent='Materiallisten er kopiert.';
          }catch{
            const area=document.createElement('textarea');area.value=list;area.readOnly=true;
            area.style.width='100%';area.rows=8;status.replaceChildren(area);area.focus();area.select();
          }
        };
      }catch(err){output.innerHTML='';const p=document.createElement('p');p.className='gk-output';p.textContent=err.message;output.append(p);}
    }
    form.onsubmit=e=>{e.preventDefault();calculate();};
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

// Grøftekompisen v3.2: integrert konto, personvern og brukervilkår.
// Last etter app.js og tegningsleser/tegningsleser.js.
// Fungerer som en lokal test uten personopplysninger eller opprettelse av kontoer.
;(() => {
  'use strict';
  // Ikke aktiver før ferdig personvernerklæring, vilkår, sletterutine,
  // sikker e-postleveranse og server-side tilgangskontroll er på plass.
  const CONFIG = Object.freeze({ live: false, url: '', publishableKey: '' });
  function init(){
    if(document.getElementById('gk-account-dialog'))return;
    const nav=document.querySelector('main nav')||document.querySelector('nav');
    if(!nav)return;
    const styles=document.createElement('style');
    styles.textContent=`
      #gk-account-button{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:47px;margin:0 0 14px;padding:12px 16px;border:1px solid #b5c7d3;border-radius:12px;background:#eaf1f5;color:#132c40;font-weight:750;font-size:16px;text-align:left;cursor:pointer}
      #gk-account-dialog,#gk-privacy-dialog,#gk-terms-dialog{box-sizing:border-box;width:min(540px,calc(100% - 24px));max-height:90vh;overflow:auto;margin:auto;padding:24px;border:0;border-radius:18px;background:#fff;color:#17364b;box-shadow:0 18px 60px #071b2c50;text-align:left}
      #gk-account-dialog::backdrop,#gk-privacy-dialog::backdrop,#gk-terms-dialog::backdrop{background:#0c2135cc}
      #gk-account-dialog *,#gk-privacy-dialog *,#gk-terms-dialog *{box-sizing:border-box}
      #gk-account-dialog [hidden]{display:none!important}
      #gk-account-dialog .gk-brand{display:flex;align-items:center;gap:12px;margin-bottom:22px}
      #gk-account-dialog .gk-brand-mark{width:44px;height:44px;display:grid;place-items:center;border-radius:10px;background:#ffbf43;color:#132c40;font-size:19px;font-weight:850}
      #gk-account-dialog .gk-brand-name{font-size:21px;line-height:1.2;font-weight:800}
      #gk-account-dialog h2,#gk-privacy-dialog h2,#gk-terms-dialog h2{font-size:24px;margin:0 0 10px;color:#17364b}
      #gk-account-dialog p,#gk-privacy-dialog p,#gk-terms-dialog p,#gk-privacy-dialog li,#gk-terms-dialog li{font-size:14px;line-height:1.55;color:#3e5768;margin:0 0 12px}
      #gk-privacy-dialog h3,#gk-terms-dialog h3{font-size:17px;margin:16px 0 7px;color:#17364b}
      #gk-account-dialog .gk-notice,#gk-privacy-dialog .gk-notice,#gk-terms-dialog .gk-notice{font-size:13px;line-height:1.5;border:1px solid #eed8a6;background:#fff5db;border-radius:10px;color:#614513;padding:12px;margin:12px 0}
      #gk-account-dialog label{display:block;position:static;margin:10px 0 6px;line-height:1.5;font-size:14px;color:#183c54;font-weight:650}
      #gk-account-dialog input:not([type=checkbox]){display:block;width:100%;min-height:48px;margin:5px 0 12px;padding:12px;border:1px solid #b6c7d2;border-radius:10px;background:#f8fafb;color:#17364b;font:inherit}
      #gk-account-dialog input:disabled{opacity:.7}
      #gk-account-dialog .gk-check{display:flex;position:static;align-items:flex-start;gap:9px;font-weight:400;font-size:13px}
      #gk-account-dialog .gk-check input{position:static;width:18px;height:18px;flex-shrink:0;padding:0;margin:2px 0 0;accent-color:#234f6d}
      #gk-account-dialog button,#gk-privacy-dialog button,#gk-terms-dialog button{border:0;border-radius:9px;min-height:42px;padding:10px 13px;margin:0;background:#eaf1f5;color:#17364b;font-size:14px;font-weight:700;cursor:pointer}
      #gk-account-dialog button:disabled{opacity:.55;cursor:not-allowed}
      #gk-account-dialog .gk-primary,#gk-account-dialog .gk-secondary{width:100%;min-height:49px;margin:12px 0 0}
      #gk-account-dialog .gk-primary{background:#ffbf43}
      #gk-account-dialog .gk-secondary{border:1px solid #c9d8e1}
      #gk-account-dialog .gk-links{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:16px}
      #gk-account-dialog .gk-links button{min-height:36px;padding:5px 8px;background:none;font-size:13px;text-decoration:underline}
      #gk-privacy-dialog .gk-policy-head,#gk-terms-dialog .gk-policy-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
      #gk-account-dialog :focus-visible,#gk-account-button:focus-visible,#gk-privacy-dialog :focus-visible,#gk-terms-dialog :focus-visible{outline:3px solid #29658b;outline-offset:2px}
      @media(max-width:380px){#gk-account-dialog,#gk-privacy-dialog,#gk-terms-dialog{padding:16px}}
    `;
    document.head.append(styles);
    const open=document.createElement('button');
    open.id='gk-account-button'; open.type='button';open.setAttribute('aria-haspopup','dialog');
    open.innerHTML='<span>Konto, personvern og brukervilkår</span><span aria-hidden="true">›</span>';
    const anchor=document.getElementById('gk-kum-button')||document.getElementById('guideButton')||nav;
    anchor.after(open);
    function makeDialog(id,title,html){
      const d=document.createElement('dialog');d.id=id;d.setAttribute('aria-labelledby',title);d.innerHTML=html;
      document.body.append(d);return d;
    }
    const welcome=makeDialog('gk-account-dialog','gk-account-title',`
      <div class="gk-brand"><span class="gk-brand-mark" aria-hidden="true">GK</span><span class="gk-brand-name">Grøftekompisen</span></div>
      <h2 id="gk-account-title">Innstillinger</h2>
      <p data-account-intro>Du kan bruke arbeidsverktøyene uten konto.</p>
      <p class="gk-notice" data-preview>E-postinnlogging er ikke tilgjengelig ennå. Beregninger og dokumentasjon lagres lokalt i denne nettleseren.</p>
      <form data-email-form hidden>
        <label>E-postadresse<input type="email" data-email placeholder="navn@eksempel.no" autocomplete="email" required disabled></label>
        <label class="gk-check"><input type="checkbox" data-accept required disabled><span>Jeg godtar brukervilkårene og har fått informasjon om personvern.</span></label>
        <button type="submit" class="gk-primary" data-send disabled>Send engangskode</button>
      </form>
      <form data-otp-form hidden>
        <p>Sjekk innboksen og skriv inn engangskoden.</p>
        <label>Engangskode<input type="text" data-otp inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required></label>
        <button type="submit" class="gk-primary" data-verify>Bekreft kode</button>
        <button type="button" class="gk-secondary" data-reset>Bruk en annen e-post</button>
      </form>
      <p data-status aria-live="polite"></p>
      <button type="button" class="gk-secondary" data-guest>Lukk</button>
      <button type="button" class="gk-secondary" data-logout hidden>Logg ut</button>
      <div class="gk-links"><button type="button" data-privacy>Personvern</button><button type="button" data-terms>Brukervilkår</button></div>
    `);
    const privacy=makeDialog('gk-privacy-dialog','gk-privacy-title',`
      <div class="gk-policy-head"><h2 id="gk-privacy-title">Personvernerklæring</h2><button type="button" data-close>Lukk</button></div>
      <p class="gk-notice"><strong>Utkast for testversjonen.</strong> Endelig personverninformasjon må tilpasses hvordan hele appen faktisk fungerer før lansering.</p>
      <h3>Hva skjer med opplysningene dine?</h3>
      <p>Dette kontotillegget oppretter ingen kontoer og sender ingen e-post i testmodus. Kumbyggerens beregninger utføres lokalt i nettleseren.</p>
      <p>Den eksisterende appen har også lagring av beregninger i nettleseren. Beregninger og dokumenter fra en arbeidsplass kan inneholde fortrolig eller identifiserbar informasjon. Bruk kun eksempeldata under testing, og ikke last opp private eller fortrolige tegninger uten avklaring om tillatelse og behandling.</p>
      <h3>Planlagt kontotjeneste</h3>
      <p>Planlagt behandling omfatter e-post, konto-ID og nødvendige innloggings- og sikkerhetsdata. Formålet er å opprette konto, bekrefte e-post, administrere tilgang og beskytte tjenesten.</p>
      <p>Behandlingsansvarlig og kontakt, behandlingsgrunnlag, mottakere og leverandører, datalagringsland og eventuelle overføringer, lagringstid, tilgangskontroll og sletterutiner må dokumenteres før aktivering.</p>
      <h3>Dine rettigheter</h3>
      <p>Brukere kan etter gjeldende regler be om innsyn, retting, sletting, begrensning eller dataportabilitet, og i relevante tilfeller protestere. Klage kan rettes til Datatilsynet. Før lansering må vi angi et faktisk kontaktpunkt.</p>
      <p>Ved fremtidig bruk av GPS, bilder, skylagring eller sporingsverktøy skal personverninformasjonen og sikkerhetstiltakene oppdateres.</p>
    `);
    const terms=makeDialog('gk-terms-dialog','gk-terms-title',`
      <div class="gk-policy-head"><h2 id="gk-terms-title">Brukervilkår</h2><button type="button" data-close>Lukk</button></div>
      <p class="gk-notice"><strong>Utkast for testversjonen.</strong> Vilkårene må kvalitetssikres før offentlig lansering.</p>
      <h3>1. Om tjenesten</h3>
      <p>Grøftekompisen er et veiledende digitalt hjelpemiddel for anleggsarbeid. Denne versjonen er til testing og erstatter ikke godkjent prosjektering eller faglig kontroll.</p>
      <h3>2. Kontroll av resultat</h3>
      <p>Kontroller alltid grunnlagsdata, enheter, kotehøyder, produktspesifikasjoner, tegninger, toleranser og gjeldende krav før materialbestilling eller utførelse. Avklar usikkerhet med ansvarlig fagperson.</p>
      <h3>3. Begrensning av ansvar</h3>
      <p>Appen kan inneholde feil eller mangler. Den erstatter ikke prosjektering, godkjenninger, faglig kontroll eller sikkerhetsrutiner. Eventuelle ansvarsbegrensninger gjelder bare så langt loven tillater. Ufravikelige rettigheter innskrenkes ikke.</p>
      <h3>4. Konto og sikkerhet</h3>
      <p>Bruk bare kontoer og dokumenter du har rett til å benytte. Ikke del engangskoder. Feil må avklares før resultatet anvendes i arbeid. Kontaktpunkt for feilrapportering må etableres før lansering.</p>
    `);
    for(const d of [privacy,terms])d.querySelector('[data-close]').onclick=()=>d.close();
    const q=s=>welcome.querySelector(s);
    q('[data-privacy]').onclick=()=>privacy.showModal();
    q('[data-terms]').onclick=()=>terms.showModal();
    const emailForm=q('[data-email-form]'), otpForm=q('[data-otp-form]');
    const email=q('[data-email]'),accept=q('[data-accept]'),otp=q('[data-otp]');
    const send=q('[data-send]'),verify=q('[data-verify]'),guest=q('[data-guest]');
    let client=null, pending='',active=false,busy=false;
    const status=s=>{q('[data-status]').textContent=s;};
    function reset(){
      emailForm.hidden=!client;otpForm.hidden=true;email.value='';otp.value='';accept.checked=false;pending='';status('');
    }
    function showWelcome(){
      if(welcome.open)return;
      if(active){
        emailForm.hidden=true;otpForm.hidden=true;guest.textContent='Tilbake til appen';
        q('[data-logout]').hidden=false;
      }else{
        reset();guest.textContent=client?'Fortsett uten konto':'Lukk';q('[data-logout]').hidden=true;
      }
      welcome.showModal();
      guest.focus();
    }
    open.onclick=showWelcome;
    guest.onclick=()=>{if(!busy){reset();welcome.close();}};
    welcome.addEventListener('close',()=>{if(!busy)reset();});
    welcome.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    async function ready(){
      if(!CONFIG.live)return;
      if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(CONFIG.url)||!CONFIG.publishableKey.startsWith('sb_publishable_')||location.protocol!=='https:'){
        status('Ekte innlogging krever ferdig konfigurasjon og HTTPS.');return;
      }
      try{
        // Lås SDK-versjon i produksjon. Bare offentlig publishable key, aldri hemmelig nøkkel.
        const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2');
        client=createClient(CONFIG.url,CONFIG.publishableKey,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});
        q('[data-preview]').textContent='Engangskode sendes på e-post.';
        q('[data-account-intro]').textContent='Logg inn med e-post eller fortsett uten konto.';
        if(!active){emailForm.hidden=false;guest.textContent='Fortsett uten konto';}
        email.disabled=false;accept.disabled=false;send.disabled=false;
        client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){active=false;open.firstElementChild.textContent='Konto, personvern og brukervilkår';}});
      }catch{client=null;status('Innloggingstjenesten er ikke tilgjengelig.');}
    }
    emailForm.onsubmit=async e=>{
      e.preventDefault();
      if(!client||busy||!accept.checked||!emailForm.reportValidity())return;
      busy=true;send.disabled=true;guest.disabled=true;
      try{
        const address=email.value.trim();
        const {error}=await client.auth.signInWithOtp({email:address,options:{shouldCreateUser:true}});
        if(error){status('Kunne ikke sende kode. Kontroller e-posten eller prøv senere.');return;}
        pending=address;emailForm.hidden=true;otpForm.hidden=false;status('');otp.focus();
      }catch{status('Innloggingstjenesten er ikke tilgjengelig.');}
      finally{busy=false;send.disabled=false;guest.disabled=false;}
    };
    otpForm.onsubmit=async e=>{
      e.preventDefault();
      if(!client||!pending||busy||!otpForm.reportValidity())return;
      busy=true;verify.disabled=true;guest.disabled=true;q('[data-reset]').disabled=true;
      try{
        const {data,error}=await client.auth.verifyOtp({email:pending,token:otp.value.trim(),type:'email'});
        if(error||!data.session){status('Koden er feil eller utløpt. Prøv igjen.');return;}
        active=true;open.firstElementChild.textContent='Konto og personvern · Innlogget';
        welcome.close();reset();
      }catch{status('Innloggingstjenesten er ikke tilgjengelig.');}
      finally{busy=false;verify.disabled=false;guest.disabled=false;q('[data-reset]').disabled=false;}
    };
    q('[data-reset]').onclick=()=>{if(!busy){otpForm.hidden=true;emailForm.hidden=false;otp.value='';pending='';status('');email.focus();}};
    q('[data-logout]').onclick=async()=>{
      if(!client||busy)return;
      busy=true;q('[data-logout]').disabled=true;
      try{const {error}=await client.auth.signOut({scope:'local'});if(error){status('Utlogging mislyktes. Prøv på nytt.');return;}active=false;reset();q('[data-logout]').hidden=true;guest.textContent='Fortsett uten konto';}
      catch{status('Utlogging mislyktes. Prøv på nytt.');}
      finally{busy=false;q('[data-logout]').disabled=false;}
    };
    // Start direkte i arbeidsverktøyene. Innstillinger åpnes bare ved eget valg.
    ready();
  }
  if(typeof document==='undefined')return;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
