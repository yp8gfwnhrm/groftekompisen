// Grøftekompisen v3.3 — laserberegninger og validering.
const $=s=>document.querySelector(s),nav=$('nav'),sel=$('select'),dlg=$('dialog'),save=$('#save'),fmt=(x,d=3)=>x.toLocaleString('nb-NO',{minimumFractionDigits:d,maximumFractionDigits:d})
const tabs=['Fall','Koter','Grøft','Masser','Laser'],paths=['M2 5L22 17M15 18L22 17L20 10M2 10V21H21','M2 5H12M12 19H22M7 5V19M4 16L7 19L10 16M17 19V5M14 8L17 5L20 8','M1 5H5L8 20H16L19 5H23M2 20H5M19 20H22','M2 20L6 12L10 14L15 5L22 20ZM10 14L14 20','M2 7H22M12 2V12M12 12L5 22M12 12L19 22']
const names=['Vannrett lengde','Startkote','Fall','Sluttkote','Bunnbredde','Toppbredde','Dybde','Bredde','Lagtykkelse','Tetthet','Ytre rørdiameter','Fastmerkets høyde','Avlesning på fastmerket','Ønsket høyde (kote, valgfritt)','Laserplan'],units=['m','m','‰','m','m','m','m','m','cm','t/m³','mm','m','m','m','m']
let values=['25','52,940','10','52,690','1,2','2,4','1,8','1,2','15','1,6','400','','','',''],modes=[0,0,0,0,0],t=4,records=[],summary,laserHistory=false
try{records=JSON.parse(localStorage.gk2||'[]');if(!Array.isArray(records))records=[]}catch{}
function count(){$('#historyBtn').textContent='Lagret ('+records.length+')'}
count()
const examples={11:'52,940',12:'1,720',13:'51,350',14:'54,660'}
function parseDecimal(value){
  const s=String(value??'').trim().replace(/−/g,'-')
  return /^[+-]?(?:\d+[.,]?\d*|[.,]\d+)$/.test(s)?Number(s.replace(',','.')):NaN
}
// Eksakt heltallsregning i millimeter hindrer avrundingsfeil i laserberegningen.
function parseLaserMM(value){
  const s=String(value??'').trim().replace(/−/g,'-').replace(',','.')
  const match=/^([+-]?)(?:(\d+)(?:\.(\d{0,3})0*)?|\.(\d{1,3})0*)$/.exec(s)
  if(!match)return null
  const digits=match[3]??match[4]??''
  const mm=Number((match[2]||'0')+digits.padEnd(3,'0'))*(match[1]==='-'?-1:1)
  return Number.isSafeInteger(mm)?mm:null
}
function mmText(mm,group=true){
  const abs=Math.abs(mm),remainder=abs%1000,whole=(abs-remainder)/1000,rest=String(remainder).padStart(3,'0')
  return (mm<0?'−':'')+(group?whole.toLocaleString('nb-NO'):String(whole))+','+rest
}
function laserFromBenchmark(){
  const mark=parseLaserMM(values[11]),reading=parseLaserMM(values[12])
  if(mark===null||reading===null||reading<0||!Number.isSafeInteger(mark+reading))return null
  return mark+reading
}
function render(){
  nav.innerHTML=tabs.map((n,i)=>'<button class="'+(i===t?'active':'')+'" onclick="t='+i+';render()"><svg viewBox="0 0 24 24"><path d="'+paths[i]+'"/></svg>'+n+'</button>').join('')
  $('h1').textContent=['Beregn sluttkote','Beregn fall','Grøftevolum','Pukk og singel','Laser og stangmål'][t]
  let m=modes[t]||0,options=[['Fall i promille (‰)','Fall i prosent (%)'],[],['Rette sider','Skrå sider'],['Helt lag','Trekk fra ett rør'],['Jeg har et fastmerke','Jeg kjenner laserplanet']][t]
  sel.hidden=!options.length;sel.innerHTML=options.map(n=>'<option>'+n+'</option>').join('');sel.selectedIndex=options.length?m:-1
  units[2]=modes[0]?'%':'‰'
  let ids=[[0,1,2],[0,1,3],m?[0,4,5,6]:[0,4,6],m?[0,7,8,10,9]:[0,7,8,9],m?[14,13]:[11,12,13]][t]
  $('#fields').innerHTML=ids.map(i=>'<label>'+names[i]+'<input inputmode="decimal" data-i="'+i+'"'+(examples[i]?' placeholder="F.eks. '+examples[i]+'"':'')+'><span>'+units[i]+'</span></label>').join('')
  document.querySelectorAll('#fields input').forEach(el=>{
    let i=+el.dataset.i;el.value=values[i]??''
    el.oninput=()=>{
      values[i]=el.value
      if(i===11||i===12)values[14]=''
      if(i===14){values[11]='';values[12]=''}
      calc()
    }
  })
  if(t===4){
    const reset=document.createElement('button')
    reset.type='button';reset.id='gk-reset-laser';reset.textContent='Flytt laser / nullstill'
    reset.style.cssText='width:100%;margin-top:16px;border:1px solid #c6d1d9;background:#edf2f5;'
    reset.onclick=()=>{for(const i of [11,12,13,14])values[i]='';laserHistory=false;modes[4]=0;render();$('#fields input')?.focus()}
    $('#fields').append(reset)
  }
  $('#hint').textContent=t===4?(laserHistory?'Du har åpnet en lagret oppstilling. Kontroller at den gjelder dagens laser. ':'')+'Bruk vannrett laser, meter og inntil tre desimaler. Kontroller mot et kjent punkt. Nullstill når laseren flyttes eller høyden endres.':t<2?'Bruk samme referansepunkt på røret i begge ender. Positivt fall går nedover. Skissen er ikke i målestokk.':t===2?'Forutsetter samme tverrsnitt langs hele grøfta. Volumet gjelder masser før utgraving.':'Anslag uten svinn eller komprimeringstillegg. Bytt eksempeltettheten med leverandørens verdi for aktuell tilstand. Rørfradrag gjelder et helt rør i laget.'
  calc()
}
sel.onchange=()=>{
  modes[t]=sel.selectedIndex
  if(t===0&&Number.isFinite(parseDecimal(values[2])))values[2]=String(Number((parseDecimal(values[2])*(modes[0]?.1:10)).toFixed(10))).replace('.',',')
  if(t===4&&modes[4]===1){const laser=laserFromBenchmark();if(laser!==null)values[14]=mmText(laser,false).replace('−','-')}
  render()
}
function calc(){
  let a=values.map(parseDecimal),[l,k,f,e,b,w,h,u,c,r,d]=a,m=modes[t]||0,out=$('#result')
  save.disabled=true;save.textContent='Lagre beregning';summary=undefined
  let title,answer,rows,svg='',row=(n,v)=>'<article>'+n+'<b>'+v+'</b></article>'
  const fail=message=>{out.textContent=message}
  if(t===4){
    let laser,method=''
    if(m===0){
      const mark=parseLaserMM(values[11]),reading=parseLaserMM(values[12])
      if(mark===null){fail('Fyll inn fastmerkets høyde i meter (maks tre desimaler).');return}
      if(reading===null||reading<0){fail('Fyll inn en avlesning på fastmerket på 0 m eller mer (maks tre desimaler).');return}
      laser=laserFromBenchmark()
      if(laser===null){fail('Kontroller høydene. Laserplanet er utenfor beregningsområdet.');return}
      method=row('Fastmerke + avlesning',mmText(mark)+' + '+mmText(reading)+' = '+mmText(laser)+' m')
    }else{
      laser=parseLaserMM(values[14])
      if(laser===null){fail('Fyll inn laserplanet i meter (maks tre desimaler).');return}
    }
    if(!String(values[13]??'').trim()){
      title='Laserplan';answer=mmText(laser)+' m'
      rows=method+'<p style="color:#cee0eb">Legg inn ønsket høyde hvis du vil beregne stangmålet.</p>'
    }else{
      const target=parseLaserMM(values[13])
      if(target===null){fail('Sjekk ønsket høyde i meter (maks tre desimaler).');return}
      const stang=laser-target
      if(!Number.isSafeInteger(stang)){fail('Kontroller høydene. Stangmålet er utenfor beregningsområdet.');return}
      if(stang<0){fail('Ønsket høyde ligger over laserplanet. Kontroller høydene.');return}
      title='Mål på stanga';answer=mmText(stang)+' m'
      rows=row('Laserplan',mmText(laser)+' m')+method+
        row('Ønsket høyde',mmText(target)+' m')+
        row('Laserplan − ønsket høyde',mmText(laser)+' − '+(target<0?'('+mmText(target)+')':mmText(target))+' = '+mmText(stang)+' m')
    }
  }else{
    for(let el of document.querySelectorAll('#fields input')){
      let i=+el.dataset.i
      if(!Number.isFinite(a[i])||(![1,2,3].includes(i)&&a[i]<=0)){fail('Sjekk feltet «'+names[i]+'».');return}
    }
    if(t<2){
      let delta=t?k-e:l*f/(m?100:1000),p=delta/l*1000,end=k-delta,y=delta>0?87:38,x=delta<0?87:38
      if(![delta,p,end,delta*1000].every(Number.isFinite)){fail('Tallene er utenfor beregningsområdet.');return}
      title=t?(delta<0?'Stigning':'Fall'):'Sluttkote';answer=t?fmt(Math.abs(p))+' ‰':fmt(end)+' m'
      rows=row(delta<0?'Stigning':'Fall',fmt(Math.abs(p))+' ‰ / '+fmt(Math.abs(p)/10)+' %')+row(delta<0?'Opp':'Ned',fmt(Math.abs(delta)*1000,1)+' mm')
      svg='<svg viewBox="0 0 330 128"><defs><pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#335268"/></pattern></defs><rect width="330" height="128" fill="url(#grid)"/><path d="M14 '+x+'L316 '+y+'" stroke="#ffc251" stroke-width="5"/><g fill="white" font-size="14"><circle cx="14" cy="'+x+'" r="6"/><circle cx="316" cy="'+y+'" r="6"/><text x="6" y="'+(x-14)+'">'+fmt(k)+'</text><text x="324" text-anchor="end" y="'+(y-14)+'">'+fmt(end)+'</text><text x="165" text-anchor="middle" y="119">'+fmt(l,2)+' m</text></g></svg>'
    }else if(t===2){
      if(m&&w<b){fail('Toppbredden må være minst like stor som bunnbredden.');return}
      let area=h*(m?(b+w)/2:b)
      if(![area,area*l].every(Number.isFinite)){fail('Tallene er utenfor beregningsområdet.');return}
      title='Grøftevolum';answer=fmt(area*l)+' m³';rows=row('Tverrsnitt',fmt(area)+' m²')+row('Lengde',fmt(l,2)+' m')
    }else{
      if(m&&d>Math.min(c*10,u*1000)){fail('Røret må få plass i laget.');return}
      let pipe=m?Math.PI*(d/2000)**2*l:0,v=l*u*c/100-pipe
      if(![pipe,v,v*r].every(Number.isFinite)){fail('Tallene er utenfor beregningsområdet.');return}
      title='Nettovolum';answer=fmt(v)+' m³';rows=row('Anslått vekt',fmt(v*r,2)+' tonn')+row('Rørfradrag',fmt(pipe)+' m³')
    }
  }
  summary=title+' · '+answer
  out.innerHTML='<small>'+title.toUpperCase()+'</small><strong>'+answer+'</strong>'+svg+rows;save.disabled=false
}
function persist(arr){try{localStorage.setItem('gk2',JSON.stringify(arr));records=arr;count();return true}catch{alert('Nettleseren tillater ikke lagring.');return false}}
save.onclick=()=>{if(!save.disabled&&summary&&persist([{t,values:[...values],modes:[...modes],summary,date:new Date().toLocaleString('nb-NO')},...records])){save.textContent='✓ Lagret';save.disabled=true}}
function show(){let list=$('#list');list.textContent=records.length?'':'Ingen lagrede beregninger ennå.'
  records.forEach((item,i)=>{let line=document.createElement('article'),open=document.createElement('button'),del=document.createElement('button');open.textContent=item.summary+' · '+item.date;open.onclick=()=>{t=item.t;values=[...item.values];if(values.length<15)values[14]='';modes=[...item.modes];if(modes.length<5)modes[4]=0;laserHistory=t===4;dlg.close();render()};del.textContent='Slett';del.onclick=()=>{if(confirm('Slette beregningen?')&&persist(records.filter((_,j)=>i!==j))){show();calc()}};line.append(open,del);list.append(line)})}
$('#historyBtn').onclick=()=>{show();dlg.showModal()};render()

// LEVERANDØRBIBLIOTEK
// Legg til flere leverandører og dokumenter i listen nedenfor.
;(() => {
  const suppliers = [
    {
      name: 'Basal',
      description: 'Betongrør, kummer og overvann',
      categories: ['Betong', 'Kummer'],
      keywords: 'OV AF drenering stikkrenner prefabrikkerte rør montering',
      links: [
        ['FDV og leggeanvisninger', 'https://www.basal.no/fdv/']
      ]
    },
    {
      name: 'Pipelife',
      description: 'Plastrør, grunnavløp og vannforsyning',
      categories: ['Plast', 'Vann'],
      keywords: 'PVC PP PE overvann spillvann OV AF trykkrør',
      links: [
        ['Rørhåndboka', 'https://www.pipelife.no/rorhandboka.html'],
        ['Grunnavløpsrør – dokumentasjon', 'https://www.pipelife.no/infrastruktur/Vann-og-miljoteknikk/grunnavloepsroer.html']
      ]
    },
    {
      name: 'Wavin',
      description: 'Plastrør og VA-systemer',
      categories: ['Plast', 'Kummer', 'Vann'],
      keywords: 'PVC PP PE vann avløp overvann spillvann',
      links: [
        ['Nedlastinger og produktdokumentasjon', 'https://wavin.com/no/nb/nedlastinger']
      ]
    },
    {
      name: 'Brødrene Dahl',
      description: 'VA-produkter, ventiler og rørdeler',
      categories: ['Betong', 'Plast', 'Kummer', 'Vann'],
      keywords: 'dhal grossist vannkryss vannforsyning NRF avløp rør produktkatalog',
      links: [
        ['VA-produktkatalog – søk på produkt eller NRF', 'https://www.dahl.no/vmt']
      ]
    },
    {
      name: 'Skjæveland',
      description: 'Betongrør, Exact-rør og kummer',
      categories: ['Betong', 'Kummer'],
      keywords: 'skjeveland skjaveland OV AF overvann spillvann sirkulære ellipse montering',
      links: [
        ['FDV og dokumentasjon', 'https://www.skjeveland.no/fdv'],
        ['Leggeanvisning – sirkulære rør', 'https://www.skjeveland.no/va/sirkul%C3%A6re-r%C3%B8r-leggeanvisning'],
        ['Leggeanvisning – Exact-rør', 'https://www.skjeveland.no/va/exact-r%C3%B8r-leggeanvisning']
      ]
    }
  ];

  const categories = ['Alle', 'Betong', 'Plast', 'Kummer', 'Vann'];
  let selectedCategory = 'Alle';

  // Sammenlign søkeord uten forskjell på store og små bokstaver.
  function normalize(text) {
    return text.toLocaleLowerCase('nb-NO')
      .replace(/æ/g, 'ae')
      .replace(/ø/g, 'o')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function findSuppliers(query, category) {
    const words = normalize(query).trim().split(/\s+/).filter(Boolean);
    return suppliers.filter(supplier => {
      const searchable = normalize([
        supplier.name, supplier.description, supplier.keywords,
        ...supplier.categories, ...supplier.links.map(link => link[0])
      ].join(' '));
      return (category === 'Alle' || supplier.categories.includes(category))
        && words.every(word => searchable.includes(word));
    });
  }

  const styles = document.createElement('style');
  styles.textContent = `
    #guideButton {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin: 0 0 18px;
      padding: 15px 18px;
      border-radius: 12px;
      background: #ffbf43;
      color: #132c40;
      text-align: left;
    }
    #guideButton svg { width: 24px; height: 24px; flex-shrink: 0; }
    #guideDialog {
      width: min(640px, calc(100% - 24px));
      max-height: 86vh;
      padding: 22px;
      margin: auto;
      color: #132c40;
      overflow: auto;
    }
    #guideDialog .guide-heading {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    #guideDialog h2 { margin: 0; font-size: 25px; }
    #guideDialog .guide-close { margin: 0; flex-shrink: 0; }
    #guideDialog .guide-search { font-size: 17px; padding: 12px; }
    #guideDialog .guide-categories {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin: 14px 0 8px;
    }
    #guideDialog .guide-categories button {
      margin: 0;
      min-height: 44px;
      padding: 8px 13px;
      border: 1px solid #dae1e5;
      background: #f3f5f6;
    }
    #guideDialog .guide-categories button[aria-pressed="true"] {
      background: #ffbf43;
      border-color: #d99e31;
    }
    #guideDialog .guide-count { margin: 10px 0; }
    #guideDialog .guide-list { display: grid; gap: 12px; }
    #guideDialog .supplier-card {
      border: 1px solid #dae1e5;
      border-radius: 12px;
      background: #f9fbfc;
      padding: 14px;
    }
    #guideDialog .supplier-card h3 {
      margin: 0 0 4px;
      font-size: 19px;
    }
    #guideDialog .supplier-card p { margin: 0 0 10px; }
    #guideDialog .supplier-link {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 10px 0;
      border-top: 1px solid #dfe5e8;
      color: #183c54;
      text-decoration: none;
      line-height: 1.35;
      font-weight: 650;
    }
    #guideDialog .supplier-link:hover { text-decoration: underline; }
    #guideDialog .supplier-link span { flex-shrink: 0; }
    #guideDialog :focus-visible { outline: 3px solid #295b84; outline-offset: 2px; }
    #guideDialog .guide-note { margin-bottom: 0; }
    @media(max-width: 480px) {
      #guideDialog { padding: 16px; }
      #guideDialog h2 { font-size: 21px; }
    }
  `;
  document.head.append(styles);

  const guideButton = document.createElement('button');
  guideButton.id = 'guideButton';
  guideButton.type = 'button';
  guideButton.setAttribute('aria-haspopup', 'dialog');
  guideButton.setAttribute('aria-controls', 'guideDialog');
  guideButton.innerHTML = `
    <span>Leggeanvisninger og produktdokumentasjon</span>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
  `;
  document.querySelector('nav').after(guideButton);

  const guideDialog = document.createElement('dialog');
  guideDialog.id = 'guideDialog';
  guideDialog.setAttribute('aria-labelledby', 'guideTitle');
  guideDialog.innerHTML = `
    <div class="guide-heading">
      <h2 id="guideTitle">Leggeanvisninger</h2>
      <button type="button" class="guide-close">Lukk</button>
    </div>
    <label for="guideSearch">Søk i biblioteket</label>
    <input type="search" id="guideSearch" class="guide-search"
      placeholder="F.eks. betongrør, Skjæveland, PVC"
      autocomplete="off">
    <div class="guide-categories" aria-label="Produktkategori"></div>
    <p class="guide-count" aria-live="polite"></p>
    <div class="guide-list"></div>
    <p class="guide-note">Lenkene åpner leverandørenes nettsider i en ny fane og krever internett. Kontroller at dokumentasjonen gjelder riktig produkt og revisjon.</p>
  `;
  document.body.append(guideDialog);

  const search = guideDialog.querySelector('#guideSearch');
  const filters = guideDialog.querySelector('.guide-categories');
  const list = guideDialog.querySelector('.guide-list');
  const count = guideDialog.querySelector('.guide-count');

  function renderSuppliers() {
    const matches = findSuppliers(search.value, selectedCategory);
    count.textContent = matches.length + ' av ' + suppliers.length + ' leverandører';
    list.innerHTML = matches.map(supplier => `
      <div class="supplier-card">
        <h3>${supplier.name}</h3>
        <p>${supplier.description}</p>
        ${supplier.links.map(([title, url]) => `
          <a class="supplier-link" href="${url}" target="_blank" rel="noopener noreferrer">
            ${title} <span aria-hidden="true">↗</span>
          </a>
        `).join('')}
      </div>
    `).join('') || '<p>Ingen treff. Prøv et annet søkeord eller velg Alle.</p>';
  }

  categories.forEach(category => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = category;
    button.setAttribute('aria-pressed', String(category === 'Alle'));
    button.onclick = () => {
      selectedCategory = category;
      Array.from(filters.children).forEach(item => {
        item.setAttribute('aria-pressed', String(item.textContent === category));
      });
      renderSuppliers();
    };
    filters.append(button);
  });

  search.oninput = renderSuppliers;
  guideButton.onclick = () => {
    renderSuppliers();
    guideDialog.showModal();
    // Vis listen uten at mobiltastaturet åpnes automatisk.
    guideDialog.querySelector('.guide-close').focus();
  };
  guideDialog.querySelector('.guide-close').onclick = () => guideDialog.close();
  guideDialog.addEventListener('close', () => guideButton.focus());
  renderSuppliers();
})();
