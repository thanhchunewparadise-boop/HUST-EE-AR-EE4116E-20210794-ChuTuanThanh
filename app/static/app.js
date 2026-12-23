"use strict";
function openModal(title,html){
 stopPlayback();
 byId('dialogTitle').textContent=title;
 byId('dialogBody').innerHTML=html;
 if(!byId('modal').open)byId('modal').showModal();
 byId('dialogBody').scrollTop=0;
}
function showSources(group){
 const groups=group?[references[group]]:Object.values(references);
 openModal('References',groups.map(([title,...items])=>`<section class="sources"><h3>${title}</h3>${items.map(([ref,name,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer"><span><small>${ref}</small>${name}</span>${icon('more')}</a>`).join('')}</section>`).join('')+'<p>External publications open in a new tab and need internet access. All lesson examples work locally.</p>');
}
function quiz(i=0,score=0){
 if(i===questions.length){
  openModal('Knowledge check',`<div class="result"><h2>${score} / ${questions.length} correct</h2><p>${score===questions.length?'You identified the key timing and protection rules.':'Review the explanations in the four chapters, then try again.'}</p><button id="retry" class="button primary">Try again</button> <button id="done" class="button">Back to lesson</button></div>`);
  byId('retry').onclick=()=>quiz();byId('done').onclick=()=>byId('modal').close();return;
 }
 const [prompt,answers,correct,feedback]=questions[i];
 openModal('Knowledge check',`<div class="quiz"><small>Question ${i+1} of ${questions.length}</small><h3>${prompt}</h3>
 ${answers.map((a,n)=>`<button class="answer"><b>${'ABC'[n]}</b>${a}</button>`).join('')}
 <p id="feedback" aria-live="polite"></p><button id="nextQ" class="button primary" hidden>${i===questions.length-1?'See result':'Next question'} ${icon('arrow')}</button></div>`);
 const buttons=many('.answer');
 buttons[0].focus();
 buttons.forEach((el,k)=>el.onclick=()=>{
  buttons.forEach(b=>b.disabled=true);buttons[correct].classList.add('right');
  if(k!==correct)el.classList.add('wrong');
  byId('feedback').innerHTML=`<b>${k===correct?'Correct.':'The answer is '+ 'ABC'[correct]+'.'}</b> ${feedback}`;
  byId('nextQ').hidden=false;byId('nextQ').focus();
  byId('nextQ').onclick=()=>quiz(i+1,score+Number(k===correct));
 });
}
function drawTabs(){
 byId('tabs').innerHTML=tabs.map(([hash,symbol,title],i)=>`<a id="tab${i}" title="Tab ${i+1} · ${title}" role="tab" aria-controls="${i===0?'theory':i<=2?'network':'future'}" href="#${hash}">${icon(symbol)}${title}</a>`).join('');
 byId('lessons').innerHTML=chapters.map(([hash,label],i)=>`<a href="#${hash}"><span>0${i+1}</span>${label}</a>`).join('');
 byId('tabs').onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const n=many('[role=tab]').indexOf(document.activeElement);
    const j=e.key==='Home'?0:e.key==='End'?6:(n+(e.key==='ArrowLeft'?6:1))%7;
    const tab=byId('tab'+j);tab.focus();tab.click();
 };
}
function futurePage(index){
 const [,symbol,,milestone,name,desc,features]=tabs[index];
 const link=['','hardware','grading','logic','cycle','grading','cycle'][index];
 const label=chapters.find(c=>c[0]===link)[1];
 byId('future').setAttribute('aria-labelledby','tab'+index);
 byId('future').innerHTML=`<div class="headline"><h1>${name}</h1></div>
  <div class="panel upcoming"><div class="coming grid-bg"><div>${icon(symbol)}<div class="technical">TAB 0${index+1} &nbsp; / &nbsp; MILESTONE ${milestone}</div></div></div>
  <div><div class="eyebrow"><b></b>Planned for Milestone ${milestone}</div><h2>${tabs[index][2]}</h2>
  <p>${desc} This tab is a preview of the planned functions.</p>
  ${features.map(([t,d])=>`<section><h3>${t}</h3><p>${d}</p></section>`).join('')}
  <a class="textbutton" href="#${link}">${icon('book')} Review ${label.toLowerCase()} ${icon('arrow')}</a></div></div>`;
}
function navigate(){
 stopPlayback();
 const hash=location.hash.slice(1)||'source';
 const chapter=Math.max(chapters.findIndex(c=>c[0]===hash),0);
 const moduleIndex=Math.max(tabs.findIndex(c=>c[0]===hash),0);
 byId('theory').hidden=!!moduleIndex;
 byId('future').hidden=moduleIndex<=2;
 byId('network').hidden=!(moduleIndex===1||moduleIndex===2);
 many('[role=tab]').forEach((tab,i)=>{
    tab.setAttribute('aria-selected',moduleIndex===i);
    tab.tabIndex=moduleIndex===i?0:-1;
 });
 const shown=byId('tab'+moduleIndex);
 const bar=byId('tabs');
 bar.scrollLeft=shown.offsetLeft-bar.offsetLeft-(bar.clientWidth-shown.offsetWidth)/2;
 document.title=(moduleIndex?tabs[moduleIndex][2]:chapters[chapter][1])+' · Recloser Lab';
 if(moduleIndex>2)futurePage(moduleIndex);
 else if(moduleIndex)networkUI.show(moduleIndex);
 else {
   many('.lesson').forEach((el,i)=>el.hidden=i!==chapter);
   many('#lessons a').forEach((a,i)=>i===chapter?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
   const prev=chapters[chapter-1], next=chapters[chapter+1];
   byId('chapterFoot').innerHTML=(prev?`<a href="#${prev[0]}" class="textbutton">${icon('left')}${prev[1]}</a>`:'<span></span>')+(next?`<a href="#${next[0]}" class="button primary">${next[1]} ${icon('arrow')}</a>`:`<button class="button primary" id="finish">Knowledge check ${icon('quiz')}</button>`);
   if(!next)byId('finish').onclick=()=>quiz();
 }
 window.scrollTo(0,0);
}
function bind(){
 many('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
 drawTabs();initHardware();
 byId('modal').onclick=e=>{
    if(e.target!==byId('modal'))return;
    const r=e.target.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)byId('modal').close();
 };
 byId('close').onclick=()=>byId('modal').close();
 byId('references').onclick=()=>showSources();
 many('[data-ref]').forEach(b=>b.onclick=()=>showSources(b.dataset.ref));
 byId('about').onclick=()=>openModal('About Recloser Lab',`<div class="about"><h3>Chu Tuan Thanh · 20210794</h3><p>Hanoi University of Science and Technology<br>EE4116E · Power System Automation · 2026.1</p><p><strong>Milestone 2</strong> includes theory, the source and feeder editors, and a Python short-circuit study. Tabs 4–7 outline later work.</p><p>The reference platform is Schneider Electric PowerLogic ADVC with WSOS5 and PMSet U-Series switchgear.</p><p>This independent classroom model uses illustrative settings and cannot control equipment.</p><p>Use the arrow keys on the main tabs to switch modules. Escape closes a dialog.</p></div>`);
 byId('quiz').onclick=()=>quiz();
 // Fragment links aid browser navigation. Use pushState to avoid jumping past the toolbar.
 document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]');
    if(!a||a.classList.contains('skip')||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    if(location.hash!==a.hash)history.pushState(null,'',a.hash);
    navigate();
    if(a.closest('#chapterFoot, #future'))byId('content').focus({preventScroll:true});
 });
 window.addEventListener('popstate',navigate);
 window.addEventListener('hashchange',navigate);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayback()});
}
async function main(){
 bind();navigate();networkUI.start();
 const status=byId('status');
 try{
    if(window.bundledLessons){
        lesson=window.bundledLessons;status.classList.add('local');
        status.lastElementChild.textContent='Offline preview';
    }else{
        const response=await fetch('api/theory');
        if(!response.ok)throw Error('HTTP '+response.status);
        lesson=await response.json();
        status.classList.add('connected');status.lastElementChild.textContent='Python connected';
    }
    initCycle();initLogic();initGrading();
 }catch(error){
    status.lastElementChild.textContent='Data unavailable';
    byId('problem').hidden=false;
    byId('problem').textContent='The examples could not load. Start the Python server with run.py or open the self-contained HTML preview.';
    console.error(error);
 }
 window.scrollTo(0,0);
}
main();
