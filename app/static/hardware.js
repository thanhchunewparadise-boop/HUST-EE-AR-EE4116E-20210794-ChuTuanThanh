"use strict";
// The pins use the native 760 × 522.5 view box of the rendered equipment.
const equipment = [
  ["Insulated poles & terminals","Each phase has a pair of terminals. The solid insulation separates live parts from the metal housing. The ribs increase the distance that leakage current must travel along a wet surface."],
  ["Vacuum interrupter","A sealed chamber inside each pole contains fixed and moving contacts. As they part, metal vapour carries the arc until an AC current zero. The gap must recover its insulating strength quickly."],
  ["Magnetic actuator","A coil pulse moves an armature and linkage to open or close the three poles. A magnetic latch holds the mechanism in position between operations. The yellow handle is a manual trip device."],
  ["Sensors & controller","Current sensors send measurements to the separate ADVC cabinet. Its relays compare them with pickup settings and issue trip or close commands through the control connector shown here."]
];
const contactStates = [
  ["Closed contacts","The upper fixed contact touches the moving contact. Load current flows through metal. A sealed bellows lets the lower stem move without admitting air."],
  ["Contacts separate","A trip command drives the moving contact away. Metal vapour forms a conductive arc between the separating contacts, so current continues briefly."],
  ["AC current zero","Near a natural current zero the arc extinguishes. Vapour condenses on the surrounding shield. If dielectric strength recovers faster than the transient recovery voltage rises, the arc stays out."],
  ["Open gap","The recovered vacuum gap withstands the voltage across the contacts. The external line arc also needs time to deionize. A separate reclosing timer governs the next close."]
];
let selectedPart=0, rearView=false, cut=false, selectedStage=0;
const frontPins=[[128,140,265,136],[653,181,520,220],[642,394,452,380],[96,371,199,370]];
const rearPins=[[111,115,260,102],[646,164,496,213],[637,398,462,386]];
function setPart(n,focus=false){
 if (cut) selectedStage=n;
 else {
    selectedPart=n;
    if(n===3 && rearView) rearView=false;
 }
 const info=cut?contactStates:equipment;
 byId('overline').textContent=cut?'Current interruption':'Equipment anatomy';
 byId('componentHeading').textContent=cut?'Vacuum interrupter':'Three-phase recloser';
 byId('componentNote').textContent=cut?'Follow one pole from normal conduction to the open state. The drawing exaggerates the contact gap.':'An automatic recloser opens a feeder when it detects a fault. It can then close again to restore supply if the fault has cleared.';
 byId('parts').innerHTML=info.map(([title,desc],i)=>`<section class="part ${i===n?'selected':''}"><h3>
    <button aria-expanded="${i===n}" aria-controls="explain${i}" class="topic" data-k="${i}">
      <span>${i+1}</span>${title}${icon(i===n?'minus':'plus')}
    </button></h3><div id="explain${i}" class="explain" ${i===n?'':'hidden'}><p>${desc}</p></div></section>`).join('');
 many('.topic').forEach((button,i)=>{
    button.onclick=()=>{
       if(i!==n)return setPart(i,true);
       const active=button.getAttribute('aria-expanded')==='true';
       button.setAttribute('aria-expanded',!active);
       button.closest('.part').classList.toggle('selected',!active);
       byId('explain'+i).hidden=active;
       button.querySelector('svg').outerHTML=icon(active?'plus':'minus');
    };
    button.onkeydown=e=>{
       if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setPart((i+(e.key==='ArrowDown'?1:3))%4,true);}
    };
 });
 if(focus) many('.topic')[n].focus({preventScroll:true});
 byId('expandedCaption').innerHTML=`<b>${info[n][0]}</b> ${info[n][1]}`;
 if(cut) drawCut(n);
 else drawPins();
}
function drawPins(){
 const pts=rearView?rearPins:frontPins;
 byId('machine').src=rearView?images.rear:images.assembly;
 byId('machine').alt=(rearView?'Rear':'Front')+' view of three insulated poles on a common recloser mechanism';
 byId('flip').querySelector('span').textContent=rearView?'Front view':'Rear view';
 byId('leaders').innerHTML=pts.map(([x,y,u,v],i)=>{
    const color=i===selectedPart?'#ff8a49':'#d2e1f4';
    return `<g stroke="${color}" stroke-width="1.5" fill="none"><path d="M${x} ${y}H${u+(x>u?45:-45)}L${u} ${v}"/><circle cx="${u}" cy="${v}" r="5" fill="${color}" stroke="#162639"/><circle cx="${u}" cy="${v}" r="9" stroke-opacity=".7"/></g>`;
 }).join('');
 const el=byId('pins');
 el.innerHTML=pts.map(([x,y],i)=>`<button style="left:${x/7.6}%;top:${y/5.225}%" aria-pressed="${i===selectedPart}" aria-label="${equipment[i][0]}" title="${equipment[i][0]}">${i+1}</button>`).join('');
 [...el.children].forEach((b,i)=>b.onclick=()=>{setPart(i);el.children[i].focus({preventScroll:true})});
}
function drawCut(n){
 const offset=[0,23,41,58][n];
 many('.cut-controls button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
 const leader=(name,x,y,tx,ty)=>`<path d="M${x} ${y}H${tx+(x>tx?32:-32)}L${tx} ${ty}" stroke="#94b5d2" stroke-width="1.4" fill="none"/><circle cx="${x}" cy="${y}" r="4" fill="#ff9050"/><text text-anchor="${x>tx?'end':'start'}" fill="#e9f1fc" font-size="16.5" x="${tx+(x>tx?-7:7)}" y="${ty+5}">${name}</text>`;
 byId('bottle').innerHTML=`<svg role="img" aria-label="Vacuum bottle section, ${contactStates[n][0]}" viewBox="38 0 624 385">
  <defs>
   <linearGradient id="cu"><stop stop-color="#9e4528"/><stop offset=".31" stop-color="#ffd4a5"/><stop offset=".76" stop-color="#d87a3c"/><stop offset="1" stop-color="#873b22"/></linearGradient>
   <linearGradient id="ni"><stop stop-color="#8da4b7"/><stop offset=".3" stop-color="#e7f0fe"/><stop offset="1" stop-color="#69839e"/></linearGradient>
   <filter id="glow"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>
  <rect x="270" y="48" width="160" height="285" rx="15" fill="#0b1729" stroke="#bfd1e6" stroke-width="9"/>
  <g fill="url(#ni)"><rect x="260" y="39" width="180" height="20" rx="3"/><rect x="260" y="322" width="180" height="20" rx="3"/>
  <path d="M307 97h-16v182h17v-11h-6V108h5ZM393 97h16v182h-17v-11h6V108h-5Z"/></g>
  <g fill="url(#cu)"><rect x="333" y="7" width="34" height="133"/><rect x="311" y="135" width="78" height="24" rx="3"/>
  <g transform="translate(0,${offset})"><rect x="311" y="159" width="78" height="24" rx="3"/><rect x="333" y="182" width="34" height="${196-offset}"/></g></g>
  <g fill="url(#ni)">${Array.from({length:8},(_,i)=>`<rect x="321" y="${315-i*(13.6-offset/8)}" width="58" height="${10.4-offset/11}" rx="4"/>`).join('')}</g>
  ${n===1?'<path d="M350 159l-8 8 15 5-10 11" stroke="#50c4ff" stroke-width="12" fill="none" filter="url(#glow)"/><path d="M350 159l-8 8 15 5-10 11" stroke="white" stroke-width="3" fill="none"/>':''}
  ${leader("Fixed contact",321,145,190,106)}
  ${leader("Ceramic envelope",428,87,470,63)}
  ${leader(n===1?'Metal-vapour arc':n===0?'Contact face':'Vacuum gap',349,159+offset/2,473,151)}
  ${leader("Vapour shield",295,238,203,238)}
  ${leader("Moving contact",373,173+offset,492,254)}
  ${leader("Bellows",327,302,213,320)}
  </svg>`;
}
function chooseView(isCut){
 cut=isCut;
 byId('external').hidden=cut;
 byId('internal').hidden=!cut;
 byId('assembly').setAttribute('aria-pressed',!cut);
 byId('section').setAttribute('aria-pressed',cut);
 setPart(cut?selectedStage:selectedPart);
}
const images={assembly:byId('machine').getAttribute('src'),rear:'static/images/rear.webp'};
function initHardware(){
 byId('assembly').onclick=()=>chooseView(false);
 byId('section').onclick=()=>chooseView(true);
 byId('flip').onclick=()=>{rearView=!rearView;setPart(rearView&&selectedPart===3?0:selectedPart);};
 many('.cut-controls button').forEach((b,i)=>b.onclick=()=>setPart(i));
 byId('viewCut').onclick=()=>{chooseView(true);byId('stage').scrollIntoView({block:'center'});byId('section').focus({preventScroll:true});};
 byId('expand').onclick=()=>{
    const stage=byId('stage');
    if(byId('modal').open) return byId('modal').close();
    const home=stage.parentElement;
    openModal('Equipment viewer','');
    byId('modal').classList.add('viewer');
    byId('dialogBody').append(stage);
    byId('expand').hidden=true;
    byId('modal').addEventListener('close',()=>{
      home.prepend(stage);byId('expand').hidden=false;byId('modal').classList.remove('viewer');
      byId('expand').focus({preventScroll:true});
    },{once:true});
 };
 const blocks=[['wave','Sense current','Sensors measure each phase.'],['chip','Detect a fault','The controller checks pickup and timing.'],['bolt','Release the drive','The trip coil moves the linkage.'],['open','Interrupt current','All three poles open.']];
 byId('process').innerHTML=blocks.map(([name,action,note])=>`<div>${icon(name)}<section><h3>${action}</h3><p>${note}</p></section></div>`).join(icon('arrow'));
 setPart(0);
}
