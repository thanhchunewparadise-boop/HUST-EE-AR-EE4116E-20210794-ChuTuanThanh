"use strict";
// Python supplies curve coordinates, device times, and all grading decisions.
// These functions convert the returned points into an interactive log-log SVG.
const tccPlot=(()=>{
  const colors={melt:'#008071',clear:'#008071',fast:'#df5816',slow:'#2166b6',relay:'#7a48ae'};
  const titles={melt:'Min. melt',clear:'Total clear',fast:'AR fast clear',slow:'AR slow trip',relay:'Relay trip'};
  const label=(x,y,msg,size=12,color='#48607a',anchor='middle',weight=400)=>
    `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${msg}</text>`;
  const path=(d,stroke,w=1,dash='')=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-dasharray="${dash||'none'}" stroke-linejoin="round"/>`;
  const fmt=x=>Number(x.toPrecision(5)).toLocaleString('en-US',{maximumSignificantDigits:5});
  function draw(report,point,fault,off,compact=window.innerWidth<=680){
    const data=point.cases[fault], a=data.amps;
    const lines={...report.curves[fault==='1P-G'?'earth':'phase']};
    if(point.tcc)[lines.melt,lines.clear]=point.tcc.lines;
    const guides=report.points.filter(p=>p.id===report.ar_id||p.fuse||p===point)
      .map(p=>({id:p.id,i:p.cases[fault].amps,selected:p===point,ar:p.id===report.ar_id}))
      .filter(g=>g.i!==null).sort((p,q)=>p.i-q.i);
    const all=Object.values(lines).flat();
    const xx=all.map(v=>v[0]).concat(guides.map(g=>g.i));
    const yy=all.map(v=>v[1]);
    const lo=Math.floor(Math.log10(Math.min(10,...xx)));
    const hi=Math.ceil(Math.log10(Math.max(10000,...xx)));
    const ylo=Math.floor(Math.log10(Math.min(.01,...yy)));
    const yhi=Math.ceil(Math.log10(Math.max(1000,...(point.tcc?point.tcc.lines.flat().map(v=>v[1]):[]))));
    const L=compact?66:80,R=compact?452:824,T=62,B=compact?389:458;
    const x=i=>L+(Math.log10(i)-lo)/(hi-lo)*(R-L);
    const y=t=>B-(Math.log10(t)-ylo)/(yhi-ylo)*(B-T);
    const loc=n=>Math.round(n*100)/100;
    let grid='',paths='',pins='',dots='';
    for(let j=lo;j<=hi;j++)for(let k=1;k<(j===hi?2:10);k++){
      let at=x(k*10**j);
      grid+=path(`M${at} ${T}V${B}`,k===1?'#bccddd':'#e9eff5',k===1?1:.8);
      if(k===1 && (hi-lo<9||j===hi||(j-lo)%2===0))
        grid+=label(at,B+21,fmt(10**j),13);
    }
    for(let j=ylo;j<=yhi;j++)for(let k=1;k<(j===yhi?2:10);k++){
      let at=y(k*10**j);
      grid+=path(`M${L} ${at}H${R}`,k===1?'#bccddd':'#e9eff5',k===1?1:.8);
      if(k===1)grid+=label(L-11,at+4,fmt(10**j),13,'#48607a','end');
    }
    const times={fast:data.times?.fast?.clear,slow:data.times?.slow?.op,relay:data.times?.relay?.op,
                 melt:data.melt,clear:data.clear};
    let legend='';
    for(const key of ['melt','clear','fast','slow','relay']){
      if(!lines[key]?.length)continue;
      const dash=key==='melt'?'7 4':'',color=colors[key];
      legend+=`<button data-hidecurve="${key}" aria-pressed="${!off.has(key)}" style="--key:${color}">
       <i class="${dash?'dashed':''}"></i>${titles[key]}</button>`;
      if(off.has(key))continue;
      const d=lines[key].map(([i,t])=>loc(x(i))+' '+loc(y(t))).join('L');
      paths+=path('M'+d,color,2.65,dash);
      const t=times[key];
      if(a!=null&&t!=null){
        dots+=`<circle cx="${x(a)}" cy="${y(t)}" r="5.3" stroke="white" stroke-width="2" fill="${color}"><title>${titles[key]} · ${fmt(t)} s</title></circle>`;
      }
    }
    // Fan out close labels while preserving every guide's true logarithmic position.
    const pinsToLabel=guides.length<=(compact?6:12)?guides:guides.filter(g=>g.selected||g.ar);
    const centres=pinsToLabel.map(g=>Math.max(L+25,Math.min(R-25,x(g.i))));
    for(let i=1;i<centres.length;i++)centres[i]=Math.max(centres[i],centres[i-1]+58);
    for(let i=centres.length-1;i>=0;i--)centres[i]=Math.min(centres[i],i===centres.length-1?R-25:centres[i+1]-58);
    for(const g of [...guides].sort((m,n)=>Number(m.selected)-Number(n.selected))){
      const at=x(g.i),idx=pinsToLabel.indexOf(g),col=g.selected?'#142f51':'#8196aa';
      pins+=path(`M${at} ${T}V${B}`,col,g.selected?2:1.25,g.selected?'':'4 4');
      if(idx<0)continue;
      const px=centres[idx],caption=g.ar?'AR':g.id;
      pins+=`<g role="button" tabindex="0" style="cursor:pointer" data-probe="${g.id}" aria-label="${g.id} · ${fmt(g.i)} A">
       <title>${g.id} · ${fmt(g.i)} A</title>
       ${path(`M${px} 33L${at} ${T}`,col,1.2)}
       <rect x="${px-24}" y="8" width="48" height="25" rx="6" stroke="${col}" fill="${g.selected?col:'#f0f5fa'}"/>
       ${label(px,25,caption,13,g.selected?'white':'#354e68','middle',700)}</g>`;
    }
    const svg=`<svg id="tccSvg" xmlns="http://www.w3.org/2000/svg" font-family="Inter, Arial, sans-serif" viewBox="0 0 ${compact?484:860} ${B+63}" role="group" aria-label="Logarithmic primary current and time for ${point.id}, ${fault}">
      <rect width="100%" height="100%" y="0" fill="#fff"/>
      <defs><clipPath id="tcClip"><rect x="${L-1}" y="${T-1}" width="${R-L+2}" height="${B-T+2}"/></clipPath></defs>
      ${grid}${pins}<g clip-path="url(#tcClip)">${paths}${dots}</g>
      ${label((R+L)/2,B+52,'Primary current (A)',14,'#314661','middle',600)}
      <text transform="translate(${compact?13:19},${(B+T)/2}) rotate(-90)" text-anchor="middle" font-size="14" fill="#314661" font-weight="600">Time (s)</text></svg>`;
    return `<div class="pLegend">${legend}</div><div class="tccScroll">${svg}</div>`;
  }
  // The exported graphic carries the study, point, units and visible-series key.
  function download(report,point,fault){
    const exportRoot=document.createElement('div');
    const off=new Set(many('.pLegend button[aria-pressed="false"]').map(b=>b.dataset.hidecurve));
    exportRoot.innerHTML=draw(report,point,fault,off,false);
    const svg=exportRoot.querySelector('svg');
    svg.setAttribute('viewBox','0 -63 860 628');
    svg.setAttribute('width','1290');svg.setAttribute('height','942');
    const amps=point.cases[fault].amps;
    const title=`${fault} · ${point.id} · ${amps===null?'No path':fmt(amps)+' A'} · ${point.fuse||'Main line'} · ${report.id}`;
    svg.insertAdjacentHTML('afterbegin','<rect x="0" y="-63" width="860" height="628" fill="#fff"/>'+label(30,-34,title,17,'#162f4e','start',700));
    let offset=30;
    for(const el of many('.pLegend button[aria-pressed="true"]')){
      const key=el.dataset.hidecurve;
      svg.insertAdjacentHTML('beforeend',path(`M${offset} -10h24`,colors[key],3,key==='melt'?'6 4':'')+
        label(offset+30,-6,titles[key],13,'#233c56','start'));
      offset+=154;
    }
    svg.insertAdjacentHTML('beforeend',label(30,548,'EE4116E · 20210794   /   Log–log   /   AR at '+report.ar_id+'   /   '+(point.tcc?.source||'Feeder protection'),13,'#526a82','start'));
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
    const link=document.createElement('a');link.href=url;link.download=`TCC_${point.id}_${fault}_20210794.svg`;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return {draw,download};
})();
