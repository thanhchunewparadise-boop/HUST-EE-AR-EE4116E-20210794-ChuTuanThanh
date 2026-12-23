"use strict";
// A single network belongs to both tabs. Only the Python solver decides electrical values.
const networkUI = (() => {
  const offline = Boolean(window.bundledNetwork);
  const clone = value => JSON.parse(JSON.stringify(value));
  const fmt = (value, digits=3) => value==null ? '—' : Number(value).toLocaleString('en-US',
      {minimumFractionDigits:digits, maximumFractionDigits:digits});
  const short = value => value==null?'—':Number(value.toPrecision(8)).toString();
  const z = v => v ? `${fmt(v.r,4)} ${v.x<0?'−':'+'} j${fmt(Math.abs(v.x),4)}` : 'Open path';
  const names=['3P','2P','1P-G'];
  const labels=['Three-phase','Phase-to-phase','Phase-to-ground'];
  const locked=offline?'disabled':'';
  let catalog,model,answer,active=1,pane='lines',fault='3P',chosen='N2',caseName='';
  let revision=0,requestTimer,valid=false;
  let dirty=false,autoFocusPoint=false;
  const get = (path,obj=model) => path.split('.').reduce((v,k)=>v[k],obj);
  const set = (path,value) => {
    const keys=path.split('.'),key=keys.pop();
    const obj=keys.reduce((v,k)=>v[k],model);
    obj[key]=value;
  };
  const opts=(items,value)=>items.map(pair=>{
    const [key,label]=Array.isArray(pair)?pair:[pair,pair];
    return `<option value="${key}" ${key===value?'selected':''}>${label}</option>`;
  }).join('');
  function number(path,title,units='',min=0,aria=''){
    const id='n-'+path.replaceAll('.','-');
    return `<label class="nfield" for="${id}">${title?'<span>'+title+'</span>':''}<span class="inwrap">
      <input id="${id}" type="number" required inputmode="decimal" step="any" min="${min}" data-field="${path}" value="${get(path)??''}" aria-label="${aria||title} ${units}" ${locked}>
      ${units?'<span>'+units+'</span>':''}</span></label>`;
  }
  function menu(path,title,items,aria=''){
    return `<label class="nfield">${title?'<span>'+title+'</span>':''}
      <select data-field="${path}" aria-label="${aria||title}" ${locked}>${opts(items,get(path))}</select></label>`;
  }
  const nodeOptions=()=>Array.from({length:model.segments.length+1},(_,n)=>[n,'N'+n+(n===0?' · Head':'')]);
  const conductorOptions=()=>[...Object.keys(catalog.conductors),'Custom'];
  const h=(symbol,title,aside='')=>`<div class="nhead"><h2>${icon(symbol)}${title}</h2>${aside}</div>`;

  function sourceFields(){
    const mva=model.source.mode==='mva',delta=model.transformer.group.startsWith('YN');
    const iso=model.ground.mode==='isolated',neutral=model.ground.mode==='impedance';
    byId('sourceFields').innerHTML=`
      <section>${h('tower','Utility source',`<div class="seg" aria-label="Source input basis">
        <button data-mode="mva" aria-pressed="${mva}" ${locked}>S″k</button><button data-mode="xs" aria-pressed="${!mva}" ${locked}>Xₛ</button></div>`)}
        <div class="pair">
          ${number('source.value',mva?'Short-circuit power S″k':'Reactance Xₛ at 110 kV',mva?'MVA':'Ω',.000001)}
          ${number('source.xr','X/R ratio','',.001)}
        </div>
        <p class="nhelp" id="otherBasis"></p>
      </section>
      <section>${h('layers','Power transformer','<span class="voltage">110 / 24 kV</span>')}
        <div class="pair">
          ${number('transformer.mva','Rated power Sₙ','MVA',.000001)}
          ${number('transformer.uk_pct','Short-circuit voltage uₖ','%',.000001)}
          ${number('transformer.loss_kw','Load loss ΔPₖ','kW')}
          ${menu('transformer.group','Vector group',['YNd11','YNd1','Dyn11'])}
        </div>
      </section>
      <section>${h('branch','24 kV grounding')}
        ${menu('ground.mode','Neutral arrangement',[
          ['impedance',delta?'Bank · impedance grounded':'LV star · impedance grounded'],
          ['solid',delta?'Bank · solid neutral':'LV star · solid neutral'],
          ['isolated','Isolated network']])}
        <p class="nhelp">${iso?'For an isolated network, enter total phase-to-earth capacitance per phase. Leave at zero to omit 1P-G.':delta?'The delta secondary has no neutral. Enter the separate earthing bank’s Z₀ per phase, excluding the neutral.':'Enter the LV star winding’s Z₀ per phase, excluding the neutral. The HV delta blocks upstream zero sequence.'}</p>
        <div class="pair">
        ${iso?number('ground.capacitance_uf','Total C per phase','µF'):
          number('ground.r0',delta?'Bank R₀':'Winding R₀','Ω')+
          number('ground.x0',delta?'Bank X₀':'Winding X₀','Ω')}
        ${neutral?number('ground.rn','Neutral Rₙ','Ω')+number('ground.xn','Neutral Xₙ','Ω'):''}
        </div>
      </section>
      <section>${h('bolt','Fault assumptions')}
        ${number('fault_r','Fault resistance Rf','Ω')}
        <p class="nhelp">Zero gives a bolted fault. For 3P the resistance is per phase, for 2P between phases and for 1P-G from phase to earth.</p>
      </section>`;
  }

  function sourceResult(){
    const a=answer,bus=a.points[0],mva=model.source.mode==='mva';
    byId('otherBasis').textContent=(mva?'Equivalent Xₛ = '+fmt(a.source_hv.x,5)+' Ω':'Equivalent S″k = '+fmt(a.source_mva,3)+' MVA')+' at 110 kV';
    const impedance=(label,value)=>`<div><dt>${label}</dt><dd>${z(value)}${value?' Ω':''}</dd></div>`;
    const peak=Math.max(...Object.values(bus.amps));
    byId('sourceAnswer').innerHTML=`<section class="panel grid-bg equivalent">
      <div class="nhead"><h2>Substation equivalent</h2><span class="technical">50 Hz</span></div>
      ${diagrams.substation(model)}
      <dl>${impedance('Source at 24 kV',a.source_mv)}${impedance('Transformer',a.transformer)}
      ${impedance('Positive sequence Z₁',a.bus1)}${impedance('Zero sequence Z₀',a.bus0)}</dl>
      </section>
      <section class="panel busResult">
        <div class="nhead"><h2>Bus fault currents</h2><span class="voltage">N0 · RMS</span></div>
        ${names.map((type,i)=>`<div class="busAmp">
          <div><span><b>${type}</b> ${labels[i]}</span><strong>${bus.amps[type]===null?'Unavailable':fmt(bus.amps[type]/1000,3)+' kA'}</strong></div>
          <div class="ampTrack"><i style="width:${100*(bus.amps[type]||0)/peak}%"></i></div></div>`).join('')}
        <button class="textbutton" data-calc="N0">Show calculation ${icon('more')}</button>
      </section>
      <a href="#feeder" class="button primary">Open feeder &amp; loads ${icon('arrow')}</a>`;
  }

  function lineRow(s,i){
    const path='segments.'+i+'.',node=i+1;
    const used=model.loads.some(t=>t.node===node)||model.ar_node===node;
    const reason=used?'Move the devices at N'+node+' before deleting it':model.segments.length===1?'Keep at least one segment':'Remove L'+node;
    return `<tr><td><b>L${node}</b><small>N${i} → N${node}</small></td>
      <td>${menu(path+'conductor','',conductorOptions(),'L'+node+' conductor')}</td>
      <td>${number(path+'km','','',.000001,'L'+node+' length in km')}</td>
      ${['r1','x1','r0','x0'].map(k=>`<td>${number(path+k,'','',0,'L'+node+' '+k+' in ohms per km')}</td>`).join('')}
      <td><button class="trash" data-delete="${i}" title="${reason}" aria-label="${reason}" ${used||model.segments.length===1?'disabled':locked}>${icon('trash')}</button></td></tr>`;
  }
  function loadRow(load,i){
    const path='loads.'+i+'.',name='T'+(i+1);
    return `<tr><td><b>${name}</b></td>
      <td>${menu(path+'node','',nodeOptions(),name+' tap node')}</td>
      <td>${number(path+'kva','','',.000001,name+' rated kVA')}</td>
      <td id="primary-${i}" class="derived">—</td>
      <td>${number(path+'lateral.km','','',0,name+' branch length')}</td>
      <td><button class="nlink" data-lateral="${i}">${load.lateral.conductor} ${icon(offline?'info':'edit')}</button></td>
      <td>${menu(path+'fuse','',catalog.links,name+' FCO')}</td>
      <td><button class="nlink" data-curve="${i}">${icon('chart')} ${load.curve?'CSV':'t–I'}</button></td>
      <td><button class="trash" data-delete="${i}" aria-label="Remove ${name}" ${locked}>${icon('trash')}</button></td></tr>`;
  }

  function feederFields(){
    const n=model.segments.length,m=model.loads.length;
    const lines=pane==='lines',results=pane==='results';
    const headings=lines?['Segment','Conductor','L (km)','R₁','X₁','R₀','X₀','']:['Unit','Tap','kVA','Iₙ (A)','km','Branch line','FCO','Curve',''];
    const items=lines?model.segments:model.loads;
    const controls=byId('feederControls');
    controls.innerHTML=`<div class="nhead workspaceBar">
      <nav aria-label="Feeder sections" class="subviews">
      ${[['lines','Segments',n],['loads','Transformers',m],['results','Fault results',m+n+1]].map(([key,title,count])=>`<button data-pane="${key}" aria-pressed="${key===pane}">${title} <span>${count}</span></button>`).join('')}
      </nav>
      ${results?`<button class="button" id="exportResults">${icon('download')} Export CSV</button>`:`<button class="button" id="addRow" ${items.length===40?'disabled':locked}>${icon('plus')}Add ${lines?'segment':'transformer'}</button>`}
      </div>
      ${results?'<div id="resultsTable" class="derived"></div>':`
      <div class="table-wrap"><table class="editor ${lines?'wires':'taps'}">
        <thead><tr>${headings.map(s=>'<th>'+s+'</th>').join('')}</tr></thead>
        <tbody>${items.map(lines?lineRow:loadRow).join('')}</tbody>
      </table></div>
      <p class="nhelp">${lines?'Enter R₁, X₁, R₀ and X₀ in Ω/km. Editing a preset impedance switches the line to Custom. Move any devices off a node before deleting its incoming segment.':'Each 24/0.4 kV unit has its own 24 kV fused branch. Select a conductor to edit its impedances. Open t–I for S&C Positrol curves or to load a product CSV.'}</p>`}
      <div class="footControls">
        ${menu('ar_node','Recloser location',nodeOptions())}
        <p class="nhelp">The recloser precedes the taps at its node. N0 is the bus upstream of CB-F01.</p>
        <button class="textbutton" id="backSource">${icon('left')}Source settings</button>
      </div>`;
    if(valid)feederResult();
  }

  function pointFor(id){return answer.points.find(p=>p.id===id);}
  function resultRows(){
    const rows=answer.points.map(p=>{
      const zone=!p.relay_sees?'Bus':p.ar_sees?'After AR':'Before AR';
      return [`<button data-calc="${p.id}" class="nlink">${p.id} ${icon('more')}</button>`,
        p.fuse?'N'+p.node+' · '+p.fuse:zone,fmt(p.km,2),...names.map(k=>fmt(p.amps[k],1)),
        p.relay_sees?'Yes':'—',p.ar_sees?'Yes':'—'];
    });
    byId('resultsTable').innerHTML=`<div class="table-wrap">${table(
      ['Point','Connection','km','3P (A)','2P (A)','1P-G (A)','CB-F01','AR'],rows)}</div>
      <p class="nhelp">Select a point to see the equations and impedances. CB-F01 and AR indicate which devices carry fault current. T points are on the 24 kV side, just after their FCO.</p>`;
  }
  function feederResult(){
    if(!pointFor(chosen))chosen='N'+model.ar_node;
    const out=answer;
    const old=byId('lineScroll')?.scrollLeft??0;
    byId('feederMap').innerHTML=`<div class="nhead">
      <div><h2>24 kV radial feeder</h2><p>${fmt(out.length_km,2)} km main line &nbsp; · &nbsp; ${fmt(out.total_kva,1)} kVA installed</p></div>
      <div class="fselector" aria-label="Fault shown on diagram">${names.map(k=>`<button data-fault="${k}" aria-pressed="${fault===k}">${k}</button>`).join('')}</div></div>
      <div class="slScroll" id="lineScroll">${diagrams.feeder(model,out,fault,chosen)}</div>
      <div class="diagramNotes"><span>Select any point for the calculation.</span>
      <span>AR at N${model.ar_node} &nbsp; · &nbsp; Rf = ${short(model.fault_r)} Ω &nbsp; · &nbsp; RMS</span></div>`;
    const scroller=byId('lineScroll');
    scroller.scrollLeft=old;
    if(active===2&&autoFocusPoint){
      const target=scroller.querySelector('[data-point="'+chosen+'"]');
      if(target){
        const area=scroller.getBoundingClientRect(),box=target.getBoundingClientRect();
        if(box.left<area.left||box.right>area.right){
          scroller.scrollLeft+=(box.left+box.right-area.left-area.right)/2;
        }
      }
      autoFocusPoint=false;
    }
    if(pane==='loads')model.loads.forEach((t,i)=>byId('primary-'+i).textContent=fmt(pointFor('T'+(i+1)).primary_a,2));
    if(pane==='results')resultRows();
  }

  function detail(id){
    if(!valid)return;
    const p=pointFor(id),rf=short(model.fault_r);
    const base=answer,src=model.source,tr=model.transformer,g=model.ground;
    const eq=(name,expr,value)=>`<section class="eq"><h3>${name}</h3><div>${expr}</div><div>${value}</div></section>`;
    const sourceFormula=src.mode==='mva'?
      `|Zₛ| = U² / S″k = 110² / ${src.value} = ${fmt(base.source_hv.mag,5)} Ω<br>Rₛ = |Zₛ| / √(1 + (X/R)²), Xₛ = Rₛ × ${src.xr}`:
      `Rₛ = Xₛ / (X/R) = ${src.value} / ${src.xr} Ω`;
    const zero=g.mode==='isolated'?
      (g.capacitance_uf?`Z₀,bus = 1 / (j2πfCφ) = 1 / (j2π × 50 × ${g.capacitance_uf} × 10⁻⁶)`:'The isolated bus has no defined return path.'):
      `Z₀,bus = Z₀,${tr.group==='Dyn11'?'LV':'bank'} + 3Zₙ = (${g.r0} + j${g.x0}) + 3 × ${g.mode==='solid'?'0':'('+g.rn+' + j'+g.xn+')'} Ω`;
    const a=p.amps;
    chosen=id;autoFocusPoint=active===2;
    if(active===2)feederResult();
    const line=id==='N0'?'24 kV bus':(p.fuse?'24 kV terminals at '+id+' via N'+p.node:'Main-line node '+id);
    openModal('Fault calculation · '+id,`<div class="mathDetail"><p>${line} · ${fmt(p.km,3)} km · primary RMS</p>
      <details class="fold" ${id==='N0'?'open':''}><summary>Source and transformer</summary>
      ${eq('Source at 110 kV',sourceFormula,'Zₛ = '+z(base.source_hv)+' Ω')}
      ${eq('Refer to 24 kV','Z′ₛ = Zₛ (24 / 110)²',z(base.source_mv)+' Ω')}
      ${eq('Transformer',
       `|Zₜ| = (uₖ / 100) U² / Sₙ = ${tr.uk_pct}/100 × 24² / ${tr.mva} = ${fmt(base.transformer.mag,5)} Ω<br>Rₜ = (Pₖ / 1000) U² / Sₙ² = (${tr.loss_kw}/1000) × 24² / ${tr.mva}² Ω<br>Xₜ = √(|Zₜ|² − Rₜ²)`,'Zₜ = '+z(base.transformer)+' Ω')}
      ${eq('Ground return',zero,base.bus0?'Z₀,bus = '+z(base.bus0)+' Ω':'1P-G not evaluated')}
      </details>
      ${eq('Positive and negative sequences',`Z₁ = Z₂ = Z′ₛ + Zₜ + Σ z₁L<br>= (${z(base.bus1)}) + (${z(p.line1)})`,`= ${z(p.z1)} Ω`)}
      ${p.z0?eq('Zero sequence',`Z₀ = Z₀,bus + Σ z₀L<br>= (${z(base.bus0)}) + (${z(p.line0)})`,'= '+z(p.z0)+' Ω'):''}
      ${eq('3P · three-phase',`I₃ = U / (√3 |Z₁ + Rf|)<br>= 24,000 / (√3 |(${z(p.z1)}) + ${rf}|)`,'= '+fmt(a['3P'],2)+' A')}
      ${eq('2P · phase-to-phase',`I₂ = U / |Z₁ + Z₂ + Rf|<br>= 24,000 / |2 × (${z(p.z1)}) + ${rf}|`,'= '+fmt(a['2P'],2)+' A')}
      ${p.z0?eq('1P-G · phase-to-ground',`I₁G = √3 U / |Z₁ + Z₂ + Z₀ + 3Rf|<br>= √3 × 24,000 / |2 × (${z(p.z1)}) + (${z(p.z0)}) + 3 × ${rf}|`,'= '+fmt(a['1P-G'],2)+' A'):'<p>1P-G is unavailable without a specified earth path.</p>'}
      <p>All impedances are in ohms on the 24 kV side. Results use full precision before display rounding.</p></div>`);
  }

  function assumptions(){
    openModal('Model & assumptions',`<div class="about">
    <h3>Radial, single-source study</h3><p>The Python solver uses nominal 24 kV line-to-line voltage, 50 Hz, prefault voltage of 1 pu, Z₂ = Z₁ and a balanced passive network. Reported currents are initial symmetrical RMS phase magnitudes. No peak, DC offset, fault-voltage factors or equipment correction factors are applied.</p>
    <p>The examples and conductor presets are editable teaching values. Confirm conductor temperature, geometry, cable bonding and measured sequence impedances for a specific network.</p>
    <p>For YNd11 or YNd1, enter the zero-sequence impedance of an external earthing transformer. For Dyn11, enter the corresponding LV star winding value. The solver adds 3Zₙ once. In isolated mode it uses the specified lumped shunt capacitance only.</p>
    <p>Transformer kVA determines rated primary current. Static loads, LV transformer leakage, motor and DG contributions are excluded from 24 kV fault currents. Every T point is on the primary side of its transformer.</p>
    <p>Each K or T link uses separate S&C Positrol melting and clearing curves. A custom CSV overrides both. Prospective current is independent of the fuse curve.</p>
    <p>This is an educational study. Equipment selection and a full IEC 60909 study require additional data.</p></div>`);
  }

  function lateral(i){
    const branch=clone(model.loads[i].lateral);
    const fields=['r1','x1','r0','x0'];
    openModal('Branch T'+(i+1),`<form id="branchEdit" class="branchEdit">
       <label class="nfield">Conductor<select name="conductor" ${locked}>${opts(conductorOptions(),branch.conductor)}</select></label>
       <div class="pair">${fields.map((k,j)=>`<label class="nfield">${['R₁','X₁','R₀','X₀'][j]} (Ω/km)<input type="number" min="0" step="any" name="${k}" required value="${branch[k]}" ${locked}></label>`).join('')}</div>
       <p>These impedances apply only between N${model.loads[i].node} and T${i+1}. A zero-length branch uses the tap impedance directly.</p>
       <p role="alert" id="lateralError"></p>
       <button class="button primary" ${offline?'hidden':''}>Apply branch</button></form>`);
    const form=byId('branchEdit'), pick=form.elements.conductor;
    pick.onchange=()=>{
      if(pick.value!=='Custom')fields.forEach(k=>form.elements[k].value=catalog.conductors[pick.value][k]);
    };
    fields.forEach(k=>form.elements[k].oninput=()=>pick.value='Custom');
    form.onsubmit=e=>{
      e.preventDefault();
      if(offline)return;
      fields.forEach(k=>branch[k]=form.elements[k].valueAsNumber);
      branch.conductor=pick.value;
      if(branch.km && (!(branch.r1+branch.x1)||!(branch.r0+branch.x0))){
        byId('lateralError').textContent='Enter nonzero positive and zero-sequence impedances.';return;
      }
      model.loads[i].lateral=branch;
      byId('modal').close();update(true);
    };
  }

  function openCurve(i){
    if(!valid)return;
    const p=pointFor('T'+(i+1)),t=p.tcc;
    const times=names.map(k=>[k,fmt(p.amps[k],2),...t.at_fault_s[k].map(v=>v===null?'—':Number(v.toPrecision(4))+' s')]);
    openModal(p.id+' · '+p.fuse+' fuse link',`<div class="curveView">
    <div class="nhead"><h3>${t.custom?'Imported fuse characteristics':'S&C Positrol fuse link'}</h3><span class="voltage">24 kV side</span></div>
    ${diagrams.curve(t)}
    <div class="curveKey"><span>${t.labels[0]}</span><span>${t.labels[1]}</span></div>
    <p>${t.source} · Log–log interpolation in primary amperes and seconds.</p>
    ${t.lines.map((data,k)=>`<details class="fold"><summary>${t.labels[k]} samples</summary><div class="table-wrap">${table(['Current (A)','Time (s)'],data)}</div></details>`).join('')}
    <details class="fold"><summary>Reference melting band</summary><p>IEC TS 60871-3:2015, Tables 1–2. Both bounds describe melting current. The coordination chart uses the two separate curves above.</p><div class="table-wrap">${table(['Time (s)','Low (A)','High (A)'],t.band)}</div></details>
    <h3>At the branch fault</h3>
    <div class="table-wrap">${table(['Fault','Current (A)',...t.labels],times)}</div>
    <p>“—” means the point is outside the curve or lacks a return path. Times are never extrapolated.</p>
    <div class="curveImport" ${offline?'hidden':''}>
      <h3>Import manufacturer data</h3>
      <p>Use 2–500 rows of increasing primary current and non-increasing times, in amperes and seconds.</p>
      <code>current_a,min_melt_s,total_clear_s</code>
      <input type="file" id="curveFile" accept=".csv,text/csv" aria-label="Choose a fuse curve CSV">
      <div role="alert" id="curveError"></div>
      <button class="textbutton" id="curveDefault" ${t.custom?'':'hidden'}>Restore S&C data</button>
    </div></div>`);
    byId('curveDefault').onclick=()=>{model.loads[i].curve=null;byId('modal').close();update(true)};
    byId('curveFile').onchange=async e=>{
      const file=e.target.files[0];if(!file||offline)return;
      const ticket=++revision;
      try{
        if(file.size>150000)throw Error('The curve file is too large.');
        const lines=(await file.text()).trim().split(/\r?\n/);
        const keys=['current_a','min_melt_s','total_clear_s'];
        if(lines.shift().replace(/\s/g,'').toLowerCase()!==keys.join(','))throw Error('Use the header shown above.');
        const curve=lines.map((row,j)=>{
          const cells=row.split(',');
          if(cells.length!==3||cells.some(s=>!s.trim()||!Number.isFinite(Number(s))))throw Error('Check the three numbers on row '+(j+2)+'.');
          return Object.fromEntries(keys.map((key,k)=>[key,Number(cells[k])]));
        });
        if(ticket!==revision||!e.target.isConnected)return;
        const proposed=clone(model);
        proposed.loads[i].curve=curve;
        const computed=await solve(proposed);
        if(ticket!==revision||!e.target.isConnected||!byId('modal').open)return;
        model=proposed;markEdited();applyAnswer(computed);feederFields();openCurve(i);
      }catch(err){if(ticket===revision&&e.target.isConnected&&byId('curveError'))byId('curveError').textContent=err.message;}
    };
  }

  function state(text,kind=''){
    byId('netState').textContent=text;
    byId('netState').className=kind;
  }
  function setValid(ok){
    valid=ok;
    if(!ok)protectionUI.invalidateNetwork();
    byId('netBody').classList.toggle('stale',!ok);
    byId('exportNet').disabled=!ok;
    if(byId('exportResults'))byId('exportResults').disabled=!ok;
    many('[data-curve]').forEach(el=>el.disabled=!ok);
    many('[data-mode]').forEach(el=>el.disabled=!ok||offline);
    byId('netWarnings').hidden=!ok;
  }
  function showError(message){
    byId('netProblem').textContent=message;
    byId('netProblem').hidden=false;
  }
  function markEdited(){
    dirty=true;caseName='';
    byId('caseName').value='';
    byId('caseInfo').textContent='Edited network · Save JSON to keep changes';
  }
  async function solve(data){
    const r=await fetch('api/network/calculate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(r.status===422){
      const errors=(await r.json()).detail;
      const msg=errors.slice(0,3).map(err=>{
        const path=err.loc.slice(1).join('.');
        const term=path.replace(/segments\.(\d+)/g,(_,i)=>'L'+(Number(i)+1)).replace(/loads\.(\d+)/g,(_,i)=>'T'+(Number(i)+1));
        return (term?term+' · ':'')+err.msg.replace('Value error, ','');
      }).join(' / ');
      throw Error(msg);
    }
    if(!r.ok)throw Error('Could not calculate. Check the Python console and retry.');
    return r.json();
  }
  function applyAnswer(out){
    answer=out;
    byId('netProblem').hidden=true;
    setValid(true);
    sourceResult();feederResult();
    byId('netWarnings').textContent=out.warnings.join(' ');
    byId('netWarnings').hidden=!out.warnings.length;
    protectionUI.setNetwork(clone(model),catalog.settings,caseName);
    state(offline?'Solved example':'Calculated · '+out.points.length+' points','ready');
  }
  // Reject earlier responses if the user edited a field while a request was pending.
  function schedule(wait=280){
    clearTimeout(requestTimer);
    const ticket=++revision;
    setValid(false);
    byId('netProblem').hidden=true;
    byId('otherBasis').textContent='';
    state('Calculating…');
    requestTimer=setTimeout(async()=>{
      try{
        const result=await solve(model);
        if(ticket===revision)applyAnswer(result);
      }catch(err){
        if(ticket!==revision)return;
        showError(err.message);state('Check inputs','bad');
      }
    },wait);
  }
  function update(rebuild){
    markEdited();setValid(false);
    if(rebuild){sourceFields();feederFields();}
    schedule(rebuild?0:280);
  }
  function switchCase(key){
    clearTimeout(requestTimer);revision++;
    caseName=key;dirty=false;autoFocusPoint=false;model=clone(catalog.examples[key]);
    chosen='N'+model.ar_node;
    byId('caseName').value=key;
    byId('caseInfo').textContent=offline?'Python examples · Run Start_Windows.bat to edit inputs':'Illustrative inputs · Auto-calculation on';
    setValid(false);sourceFields();feederFields();
    if(offline)applyAnswer(catalog.snapshots[key]);else schedule(0);
  }

  function exportText(name,text,type){
    const file=URL.createObjectURL(new Blob([text],{type}));
    const a=document.createElement('a');a.href=file;a.download=name;
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(file),2000);
  }
  function csvResults(){
    if(!valid)return;
    const rows=[['point','tap_node','km','3P_A','2P_A','1P-G_A','R1_ohm','X1_ohm','R0_ohm','X0_ohm','fault_R_ohm','CB_F01_path','AR_path','fuse','primary_A']];
    for(const p of answer.points){
      rows.push([p.id,'N'+p.node,p.km,...names.map(k=>p.amps[k]),p.z1.r,p.z1.x,p.z0?.r,p.z0?.x,
        model.fault_r,p.relay_sees,p.ar_sees,p.fuse,p.primary_a]);
    }
    const csv=rows.map(row=>row.map(x=>typeof x==='number'?x.toFixed(6):x).join(',')).join('\r\n');
    exportText('faults_20210794.csv',csv+'\r\n','text/csv');
  }

  async function loadFile(e){
    const file=e.target.files[0];if(!file||offline)return;
    e.target.value='';
    const ticket=++revision;clearTimeout(requestTimer);
    try{
      if(file.size>8*1024*1024)throw Error('The file exceeds 8 MB.');
      const proposed=JSON.parse(await file.text());
      const result=await solve(proposed); // Never render fields from unvalidated input.
      if(ticket!==revision)return;
      if(dirty&&!confirm('Replace unsaved network edits with the selected file?')){if(!valid)schedule(0);return;}
      model=proposed;chosen='N'+model.ar_node;
      markEdited();dirty=false;byId('caseInfo').textContent='Imported study · Auto-calculation on';
      setValid(false);sourceFields();feederFields();applyAnswer(result);
    }catch(err){
      if(ticket!==revision)return;
      showError('Study not loaded. '+err.message+' The previous inputs are unchanged.');
      if(!valid)state('Check inputs','bad');
    }
  }

  function editNumber(el){
    if(offline||el.type!=='number'||!el.dataset.field)return;
    const path=el.dataset.field;
    set(path,Number.isFinite(el.valueAsNumber)?el.valueAsNumber:null);
    if(/^segments\.\d+\.[rx][01]$/.test(path)){
      const index=Number(path.split('.')[1]);
      model.segments[index].conductor='Custom';
      el.closest('tr').querySelector('select').value='Custom';
    }
    update(false);
  }
  function editChoice(el){
    if(offline||el.tagName!=='SELECT'||!el.dataset.field)return;
    const path=el.dataset.field;
    const value=(path==='ar_node'||path.endsWith('.node'))?Number(el.value):el.value;
    if(path.endsWith('.fuse')){
      const load=model.loads[Number(path.split('.')[1])];
      if(load.curve&&!confirm('Changing the fuse removes the imported curve for this branch. Continue?')){
        el.value=load.fuse;return;
      }
      load.curve=null;
    }
    set(path,value);
    if(path.endsWith('conductor')&&value!=='Custom'){
      Object.assign(model.segments[Number(path.split('.')[1])],catalog.conductors[value]);
    }
    if(path==='ar_node'){chosen='N'+value;autoFocusPoint=true;}
    if(path.endsWith('.node')){chosen='T'+(Number(path.split('.')[1])+1);autoFocusPoint=true;}
    if(path==='ground.mode'){
      // Keep valid entries when switching modes. The solver ignores inactive inputs.
      const g=model.ground;
      const inactive=value==='isolated'?['r0','x0','rn','xn']:
        value==='solid'?['rn','xn','capacitance_uf']:['capacitance_uf'];
      inactive.forEach(k=>{if(g[k]===null||g[k]<0||g[k]>1e7)g[k]=0;});
    }
    update(true);
  }
  function add(){
    if(offline)return;
    if(pane==='lines'&&model.segments.length<40){
      model.segments.push({km:1,conductor:'ACSR-95',...catalog.conductors['ACSR-95']});
      chosen='N'+model.segments.length;autoFocusPoint=true;
    }else if(pane==='loads'&&model.loads.length<40){
      model.loads.push({node:model.segments.length,kva:400,fuse:'15K',
        lateral:{km:0,conductor:'ACSR-70',...catalog.conductors['ACSR-70']}});
      chosen='T'+model.loads.length;autoFocusPoint=true;
    }
    update(true);
  }
  function remove(i){
    if(offline)return;
    if(pane==='lines'){
      const n=i+1;
      if(model.segments.length<=1||model.ar_node===n||model.loads.some(l=>l.node===n))return;
      model.segments.splice(i,1);
      if(model.ar_node>n)model.ar_node--;
      model.loads.forEach(l=>{if(l.node>n)l.node--});
    }else{
      if(model.loads[i].curve&&!confirm('Remove the branch and its imported curve?'))return;
      model.loads.splice(i,1);
    }
    chosen='N'+model.ar_node;update(true);
  }
  function click(e){
    const point=e.target.closest('[data-point]');
    if(point)return detail(point.dataset.point);
    const el=e.target.closest('button');
    if(!el||!catalog||el.disabled)return;
    const d=el.dataset;
    if(d.pane){
      pane=d.pane;feederFields();
      if(!valid)setValid(false);
    }
    if(d.fault&&valid){fault=d.fault;feederResult();}
    if(d.calc)detail(d.calc);
    if(d.mode&&model.source.mode!==d.mode&&valid&&!offline){
      model.source.value=d.mode==='xs'?answer.source_hv.x:answer.source_mva;
      model.source.mode=d.mode;update(true);
    }
    if(d.lateral!==undefined)lateral(Number(d.lateral));
    if(d.curve!==undefined)openCurve(Number(d.curve));
    if(d.delete!==undefined)remove(Number(d.delete));
    if(el.id==='addRow')add();
    if(el.id==='exportResults')csvResults();
    if(el.id==='backSource')byId('tab1').click();
  }
  function show(which){
    active=which;
    byId('network').setAttribute('aria-labelledby','tab'+which);
    byId('netSource').hidden=which!==1;byId('netFeeder').hidden=which!==2;
    byId('netTitle').textContent=which===1?'Source & substation':'Feeder & loads';
  }
  async function start(){
    byId('network').querySelector('.netActions').hidden=offline;
    byId('method').onclick=assumptions;
    byId('netRefs').onclick=()=>showSources('network');
    try{
      catalog=offline?window.bundledNetwork:await (await fetch('api/network/defaults')).json();
      const examples=Object.keys(catalog.examples);
      byId('caseName').innerHTML='<option value="" disabled>Custom study</option>'+opts(examples,examples[0]);
      byId('caseName').onchange=e=>{
        if(dirty&&!confirm('Replace unsaved edits with the selected example?')){e.target.value=caseName;return;}
        switchCase(e.target.value);
      };
      byId('netFile').onchange=loadFile;
      byId('importNet').onclick=()=>byId('netFile').click();
      byId('exportNet').onclick=()=>{
        if(!valid)return;
        exportText('network_20210794.json',JSON.stringify(model,null,2)+'\n','application/json');
        dirty=false;byId('caseInfo').textContent='Network JSON exported';
      };
      byId('recalculate').onclick=()=>schedule(0);
      const body=byId('netBody');
      body.addEventListener('input',e=>editNumber(e.target));
      body.addEventListener('change',e=>editChoice(e.target));
      body.addEventListener('click',click);
      body.addEventListener('keydown',e=>{
        if(e.target.dataset.point&&['Enter',' '].includes(e.key)){e.preventDefault();detail(e.target.dataset.point);}
      });
      switchCase(examples[0]);
    }catch(err){
      showError('Could not load the network. Start run.py and refresh. '+err.message);
      state('Unavailable','bad');
    }
  }
  function restore(data,computed){
    clearTimeout(requestTimer);revision++;
    model=clone(data);chosen='N'+model.ar_node;dirty=false;caseName='';
    byId('caseName').value='';
    byId('caseInfo').textContent='From settings JSON · Auto-calculation on';
    setValid(false);sourceFields();feederFields();applyAnswer(computed);
  }
  return {start,show,restore};
})();
