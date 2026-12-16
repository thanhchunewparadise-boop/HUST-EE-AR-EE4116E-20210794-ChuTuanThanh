"use strict";
// Time coordinates and decisions come from Python. This script controls only
// display, selection and playback. Playback never changes a protection time.
let lesson, position=0, clock=null;
const table=(headers,rows)=>`<table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
<tbody>${rows.map(row=>'<tr>'+row.map(d=>'<td>'+d+'</td>').join('')+'</tr>').join('')}</tbody></table>`;
const trace=()=>lesson.traces[byId('fault').value+'-'+byId('shots').value];
function stopPlayback(){
 clearInterval(clock);clock=null;
 byId('play').innerHTML=icon('play')+'Play sequence';
}
function showEvent(k){
 const rows=trace();
 position=Math.min(rows.length-1,Math.max(0,k));
 const current=rows[position];
 if(position===rows.length-1)stopPlayback();
 const x=i=>95+i*112;
 const y=row=>['closed','restored'].includes(row.contact)?45:123;
 const w=x(rows.length-1)+62;
 const step=(r,i)=>i?'H'+x(i)+' V'+y(r):'M68 '+y(r)+'H'+x(0);
 const label=row=>row.t.toFixed(3)+' s';
 byId('traceShot').textContent='Trip counter   '+current.count+' / '+byId('shots').value;
 byId('contact').textContent=({lockout:'Open · locked out',restored:'Closed · reset',open:'Open',closed:'Closed'})[current.contact];
 byId('contact').className=current.contact;
 byId('tracePlot').style.minWidth=w+'px';
 byId('tracePlot').innerHTML=`<svg viewBox="0 0 ${w} 184" role="img" aria-label="Recloser contacts at each event">
 <g stroke="#51617a" stroke-dasharray="3 5"><path d="M68 45H${w-20}M68 123H${w-20}"/></g>
 <g fill="#b7c8de" font-size="12"><text y="49" x="0">Closed</text><text y="127" x="0">Open</text></g>
 <path d="${rows.map(step).join('')}" fill="none" stroke="#677c92" stroke-width="3"/>
 <path d="${rows.slice(0,position+1).map(step).join('')}" fill="none" stroke="#ff8845" stroke-width="3"/>
 ${rows.map((r,i)=>`<g data-step="${i}" style="cursor:pointer" text-anchor="middle" font-size="12" fill="${i===position?'#fff':'#c8d7ed'}">
 <rect fill="transparent" x="${x(i)-52}" y="0" width="104" height="184"/>
 <text x="${x(i)}" y="16">${r.name.split(' · ')[0]}</text>
 <path stroke="#8798a8" stroke-dasharray="2 5" d="M${x(i)} 25V151"/>
 <circle cx="${x(i)}" cy="${y(r)}" r="${i===position?8:5}" stroke="${i===position?'#fff':'none'}" stroke-width="2" fill="${i<=position?'#ff8141':'#99a9ba'}"/>
 <text x="${x(i)}" y="173" class="time">${label(r)}</text></g>`).join('')}</svg>`;
 many('[data-step]').forEach(g=>g.onclick=()=>{stopPlayback();showEvent(Number(g.dataset.step))});
 const scroller=byId('tracePlot').parentElement;
 scroller.scrollLeft=x(position)*byId('tracePlot').offsetWidth/w-scroller.clientWidth/2;
 byId('eventLabel').textContent=current.name+'  /  '+label(current);
 byId('eventText').textContent=current.detail;
 byId('forward').disabled=position===rows.length-1;
 byId('back').disabled=!position;
}
function initCycle(){
 function refresh(){
   stopPlayback();showEvent(0);
   byId('traceTable').innerHTML=table(['Time','Event','Trips','Explanation'],trace().map(r=>[r.t.toFixed(3)+' s',r.name,r.count,r.detail]));
 }
 byId('play').onclick=()=>{
   if(clock)return stopPlayback();
   if(position===trace().length-1)showEvent(0);
   byId('play').innerHTML=icon('pause')+'Pause';
   clock=setInterval(()=>showEvent(position+1),1800);
 };
 byId('fault').onchange=byId('shots').onchange=refresh;
 byId('restart').onclick=refresh;
 byId('back').onclick=()=>{stopPlayback();showEvent(position-1)};
 byId('forward').onclick=()=>{stopPlayback();showEvent(position+1)};
 refresh();
}
function initLogic(){
 const choices=many('#flags input');
 const rules=['Protection trip caused opening','AR enabled and no work tag','Element permits reclosing','No HCL and shots remain','Dead time elapsed and close allowed','Issue automatic close'];
 function update(){
    const flags=choices.map(el=>Number(el.checked)).join('');
    const [i,name,text]=lesson.choices[byId('origin').value+flags];
    byId('route').innerHTML=rules.map((s,k)=>`<li class="${i>k?'passed':i===k?(i===5?'allowed':'halted'):''}">${k<i?icon('check'):k===i&&k<5?icon('x'):k===5?icon('open'):icon('down')}${s}</li>`).join('');
    byId('verdict').innerHTML=`<b>${name}</b><span>${text}</span>`;
 }
 byId('origin').onchange=update;
 choices.forEach(el=>el.onchange=update);
 byId('clearFlags').onclick=()=>{choices.forEach(c=>c.checked=false);byId('origin').selectedIndex=0;update()};
 update();
}
const series=[
 ['melt','FCO minimum melt','#c87712'],['clear','FCO total clear','#ad4164'],
 ['fast','AR fast clear','#078577'],['slow','AR slow trip','#1268c4'],['relay','Relay trip','#734cc1']
];
let saving=true;
const amperes=n=>n.toLocaleString('en-US')+' A';
const seconds=n=>Number(n).toFixed(4)+' s';
function plot(){
 const k=(Number(byId('amps').value)-160)/20;
 const ar=lesson.curves[k],dg=byId('dg').checked;
 const result=lesson.readings[k][dg?'600':'0'],fuse=result.fuse;
 byId('iout').textContent=amperes(ar.i);
 byId('philosophy').textContent=saving?'Two fast operations try to clear a temporary fault before the fuse melts. Slow shots then give a persistent branch fault time to blow the fuse.':'The recloser uses its slow curve from the first shot. The branch fuse should clear before the rest of the feeder loses supply.';
 // Map Python samples to logarithmic coordinates. No curve fitting in the browser.
 const x=i=>66+540*Math.log(i/160)/Math.log(4000/160);
 const y=t=>305-70*(Math.log10(t)+2);
 const rows=series.filter(([a])=>a!=='fast'||saving);
 const chart=`<svg viewBox="0 0 642 365" aria-label="Logarithmic time-current diagram. See operating times below." role="img">
 <g fill="#5b6c80" font-size="12">
 ${[.01,.1,1,10,100].map(t=>`<path stroke="#d5deea" d="M66 ${y(t)}H606"/><text x="55" text-anchor="end" y="${y(t)+4}">${t}</text>`).join('')}
 ${[160,200,300,400,600,800,1000,1500,2000,3000,4000].map(i=>`<path stroke="#e0e6ee" d="M${x(i)} 25V305"/><text class="${[160,300,600,1000,2000,4000].includes(i)?'major':'minor'}" text-anchor="middle" x="${x(i)}" y="325">${i}</text>`).join('')}
 <text x="15" y="165" transform="rotate(-90 15 165)" text-anchor="middle">Time (s)</text>
 <text x="333" y="352" text-anchor="middle">Current (A)</text></g>
 ${[ar.i,...(dg?[fuse.i]:[])].map((i,index)=>`<path stroke="${index?'#bd6017':'#2b374e'}" stroke-dasharray="5 4" stroke-width="1.4" d="M${x(i)} 24V305"/><text x="${x(i)}" text-anchor="${dg?(index?'start':'end'):'middle'}" y="16" font-size="12" font-weight="700" fill="#273b52">${index?'FCO':dg?'AR':'All'}</text>`).join('')}
 ${rows.map(([key,title,color])=>{
 const point=['clear','melt'].includes(key)?fuse:ar;
 return `<polyline stroke="${color}" fill="none" stroke-width="2.4" points="${lesson.curves.map(c=>x(c.i).toFixed(2)+','+y(c[key]).toFixed(2)).join(' ')}"/>
 <circle cx="${x(point.i)}" cy="${y(point[key])}" r="5" stroke="white" stroke-width="1.5" fill="${color}"><title>${title} · ${seconds(point[key])}</title></circle>`;
 }).join('')}</svg>`;
 byId('graph').innerHTML=chart;
 byId('legend').innerHTML=rows.map(([,name,c])=>`<span><b style="background:${c}"></b>${name}</span>`).join('');
 const gaps=saving?result.gaps:result.gaps.slice(1);
 drawPath(ar.i,fuse.i,dg);
 byId('gradeRead').innerHTML=`<p>Recloser and relay <b>${amperes(ar.i)}</b><br>Branch fuse <b>${amperes(fuse.i)}</b></p>`+
 gaps.map(([name,value,min,passed])=>`<div class="margin"><span>${name}<small>Required ≥ ${min.toFixed(2)} s</small></span><b class="${passed?'pass':'fail'}">${icon(passed?'check':'x')}${seconds(value)}</b></div>`).join('')+
 `<div id="summaryResult" class="${gaps.every(g=>g[3])?'pass':'fail'}">${gaps.every(g=>g[3])?'Margins met at this point':'Coordination margin lost'}</div>`;
 byId('readTimes').innerHTML=table(['Characteristic','Through-current','Time'],rows.map(([key,title])=>{
   const p=['clear','melt'].includes(key)?fuse:ar;return [title,amperes(p.i),seconds(p[key])];
 }));
 many('#policy button').forEach((el,i)=>el.setAttribute('aria-pressed',saving===(i===0)));
}
function initGrading(){
 byId('amps').oninput=byId('dg').onchange=plot;
 many('#policy button').forEach((el,i)=>el.onclick=()=>{saving=i===0;plot()});
 byId('resetPlot').onclick=()=>{saving=true;byId('dg').checked=false;byId('amps').value=800;plot()};
 plot();
}

// Single-line teaching diagram, upstream of a branch fault. Display the same
// currents that the Python examples return for the time-current chart.
function drawPath(source,fuse,dg){
 const injection=dg?'#ac4a12':'#65788f';
 byId('pathDiagram').innerHTML=`<svg viewBox="0 0 776 154" role="img" aria-label="Source through feeder relay and recloser at ${amperes(source)}, downstream fuse at ${amperes(fuse)}">
 <g fill="none" stroke="#34516e" stroke-width="2.4">
 <path d="M47 74H688 M47 47v54" stroke-linecap="round"/>
 <rect x="156" y="59" width="30" height="30" rx="2" fill="#fff"/><path d="M160 63l22 22m0-22-22 22"/>
 <circle cx="316" cy="74" r="17" fill="#fff"/><path d="M306 74h20"/>
 <rect x="537" y="64" width="37" height="20" fill="#fff"/><path d="M533 74h45"/>
 <circle cx="425" cy="74" r="4" fill="#34516e"/>
 <path d="M425 74V39" stroke="${injection}" stroke-dasharray="${dg?'none':'4 4'}"/>
 <circle cx="425" cy="24" r="15" stroke="${injection}"/>
 <path d="M415 24q5-11 10 0t10 0" stroke="${injection}"/>
 ${dg?`<path d="M420 51l5 7 5-7" stroke="${injection}"/>`:''}
 <path d="M696 51l-17 24h10l-6 23 23-30h-13Z" fill="#ff7a3b" stroke="#bb4c22" stroke-linejoin="round"/>
 </g>
 <g font-size="14.5" text-anchor="middle" fill="#2e4661" font-weight="700">
 <text x="47" y="117">24 kV</text><text x="171" y="117">CB-F01</text>
 <text x="316" y="117">Recloser</text><text x="555" y="117">FCO</text><text x="690" y="117">Branch fault</text>
 <text fill="${injection}" x="448" y="29" text-anchor="start">${dg?'DG +600 A':'DG off'}</text>
 <g font-weight="400" class="time"><text x="171" y="141">${amperes(source)}</text><text x="316" y="141">${amperes(source)}</text><text x="555" y="141">${amperes(fuse)}</text></g></g>
 </svg>`;
}
