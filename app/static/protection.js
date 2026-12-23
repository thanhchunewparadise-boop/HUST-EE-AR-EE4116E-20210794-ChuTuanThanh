"use strict";
const protectionUI=(()=>{
  const offline=!!window.bundledNetwork, clone=o=>JSON.parse(JSON.stringify(o));
  const keys=['50P','51P','50N','51N','SEF'];
  const desc=['Phase high set','Phase overcurrent','Earth high set','Earth overcurrent','Sensitive earth'];
  const faults=['3P','2P','1P-G'],disabled=offline?'disabled':'';
  const curves=[['SI','SI · Standard'],['VI','VI · Very inverse'],['EI','EI · Extreme'],['DT','DT · Definite']];
  const speeds=[['fast','Fast'],['slow','Slow']];
  const off=new Set();
  let active=0,networkOK=false,draft,base,answer,uploaded,example='',pending=0,timer;
  let where='T3',kind='3P',view='elements',group='fast',testing=0;
  let injection={shot:1,origin:'automatic',phase_a:800,residual_a:0};
  const fmt=(n,d=2)=>n==null?'—':Number(n).toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
  const sec=t=>t==null?'—':(Math.abs(t)<.001&&t!==0?Number(t.toPrecision(3)):fmt(t,4))+' s';
  const current=i=>i==null?'Unavailable':fmt(i,1)+' A';
  const point=()=>answer?.points.find(v=>v.id===where);
  const get=(path,data=draft)=>path.split('.').reduce((obj,k)=>obj[k],data);
  const set=(path,value,obj=draft)=>{
    const parts=path.split('.'),key=parts.pop();parts.reduce((o,k)=>o[k],obj)[key]=value;
  };
  const choices=(items,val)=>items.map(pair=>{
    const [id,name]=Array.isArray(pair)?pair:[pair,pair];
    return `<option value="${id}" ${id===val?'selected':''}>${name}</option>`;
  }).join('');
  const pick=(path,items,label,locked=false)=>`<select aria-label="${label}" data-pfield="${path}" ${disabled} ${locked?'disabled':''}>${choices(items,get(path))}</select>`;
  const numeric=(path,label,unit='',min=.0001,max=3600)=>`<span class="pNum">
    <input type="number" aria-label="${label}" inputmode="decimal" min="${min}" max="${max}" step="any" required value="${get(path)??''}" data-pfield="${path}" ${disabled}>
    ${unit?'<span>'+unit+'</span>':''}</span>`;
  const field=(path,title,units='s',min=.0001,max=3600)=>`<label class="pField">${title}${numeric(path,title,units,min,max)}</label>`;
  const toggle=(path,title)=>`<label class="pSwitch"><input type="checkbox" data-pfield="${path}" aria-label="${title}" ${get(path)?'checked':''} ${disabled}><span></span>${title}</label>`;
  const header=(symbol,title,other='')=>`<div class="nhead"><h2>${icon(symbol)}${title}</h2>${other}</div>`;
  const link=(hash,title)=>`<a class="button primary" href="#${hash}">${title} ${icon('arrow')}</a>`;
  const tag=status=>`<span class="pTag ${status==='Pass'?'ok':status==='Fail'||status==='No pickup'?'bad':'unset'}">${status}</span>`;
  const badge=(k)=>`<span class="elementCode">${k}</span>`;
  const segmented=(list,value,attr)=>`<div class="pSegment">${list.map(([k,title])=>`<button ${attr}="${k}" aria-pressed="${k===value}">${title}</button>`).join('')}</div>`;

  function elements(prefix){
    const rows=keys.slice(0,prefix==='relay'?4:5).map((key,j)=>{
      const path=prefix+'.'+key,stage=get(path),isDT=stage.curve==='DT';
      const label=desc[j]+' '+key;
      const timing=isDT?numeric(path+'.delay_s',label+' delay','s'):numeric(path+'.tms',label+' TMS','',.0001,100);
      return `<tr class="${stage.enabled?'':'unused'}">
        <td>${toggle(path+'.enabled',key)}</td><td>${desc[j]}</td>
        <td>${numeric(path+'.pickup_a',label+' pickup','A',.001,1e6)}</td>
        <td>${key.startsWith('50')?'<span class="highSet">Fixed delay</span>':pick(path+'.curve',curves,label+' curve')}</td>
        <td>${timing}</td></tr>`;
    });
    return `<div class="pTable"><table class="pStages"><thead><tr><th>Enable</th><th>Function</th><th>Pickup</th><th>Curve</th><th>TMS / delay</th></tr></thead>
       <tbody>${rows.join('')}</tbody></table></div>
       <p class="pNote">Primary amperes · SI, VI and EI use TMS. DT and high-set elements use seconds. Disabled rows retain their settings.</p>`;
  }
  function selector(){
    const options=answer.points.map(p=>[p.id,p.id+(p.fuse?' · '+p.fuse+' at N'+p.node:p.id===answer.ar_id?' · AR':' · Main line')]);
    return `<div class="pPick"><label>Fault point<select id="pPoint" aria-label="Fault point">${choices(options,where)}</select></label>
      ${segmented(faults.map(k=>[k,k]),kind,'data-pfault')}</div>`;
  }
  function sideInfo(relay){
    const p=point(),c=p.cases[kind],r=c.times?.relay;
    const light=relay?r?.element:c.times?.[group]?.element;
    let body='';
    if(!c.times)body='<p>1P-G current is unavailable. Set the ground return in Tab 2.</p>';
    else if(!relay&&!p.ar)body='<p>This point is upstream of the recloser. Select a downstream point to check AR operation.</p>';
    else{
      const t=relay?r:c.times[group];
      body=`<div class="sideList">${Object.entries(t.stages).map(([key,time])=>`<div class="${key===light?'winner':''}"><span>${key} <small>${key===light?'First trip':''}</small></span>
      <b>${!get((relay?'relay':'recloser.'+group)+'.'+key+'.enabled')?'Off':time===null?'No pickup':sec(time)}</b></div>`).join('')}</div>
      <div class="readTime"><span>Trip command<b>${sec(t.op)}</b></span><span>With opening<b>${sec(t.clear)}</b></span></div>`;
    }
    return `<div class="panel grid-bg pReadout"><div class="pReadTop"><span>${relay?'CB-F01':'AR · '+group.toUpperCase()}</span>
       <span class="lamp ${light?'on':''}">${light?'Pickup':'Idle'}</span></div>
       <div class="pCurrent">${current(c.amps)}</div><p>${kind} at ${p.id} · ${fmt(p.km)} km</p>${body}</div>`;
  }
  function relayForm(){
    return `<section class="panel pBlock">${header('shield','CB-F01 protection','<span class="voltage">24 kV · 50 Hz</span>')}
       ${elements('relay')}
       <div class="pFields">${field('margins.breaker_open_s','CB opening time')}
        ${field('margins.min_gap_s','Minimum grading gap','s',0,60)}</div>
       <div class="pTail"><button data-how class="textbutton">${icon('book')} Timing equations</button>${link('recloser','Auto recloser')}</div></section>`;
  }
  function arForm(){
    const ar=draft.recloser,seq=ar.sequence,logic=ar.logic;
    if(view==='elements')return `<section class="panel pBlock">
      ${header('sliders','Protection group',segmented(speeds,group,'data-bank'))}
      ${elements('recloser.'+group)}
      <div class="pFields">${field('margins.fast_open_s','Fast opening time')}${field('margins.slow_open_s','Slow opening time')}</div>
      <div class="pTail"><small>ADVC / WSOS5 classroom model</small><button class="button primary" data-view="sequence">Shot sequence ${icon('arrow')}</button></div></section>`;
    if(view==='sequence'){
      const shots=Array.from({length:seq.shots},(_,i)=>`<div class="pShot"><span class="shotNo">${i+1}</span>
       <label>Trip ${i+1}${pick('recloser.sequence.speeds.'+i,speeds,'Trip '+(i+1)+' profile')}</label>
       ${i===seq.shots-1?'<span class="endShot">'+icon('open')+' Lockout</span>':
         field('recloser.sequence.dead_s.'+i,'Dead time '+(i+1))}</div>`).join('');
      return `<section class="panel pBlock">${header('rotate','Reclosing sequence',toggle('recloser.logic.enabled','AR enabled'))}
        <div class="pFields first"><label class="pField">Shots to lockout ${pick('recloser.sequence.shots',[1,2,3,4],'Shots to lockout')}</label>
        ${field('recloser.sequence.reclaim_s','Reclaim time')}</div>
        <div class="pShots">${shots}</div>
        <p class="pNote">Each row starts with a protection trip. The final trip locks out. A healthy closed interval of one reclaim time resets the counter.</p>
        <div class="pTail"><small>${seq.shots} trips · ${seq.shots-1} possible recloses</small><button class="button primary" data-view="logic">Logic &amp; blocks ${icon('arrow')}</button></div></section>`;
    }
    const matrix=keys.map((key,j)=>[badge(key)+' '+desc[j],...['initiate','lockout'].map(mode=>
        `<input type="radio" aria-label="${key} ${mode}" name="map${key}" data-pfield="recloser.logic.actions.${key}" value="${mode}" ${logic.actions[key]===mode?'checked':''} ${disabled}>`)]);
    return `<section class="panel pBlock">${header('branch','Trip logic matrix',toggle('recloser.logic.enabled','AR enabled'))}
       <div class="pTable pMatrix">${table(['Protection trip','Initiate AR','Trip to lockout'],matrix)}</div>
       <h3>High current lockout</h3>
       <div class="pTable">${table(['Enable','Threshold','From shot'],['phase','neutral'].map(ch=>{
         const path='recloser.logic.'+ch;
         return [toggle(path+'.enabled',ch==='phase'?'Phase':'Neutral'),numeric(path+'.threshold_a',ch+' HCL threshold','A',.001,1e6),pick(path+'.from_shot',[1,2,3,4],ch+' HCL active shot')];
       }))}</div>
       <p class="pNote">HCL requires a protection trip and a qualifying current at or after the selected shot. A threshold alone cannot trip the switch.</p>
       <h3>Operator commands and closing blocks</h3>
       <div class="interlocks">${[['manual_lock','Lock out on manual open'],['scada_lock','Lock out on SCADA open'],['hot_line_tag','Hot Line Tag'],['low_gas','Low SF₆ pressure'],['spring_unready','Spring uncharged']].map(([k,label])=>toggle('recloser.logic.'+k,label)).join('')}</div>
       <p class="pNote">A manual or SCADA open never starts AR. Gas and spring inputs simulate generic interlocks for this exercise.</p></section>`;
  }
  function injectPanel(){
    if(offline)return '';
    const opts=Array.from({length:draft.recloser.sequence.shots},(_,i)=>i+1);
    if(!opts.includes(injection.shot))injection.shot=1;
    return `<section class="panel pBlock pTest">${header('bolt','Check a trip')}
      <div class="pFields first"><label class="pField">Origin<select data-test="origin">${choices([['automatic','Auto detect'],...keys,['manual','Manual'],['scada','SCADA']],injection.origin)}</select></label>
      <label class="pField">Shot<select data-test="shot">${choices(opts,injection.shot)}</select></label>
      ${[['phase_a','Phase (A)'],['residual_a','Residual (A)']].map(([key,title])=>`<label class="pField">${title}<input type="number" required min="0" step="any" data-test="${key}" value="${injection[key]??''}"></label>`).join('')}</div>
      <div id="pVerdict" aria-live="polite"></div>
      <p class="pNote">Auto detect runs enabled pickups. Selecting an element injects its trip into the matrix. These test values stay outside the settings file.</p></section>`;
  }
  function sequenceRead(){
    const p=point(),c=p.cases[kind];
    return `<section class="panel grid-bg pReadout"><div class="pReadTop"><span>AR · ${answer.ar_id}</span><span>${kind} at ${p.id}</span></div>
       <div class="pCurrent">${current(c.amps)}</div><p>AR response with persistent current</p>
       <div class="planView">${c.steps.map(step=>`<div><b>${step.shot}</b><span>${step.speed} · ${step.origin||'—'}</span><strong>${step.delay_s===null?step.state:'Wait '+step.delay_s+' s'}</strong></div>`).join('')}</div>
       <p>${c.steps.at(-1)?.reason||(p.ar?'Earth return unavailable.':'The fault is upstream of AR.')}</p></section>
       <p class="pNote">This checks AR alone. A fuse or the feeder breaker may interrupt the fault sooner.</p>`;
  }
  function side(){
    if(!answer||!byId('pSide'))return;
    const relay=active===3;
    byId('pSide').innerHTML=`<section class="pProbe panel">${header('bolt','Fault check')}${selector()}</section>`+
      (relay||view==='elements'?sideInfo(relay):sequenceRead())+
      (relay?'':link('coordination','View coordination'));
  }
  function timingTable(){
    const rows=answer.points.map(p=>{
      const c=p.cases[kind],t=c.times;
      return [`<button data-probe="${p.id}" class="nlink ${where===p.id?'pChosen':''}">${p.id} ${icon('more')}</button>`,
        p.fuse||'—',p.ar?'After AR':'Before AR',fmt(c.amps,1),sec(c.melt),sec(c.clear),sec(t?.fast?.clear),sec(t?.slow?.op),sec(t?.relay?.op),tag(c.status)];
    });
    return `<section class="panel pBlock pReport">${header('layers','Fault points','<span class="voltage">'+kind+' · primary RMS</span>')}
      <div class="pTable">${table(['Point','FCO','Path','Current (A)','Min. melt','Total clear','Fast clear','Slow trip','Relay trip','Grading'],rows)}</div>
      <p class="pNote">A dash indicates no applicable device, pickup, earth path or curve value. “Relay only” means there is no downstream pair to compare. Select a point for its detailed margins.</p></section>`;
  }
  function chart(){
    if(!answer||!byId('plotArea'))return;
    const p=point(),c=p.cases[kind],t=c.times;
    const times=[...(p.tcc?[['Minimum melt',c.melt],['Total clear',c.clear]]:[]),
      ...(p.ar?[['Fast clear',t?.fast?.clear,t?.fast?.element],['Slow trip',t?.slow?.op,t?.slow?.element]]:[]),
      ['Relay trip',t?.relay?.op,t?.relay?.element]];
    const q=draft.recloser.sequence;
    const inactive=['fast','slow'].filter(k=>!q.speeds.slice(0,q.shots).includes(k));
    const speedInfo=inactive.length?'The '+inactive[0]+' profile is shown for reference only. ':'';
    const note=p.tcc?'FCO '+p.fuse+' · '+p.tcc.source:'Main line · No branch fuse';
    const context=!p.ar?'Upstream of AR. Its curves are shown for reference.':p.fuse?'FCO → recloser → feeder relay':'Recloser → feeder relay';
    const checks=c.checks.map(row=>`<div class="pCheck"><div><b>${row.label}</b>${tag(row.status)}</div>
      <small>${row.formula}</small><div><strong>${sec(row.value)}</strong><span>≥ ${sec(row.limit)}</span></div></div>`).join('');
    byId('plotArea').innerHTML=`<div class="pCoordTop">${selector()}<button class="button" data-svg>${icon('download')} Save SVG</button></div>
      <div class="pColumns pChartCols"><section class="panel pBlock plotPanel">${header('chart','Time–current curves','<span class="voltage">Log–log</span>')}
      ${tccPlot.draw(answer,p,kind,off)}
      <p class="pNote">${note} · ${speedInfo}Click a legend item to hide a curve. The guides mark the AR and each transformer. ${answer.points.filter(d=>d.fuse).length>(window.innerWidth<=680?4:11)?'Use the table for individual labels.':''}</p>
      <div class="pValues">${times.map(([label,value,key])=>`<div>${label}<strong>${sec(value)}</strong><small>${key||''}</small></div>`).join('')}</div>
      </section>
      <aside class="pStack"><div class="panel grid-bg pReadout compact"><div class="pReadTop"><span>${p.id} · ${kind}</span><span>${fmt(p.km)} km</span></div>
      <div class="pCurrent">${current(c.amps)}</div><p>${context}</p></div>
      <section class="panel pBlock pMargins">${header('wave','Grading margins',tag(c.status))}
      ${checks||'<p class="pNote">'+(c.amps===null?'Define the earth path in Tab 2 to calculate 1P-G.':'Only the feeder relay is in the current path.')+'</p>'}
      ${c.checks.some(x=>x.status==='No data')?'<p class="pNote">The current is outside the fuse data. No extrapolation is used.</p>':''}
      </section></aside></div>
      ${timingTable()}`;
  }
  function render(){
    if(active<3)return;
    if(active===6){receipt();return;}
    if(!draft){byId('pBody').innerHTML='<p>Waiting for the feeder data…</p>';return;}
    const ar=active===4;
    const nav=ar?segmented([['elements','Protection'],['sequence','Shot sequence'],['logic','Logic & blocks']],view,'data-view'):'';
    if(active===5){
      byId('pBody').innerHTML=`<div id="plotArea" class="pLive"></div><section class="panel pBlock pCriteria">
       ${header('sliders','Study criteria')}<div class="pFields first">${field('margins.min_gap_s','Minimum grading gap','s',0,60)}${field('margins.fast_factor','Fast allowance k','×',1,20)}</div>
       <p class="pNote">Static checks use the profiles selected in the shot sequence. The fast reserve includes recloser opening time and the allowance above. Other gaps compare the upstream command with downstream clearing. Check the logic separately for blocked recloses.</p></section>`;
      chart();return;
    }
    byId('pBody').innerHTML=`${nav}<div class="pColumns"><div>${ar?arForm():relayForm()}</div>
      <aside class="pStack">${ar&&view==='logic'?injectPanel():''}<div class="pStack pLive" id="pSide"></div></aside></div>`;
    side();if(byId('pVerdict'))inject();
  }

  function receipt(){
    const target=byId('pBody');
    if(!uploaded){
      target.innerHTML=`<section class="panel pBlock noUpload">${icon('upload')}<h2>Waiting for settings</h2>
        <p>Use <b>Upload Settings</b> on Tab 5 to copy the feeder and both protection groups here and download the same JSON file.</p>
        ${link('recloser','Open auto recloser')}</section>`;return;
    }
    const data=uploaded.settings,ar=data.recloser,l=ar.logic,f=uploaded.feeder;
    const status=answer?.id===uploaded.id?'Matches the working settings':'Separate from the current draft';
    const blocks=[l.hot_line_tag?'Hot Line Tag':'',l.low_gas?'Low SF₆':'',l.spring_unready?'Spring uncharged':'',!l.enabled?'AR off':''].filter(Boolean);
    const stages=(title,obj)=>`<details class="fold"><summary>${title}</summary><div class="pTable">${table(
      ['Element','Enabled','Pickup','Curve','Delay / TMS'],keys.filter(k=>k in obj).map(k=>{
        const e=obj[k];return [k,e.enabled?'Yes':'Off',e.pickup_a+' A',e.curve,e.curve==='DT'?e.delay_s+' s':e.tms];
      }))}</div></details>`;
    target.innerHTML=`<div class="pColumns"><section class="panel pBlock">
      ${header('screen','Simulation inputs','<button class="button" data-again>'+icon('download')+' Save JSON</button>')}
      <p>${status}. This copy stays fixed until the next upload.</p>
      <div class="pFields"><div><small>Feeder</small><h3>${fmt(f.km)} km · ${f.loads} transformers</h3></div><div><small>Recloser</small><h3>N${data.network.ar_node} · ${ar.sequence.shots} shots</h3></div></div>
      <div class="pTable">${table(['Trip','Profile','Next action'],uploaded.plan.map(s=>[s.shot,s.speed,s.dead_s===null?'Lockout':'Wait '+s.dead_s+' s']))}</div>
      <p class="pNote">Reclaim time ${ar.sequence.reclaim_s} s · Closing blocks ${blocks.join(', ')||'none'}. The sequence above is the configured plan. A trip mapping or block can stop it early.</p>
      ${stages('CB-F01 relay',data.relay)}${stages('AR fast group',ar.fast)}${stages('AR slow group',ar.slow)}
      <details class="fold"><summary>AR logic</summary><div class="pTable">${table(['Trip','Action'],keys.map(k=>[k,l.actions[k]==='initiate'?'Initiate AR':'Trip to lockout']))}</div>
      <p>${['phase','neutral'].map(k=>k+' HCL · '+(l[k].enabled?l[k].threshold_a+' A from shot '+l[k].from_shot:'Off')).join('<br>')}</p></details>
      </section><aside class="pStack"><div class="panel grid-bg pReadout">
      <div class="pReadTop"><span>APPLIED SETTINGS</span><span class="lamp on">Loaded</span></div>
      <div class="pCurrent stamp">${uploaded.id}</div><p>settings_20210794.json</p></div>
      <section class="panel pBlock">${header('layers','Milestone 4')}<p>The switching simulation, device panels and event log are planned for the next milestone. This page confirms the settings handoff.</p>
      <p class="pNote">Keep the file to reopen this study after a refresh. Load it on Tab 5 and upload again.</p></section>${link('recloser','Return to settings')}</aside></div>`;
  }
  async function request(path,data){
    const r=await fetch('api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(!r.ok){
      const body=await r.json().catch(()=>({}));
      let msg=body.detail;
      if(Array.isArray(msg))msg=msg.slice(0,3).map(x=>x.loc.slice(1).join('.')+' · '+x.msg.replace('Value error, ','')).join(' / ');
      throw Error(msg||'Unable to calculate. Check the local Python server.');
    }
    return r.json();
  }
  function problem(message=''){
    byId('pError').textContent=message;byId('pError').hidden=!message;
  }
  function invalidate(){
    clearTimeout(timer);pending++;testing++;
    if(byId('pVerdict'))byId('pVerdict').textContent='Checking settings…';
    answer=null;byId('pApply').disabled=true;
    byId('protection').classList.add('pStale');
    byId('pMessage').hidden=true;
    problem();
    status();
  }
  function invalidateNetwork(){
    networkOK=false;
    invalidate();
  }
  function status(){
    const isSim=active===6;
    const label=!draft?'Loading feeder…':isSim?'Tab 7 · Settings handoff':
      'CB-F01  /  AR at N'+draft.network.ar_node+'  /  '+draft.network.loads.length+(draft.network.loads.length===1?' transformer':' transformers');
    byId('pContext').textContent=label+(offline?'   ·   Preview · Run Start_Windows.bat to edit':'');
    const el=byId('pStatus');
    el.className='';
    if(isSim){el.textContent=uploaded?'Applied · '+uploaded.id:'No upload';return;}
    if(!networkOK){el.textContent=draft?'Check Tabs 2–3':'Loading…';return;}
    if(!answer){el.textContent=byId('pError').hidden?'Calculating…':'Check settings';return;}
    el.className='ready';
    el.textContent=(uploaded?.id===answer.id?'Applied':uploaded?'Changed since upload':'Study')+' · '+answer.id;
  }
  function refresh(){
    if(!answer)return;
    if(!point())where=[...answer.points].reverse().find(p=>p.fuse&&p.ar)?.id||answer.ar_id;
    byId('protection').classList.remove('pStale');
    byId('pApply').disabled=false;
    status();
    if(active===5)chart();
    else if(active===6)receipt();
    else if(active===3||active===4){side();if(byId('pVerdict'))inject();}
  }
  function schedule(delay=0){
    invalidate();
    if(!networkOK){problem('Finish the network inputs in Tabs 2 and 3 before calculating protection.');return;}
    const id=pending;
    if(offline){answer=window.bundledNetwork.protection[example].analysis;refresh();return;}
    timer=setTimeout(async()=>{
      try{
        const response=await request('protection/study',draft);
        if(id!==pending)return;
        answer=response;refresh();
      }catch(err){
        if(id===pending){problem(err.message);if(byId('pVerdict'))byId('pVerdict').textContent='Correct the settings to continue.';status();}
      }
    },delay);
  }
  function setNetwork(network,defaults,key){
    base=defaults;example=key;
    if(!draft)draft=clone(base);
    draft.network=network;networkOK=true;
    schedule();
    if(active>=3)render();
  }
  async function inject(){
    const box=byId('pVerdict'),id=++testing;
    if(!box)return;
    box.textContent='Checking…';
    try{
      const result=await request('protection/logic',{recloser:draft.recloser,...injection});
      if(id!==testing||!box.isConnected)return;
      box.innerHTML=`<strong>${result.state}${result.delay_s==null?'':' · '+result.delay_s+' s'}</strong><p>${result.reason}</p>`;
    }catch(err){if(id===testing)box.textContent=err.message;}
  }
  function save(){
    const blob=new Blob([JSON.stringify(uploaded.settings,null,2)+'\n'],{type:'application/json'});
    const a=document.createElement('a');a.download='settings_20210794.json';a.href=URL.createObjectURL(blob);
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2500);
  }
  async function apply(){
    if(!answer)return;
    const id=pending;
    byId('pApply').disabled=true;problem();
    try{
      const result=offline?clone(window.bundledNetwork.protection[example].applied):await request('settings/apply',draft);
      if(id!==pending)return;
      if(result.id!==answer.id)throw Error('Study changed. Please calculate again before uploading.');
      uploaded=result;
      status();save();
      byId('pMessage').hidden=false;
      byId('pMessage').innerHTML=`${icon('check')} Settings ${result.id} loaded into Tab 7. <a href="#simulation">Review applied settings →</a>`;
      if(active===6)receipt();
    }catch(err){if(id===pending)problem(err.message);}
    finally{if(id===pending)byId('pApply').disabled=!answer;}
  }
  async function loadSettings(e){
    const file=e.target.files[0];
    if(offline||!file)return;
    e.target.value='';
    const id=pending;
    problem();byId('pMessage').hidden=true;
    byId('pLoad').disabled=true;
    try{
      if(file.size>8*1024*1024)throw Error('File exceeds 8 MB.');
      const proposed=JSON.parse(await file.text());
      if(proposed?.version!=='EE4116E-M3')throw Error('Select an EE4116E-M3 settings file. Network-only JSON belongs in Tab 2.');
      const checked=await request('protection/study',proposed);
      const net=await request('network/calculate',proposed.network);
      if(id!==pending)return;
      if(answer?.id!==checked.id&&!confirm('Replace the working network and device settings with this file? The last Tab 7 upload stays unchanged.'))return;
      draft=proposed;off.clear();group='fast';view='elements';
      networkUI.restore(proposed.network,net);
      byId('pMessage').hidden=false;
      byId('pMessage').textContent='Settings loaded for review. Use Upload Settings to apply them to Tab 7.';
    }catch(err){
      if(id===pending)problem('File not loaded. '+err.message);
    }finally{byId('pLoad').disabled=false;}
  }
  function edit(el){
    if(offline)return;
    const path=el.dataset.pfield;
    if(!path&&!el.dataset.test)return;
    const num=el.type==='number';
    const value=num?(Number.isFinite(el.valueAsNumber)?el.valueAsNumber:null):
      el.type==='checkbox'?el.checked:(path?.endsWith('.shots')||path?.endsWith('.from_shot')||el.dataset.test==='shot')?Number(el.value):el.value;
    if(el.dataset.test){injection[el.dataset.test]=value;inject();return;}
    // Do not hide a bad timing entry by changing curve or reducing the shot count.
    if((path.endsWith('.curve')||path.endsWith('.shots'))&&byId('pBody').querySelector('input[data-pfield]:invalid')){
      el.value=get(path);byId('pBody').querySelector('input[data-pfield]:invalid').reportValidity();return;
    }
    set(path,value);
    schedule(num?260:0);
    if(!num)render();
  }
  function selectPoint(id){
    if(!answer)return;
    where=id;
    if(active===5)chart();else side();
  }
  function click(e){
    const el=e.target.closest('button,[data-probe]');
    if(!el||el.disabled)return;
    const d=el.dataset;
    if(d.view){view=d.view;render();}
    if(d.bank){group=d.bank;render();}
    if(d.probe){
      selectPoint(d.probe);
      if(el.matches('.pReport button'))byId('plotArea').scrollIntoView({block:'start'});
    }
    if(d.pfault){kind=d.pfault;selectPoint(where);}
    if(d.hidecurve){
      if(off.has(d.hidecurve))off.delete(d.hidecurve);else off.add(d.hidecurve);
      chart();
    }
    if(d.svg!==undefined&&answer)tccPlot.download(answer,point(),kind);
    if(d.again!==undefined&&uploaded)save();
    if(d.how!==undefined)help();
  }
  function help(){
    openModal('Timing & assumptions',`<div class="about">
      <h3>Operating time and clearing</h3>
      <p>For M = I / Iₚ greater than 1, t = TMS · k / (Mᵅ − 1). At or below pickup there is no trip. Definite-time and high-set elements use the entered delay in seconds.</p>
      ${table(['Curve','k','α'],[['SI','0.14','0.02'],['VI','13.5','1'],['EI','80','2']])}
      <p>The earliest enabled element issues the command. Clearing adds the opening time. A residual element sees zero for 3P and 2P. For 1P-G the phase and residual elements both see the calculated primary fault current.</p>
      <h3>Read the coordination chart</h3>
      <p>The fast curve includes opening time. The slow and feeder relay curves show trip commands. At each selected fault, Python checks minimum melt minus k times fast clearing, slow trip minus total fuse clearing, and relay trip minus AR clearing. Upstream taps bypass AR.</p>
      <p>Fast reserve must be non-negative. Other margins must meet the chosen gap. The default 1.35 allowance illustrates a two-fast example. Choose a suitable factor when changing the sequence. An unverified time stays blank outside its data range.</p>
      <p>Vertical guides indicate prospective fault currents. AR at N0 uses N0+ on the outgoing side. The plot checks scheduled profiles, even if an interlock would prevent a later operation. Check actual closing permissions on Tab 5.</p>
      <p>The ADVC-inspired classroom settings, times, generic interlocks and link data support this exercise only. Upload writes to the local simulation input and downloads JSON. It has no connection to field equipment.</p></div>`);
  }
  function show(index){
    active=index;
    if(active<3)return;
    byId('protection').setAttribute('aria-labelledby','tab'+index);
    byId('pTitle').textContent=['Feeder relay','Auto recloser','Time–current coordination','Simulation'][index-3];
    byId('pLoad').hidden=byId('pReset').hidden=offline||index===6;
    byId('pApply').hidden=index===6;
    byId('pMessage').hidden=true;
    byId('pError').hidden=index===6||!byId('pError').textContent;
    if(!networkOK&&draft&&index!==6)problem('Check the network inputs in Tabs 2 and 3 before calculating protection.');
    status();render();
  }
  function start(){
    const narrow=window.matchMedia('(max-width:680px)');
    narrow.addEventListener('change',()=>{if(active===5)chart();});
    byId('pApply').onclick=apply;byId('pLoad').onclick=()=>byId('pFile').click();
    byId('pFile').onchange=loadSettings;
    byId('pHelp').onclick=help;byId('pRefs').onclick=()=>showSources('protection');
    byId('pReset').onclick=()=>{
      if(offline||!draft||!confirm('Restore the example relay, recloser and margins? The feeder and the last upload will stay unchanged.'))return;
      draft={...clone(base),network:draft.network};
      view='elements';group='fast';off.clear();schedule();render();
    };
    const body=byId('pBody');
    body.addEventListener('click',click);
    body.addEventListener('change',e=>{
      if(e.target.id==='pPoint')selectPoint(e.target.value);
      else if(e.target.type!=='number')edit(e.target);
    });
    body.addEventListener('input',e=>{if(e.target.type==='number')edit(e.target);});
    body.addEventListener('keydown',e=>{
      if(e.target.matches('g[data-probe]')&&['Enter',' '].includes(e.key)){e.preventDefault();selectPoint(e.target.dataset.probe);}
    });
  }
  return {start,show,setNetwork,invalidateNetwork};
})();
