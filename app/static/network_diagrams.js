"use strict";
// Diagrams only consume validated JSON and Python results. Layout is schematic.
const diagrams = (() => {
  const blue='#95c9ff', orange='#ff965b', mint='#72e0c1', pale='#e9f3ff', dim='#bbcee1';
  const label=(x,y,s,c=pale,sz=14,weight=400,anchor='middle')=>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${sz}" font-weight="${weight}" fill="${c}">${s}</text>`;
  const wire=(d,c=blue,w=2)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ring=(x,y,r,c=blue,bg='none',w=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${bg}" stroke="${c}" stroke-width="${w}"/>`;
  const tower=`<g stroke-linejoin="round" fill="none" stroke-linecap="round" stroke-width="1.9" stroke="#abd7ff">
    <path d="M-21 31H21M-15 30L-4 -15 0 -34 4 -15 15 30M-21 -13L0 -24 21 -13ZM-27 3L0 -7 27 3ZM-22 3v6M22 3v6M-17 -13v6M17 -13v6"/>
    <path d="M-13 27L9 6M13 27L-9 6M-6 -12L7 3M6 -12L-7 3"/></g>`;
  const power=(x,y)=>`<g transform="translate(${x},${y})">${tower}</g>`;
  const breaker=(x,y)=>`<g transform="translate(${x} ${y})"><rect x="-12" y="-12" width="24" height="24" fill="#132941" stroke="${blue}" stroke-width="2"/>${wire('M-7-7L7 7M-7 7L7-7')}</g>`;
  const ground=(x,y)=>`<g transform="translate(${x},${y})">${wire('M-11 0H11M-7 5H7M-3 10H3',mint)}</g>`;
  function substation(net){
    const g=net.ground,t=net.transformer,delta=t.group.startsWith('YN');
    const bank=delta&&g.mode!=='isolated';
    const y=75;
    let drop='';
    if(g.mode!=='isolated'){
      const x=bank?304:261;
      const text=bank?'Earthing bank':'LV neutral';
      drop=wire(`M${x} ${bank?75:87}V136`,mint)+ground(x,136);
      if(bank)drop+=ring(x,101,10,mint,'#172f48')+wire(`M${x-4} 97h8l-8 8h8`,mint,1.3);
      if(g.mode==='impedance')drop+=`<rect x="${x-4}" y="115" width="8" height="16" stroke="${mint}" fill="#17324a" stroke-width="1.7"/>`;
      drop+=label(x-18,130,text,mint,12,400,'end');
    } else if(g.capacitance_uf){
      drop=wire('M304 75V112M294 112H314M294 118H314M304 118V136',mint)+ground(304,136)+label(286,130,'Lumped C',mint,12,400,'end');
    }
    const star=(x)=>wire(`M${x} 84v-10l-7-7m7 7 7-7`,pale);
    const tri=(x)=>wire(`M${x} 66l9 16h-18Z`,pale);
    return `<svg viewBox="0 0 474 154" role="img" aria-label="110 kV grid, transformer, 24 kV bus and outgoing feeder breaker">
      ${power(46,75)}${label(46,22,'110 kV',pale,14,700)}
      ${wire('M73 75H133M171 75H207M281 75H447')}
      ${wire('M133 75q0-14 9-14t9 14q0-14 9-14t11 14',blue)}
      ${label(150,43,'Zₛ',dim,14)}
      ${ring(230,y,22,blue)}${ring(259,y,22,orange)}
      ${delta?star(223)+tri(265):tri(223)+star(265)}
      ${label(245,22,'110/24 kV',pale,14,700)}
      ${label(245,42,t.group,orange,12)}
      ${wire('M343 47V103',orange,5)}${label(343,22,'24 kV',orange,14,700)}
      ${breaker(404,y)}${wire('M438 69l10 6-10 6')}
      ${label(413,110,'CB-F01',dim,12)}${drop}
      ${label(45,131,'Grid',dim,12)}
    </svg>`;
  }

  function feeder(net,out,fault,selected){
    // Allocate a separate column for each branch, including parallel taps.
    const taps=Array.from({length:net.segments.length+1},()=>[]);
    net.loads.forEach((load,i)=>taps[load.node].push(i));
    const points=Object.fromEntries(out.points.map(p=>[p.id,p]));
    const y=87, height=net.loads.length?274:152;
    let pos=245,content=power(38,y)+label(38,28,'24 kV',pale,14,700)+wire('M65 87H245')+
      wire('M120 68v46',orange,4)+breaker(192,y)+label(192,54,'CB-F01',dim,12);
    function mark(id,x,cy,above){
      const p=points[id],on=id===selected,current=p.amps[fault];
      const value=current===null?'—':(current/1000).toFixed(3)+' kA';
      const title=above?id:id+' · '+net.loads[Number(id.slice(1))-1].kva+' kVA';
      return `<g class="nodeMark" role="button" tabindex="0" data-point="${id}" aria-label="${id}, ${fault}, ${value}">
        <title>${id} · View calculation</title>
        <rect x="${x-50}" y="${above?cy-79:cy-12}" width="100" height="88" fill="transparent"/>
        ${on?ring(x,cy,13,orange,'#ff8b412e',1.3):''}
        ${ring(x,cy,5.5,on?orange:pale,on?orange:'#162c44')}
        ${label(x,above?cy-55:cy+52,title,on?orange:pale,14,700)}
        ${label(x,above?cy-32:cy+72,value,on?orange:mint,13)}
      </g>`;
    }
    taps.forEach((indices,n)=>{
      if(n){
        content+=wire(`M${pos} ${y}h188`)+label(pos+94,y+29,`L${n} · ${net.segments[n-1].km} km`,dim,12.5);
        pos+=188;
      }
      if(net.ar_node===n){
        const arX=pos-40;
        if(n===0){
          pos+=40;content+=wire('M245 87h40');
        }
        const ax=n===0?245:arX;
        content+=ring(ax,y,16,orange,'#293041',2.3)+label(ax,y+4,'AR',orange,11,700);
      }
      if(indices.length){
        const dx=136*(indices.length-1);
        content+=wire(`M${pos} ${y}V132h${dx}`,dim,1.7);
        indices.forEach((i,j)=>{
          const x=pos+136*j;
          const branch=net.loads[i];
          content+=wire(`M${x} 132V180`,dim,1.7)+
            `<rect x="${x-4.5}" y="144" width="9" height="19" fill="#132941" stroke="${mint}" stroke-width="1.5"/>`+
            wire(`M${x} 144v19`,mint,1)+label(x+15,158,branch.fuse,mint,12,600,'start')+
            ring(x,189,9,blue)+ring(x,201,9,blue)+mark('T'+(i+1),x,177,false);
        });
        if(dx&&n<net.segments.length)content+=wire(`M${pos} ${y}h${dx}`,blue,2);
      }
      if(!n&&indices.length)content+=ring(pos,y,3,blue,blue);
      content+=mark('N'+n,n?pos:120,y,true);
      pos+=136*Math.max(0,indices.length-1);
    });
    const w=pos+85;
    return `<svg viewBox="0 0 ${w} ${height}" style="width:100%;min-width:${w*.88}px;max-width:${w*1.15}px" role="group" aria-label="Feeder one-line diagram with selectable fault points">${content}</svg>`;
  }

  function curve(tcc){
    const pairs=tcc.lines.flat();
    function scale(index){
      const numbers=pairs.map(pair=>pair[index]);
      return [Math.floor(Math.log10(Math.min(...numbers))),Math.ceil(Math.log10(Math.max(...numbers)))];
    }
    let [xmin,xmax]=scale(0);
    if(xmin===xmax){xmin--;xmax++;}
    let [ymin,ymax]=scale(1);
    if(ymin===ymax){ymin--;ymax++;}
    const x=a=>66+400*(Math.log10(a)-xmin)/(xmax-xmin);
    const y=t=>218-194*(Math.log10(t)-ymin)/(ymax-ymin);
    const fmt=k=>k>4||k< -3?'1e'+k:String(Number((10**k).toPrecision(4)));
    let plot='';
    for(let k=xmin;k<=xmax;k+=Math.ceil((xmax-xmin)/5)){
      const at=x(10**k);
      plot+=wire(`M${at} 24V218`,'#dbe3ec',1)+label(at,236,fmt(k),'#526880',11);
    }
    for(let k=ymin;k<=ymax;k+=Math.ceil((ymax-ymin)/6)){
      const at=y(10**k);
      plot+=wire(`M66 ${at}H466`,'#dbe3ec',1)+label(54,at+4,fmt(k),'#526880',11,400,'end');
    }
    tcc.lines.forEach((list,i)=>{
      const colour=i?'#c25120':'#07796b';
      plot+=wire('M'+list.map(([a,t])=>x(a)+' '+y(t)).join('L'),colour,2.4);
      if(list.length<25)plot+=list.map(([a,t])=>ring(x(a),y(t),3,colour,colour)).join('');
    });
    return `<svg viewBox="0 0 505 270" role="img" aria-label="Logarithmic fuse characteristics">
    ${plot}${label(266,260,'Primary current (A)','#344b67',13)}
    <text transform="translate(14,122) rotate(-90)" text-anchor="middle" font-size="13" fill="#344b67">Time (s)</text></svg>`;
  }
  return {substation,feeder,curve};
})();
