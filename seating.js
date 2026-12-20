(function(){
  const guestNames=[
    'Esther Celine Sampaga','Alyzza Ann Guevarra','Felirose Nuevo',
    'Jemar Rañin','Catherine Malto','Adrian Sampaga','Patricia Marie Tungcab-Sampaga','Catherine Lao','Andong Sampaga III',
    'Cherry Mae Fuentes','Lyssa Eunice Sampaga','Jaselle Jimenez','Rosario Bernadeth Baltazar','Celyn Cortez',
    'Janella Gail Guevarra','Jerwin Guevarra','Bernard Jay Sampaga','Eriel Fredrick Abizo','Pierre Angelli Abizo',
    'Niña Eunice Abizo','Mirasol Sampaga','Jerome Guevarra','Steffany Maddison Sampaga',
    'Estilita Cruz','Steven Matthew Sampaga','Arnold Parilla','Rowena Guevarra','Joselito Guevarra',
    'Ian Gabriel Toldo','Ravenmarc Sacare','Janine Dagdag','Lorna Gotardo','Louise Alessandra Nuevo','Lucia Cortez',
    'Macon Nabong','Ginalyn Guevarra','Marc Andrew Tan','Felicidad Abizo','Elino Abizo Jr','Arcelli Adona',
    'Joshua Guevarra','Berlin Sze-Ching','Eric Ching','Spencer Sze','Rona Lim','Paul Dagdag',
    'Jefferson Tan','Maria Catherine Sango','Alaine Toldo'
  ];

  // The supplied plan is read down the left side of each table, then down the
  // right side. Seat 13 is inserted for Alaine, so plan seats 13+ shift by one.
  const originalSeats=new Map([
    ['Esther Celine Sampaga',30],['Alyzza Ann Guevarra',48],['Felirose Nuevo',44],['Jemar Rañin',10],
    ['Catherine Malto',33],['Adrian Sampaga',32],['Patricia Marie Tungcab-Sampaga',31],['Catherine Lao',28],
    ['Andong Sampaga III',27],['Cherry Mae Fuentes',12],['Lyssa Eunice Sampaga',34],['Jaselle Jimenez',16],
    ['Rosario Bernadeth Baltazar',21],['Celyn Cortez',47],['Janella Gail Guevarra',18],['Jerwin Guevarra',20],
    ['Bernard Jay Sampaga',29],['Eriel Fredrick Abizo',39],['Pierre Angelli Abizo',40],['Niña Eunice Abizo',41],
    ['Mirasol Sampaga',25],['Jerome Guevarra',15],['Steffany Maddison Sampaga',24],['Estilita Cruz',26],
    ['Steven Matthew Sampaga',36],['Arnold Parilla',35],['Rowena Guevarra',13],['Joselito Guevarra',14],
    ['Ian Gabriel Toldo',6],['Ravenmarc Sacare',11],['Janine Dagdag',22],['Lorna Gotardo',3],
    ['Louise Alessandra Nuevo',45],['Lucia Cortez',43],['Macon Nabong',42],['Ginalyn Guevarra',19],
    ['Marc Andrew Tan',7],['Felicidad Abizo',37],['Elino Abizo Jr',38],['Arcelli Adona',46],
    ['Joshua Guevarra',17],['Berlin Sze-Ching',2],['Eric Ching',8],['Spencer Sze',1],['Rona Lim',5],
    ['Paul Dagdag',23],['Jefferson Tan',9],['Maria Catherine Sango',4]
  ]);

  const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const uniqueGuests=[];
  const seen=new Set();
  guestNames.forEach(name=>{
    const key=normalize(name);
    if(seen.has(key))return;
    seen.add(key);
    const original=originalSeats.get(name);
    const seat=name==='Alaine Toldo'?13:(original?(original>=13?original+1:original):null);
    const table=!seat?null:seat<=13?'Table One':seat<=37?'Table Two':'Table Three';
    uniqueGuests.push({name,key,table,seat});
  });

  const nav=document.querySelector('nav');
  if(nav&&!nav.querySelector('a[href="#seats"]')){
    const link=document.createElement('a');
    link.href='#seats';
    link.textContent='Find seats';
    nav.append(link);
  }

  const camera=document.getElementById('venue-camera');
  const stage=document.getElementById('venue-stage');
  const form=document.getElementById('seat-form');
  const input=document.getElementById('guest-name');
  const suggestions=document.getElementById('guest-suggestions');
  const result=document.getElementById('seat-result');
  const seatAction=document.getElementById('seat-action');
  const viewAll=document.getElementById('view-all-seats');
  if(!camera||!stage||!form||!input||!suggestions||!result||!seatAction||!viewAll)return;
  const venuePanel=camera.closest('.venue-panel');
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');

  let visibleGuests=[];
  let activeSuggestion=-1;

  function closeSuggestions(){
    suggestions.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    activeSuggestion=-1;
  }

  function setActiveSuggestion(index){
    const options=[...suggestions.querySelectorAll('.guest-suggestion')];
    if(!options.length)return;
    activeSuggestion=(index+options.length)%options.length;
    options.forEach((option,optionIndex)=>{
      const active=optionIndex===activeSuggestion;
      option.classList.toggle('is-active',active);
      option.setAttribute('aria-selected',String(active));
    });
    const active=options[activeSuggestion];
    input.setAttribute('aria-activedescendant',active.id);
    active.scrollIntoView({block:'nearest'});
  }

  function renderSuggestions(){
    const query=normalize(input.value);
    visibleGuests=uniqueGuests
      .filter(guest=>!query||guest.key.includes(query))
      .sort((a,b)=>{
        const aStarts=query&&a.key.startsWith(query)?0:1;
        const bStarts=query&&b.key.startsWith(query)?0:1;
        return aStarts-bStarts||a.name.localeCompare(b.name);
      })
      .slice(0,8);
    suggestions.replaceChildren();
    activeSuggestion=-1;
    input.removeAttribute('aria-activedescendant');
    if(!visibleGuests.length){
      const empty=document.createElement('div');
      empty.className='guest-suggestion-empty';
      empty.textContent='No matching guest. Check the spelling or ask the reception team.';
      suggestions.append(empty);
    }else{
      visibleGuests.forEach((guest,index)=>{
        const option=document.createElement('button');
        option.type='button';
        option.id='guest-suggestion-'+index;
        option.className='guest-suggestion';
        option.setAttribute('role','option');
        option.setAttribute('aria-selected','false');
        option.dataset.index=index;
        option.textContent=guest.name;
        suggestions.append(option);
      });
    }
    suggestions.hidden=false;
    input.setAttribute('aria-expanded','true');
  }

  const seatElements=new Map();
  stage.querySelectorAll('.table-zone').forEach(zone=>{
    const count=+zone.dataset.count;
    const start=+zone.dataset.start;
    for(let index=0;index<count;index++){
      const number=start+index;
      const sideCount=Math.floor(count/2);
      const seat=document.createElement('span');
      let x,y;
      if(index<sideCount){
        x=count>13?30:28;
        y=count>13?18+index*25:38+index*36;
      }else if(index<sideCount*2){
        x=114;
        const row=index-sideCount;
        y=count>13?18+row*25:38+row*36;
      }else{
        x=71;
        y=count>13?316:266;
      }
      seat.className='seat-dot';
      seat.textContent=number;
      seat.style.left=x+'px';
      seat.style.top=y+'px';
      seat.setAttribute('aria-label','Seat '+String(number).padStart(2,'0')+' at '+zone.dataset.table);
      zone.append(seat);
      seatElements.set(number,seat);
    }
  });

  let target=null;

  function frame(focus){
    const width=camera.clientWidth;
    const height=camera.clientHeight;
    const stageWidth=stage.offsetWidth||580;
    const stageHeight=stage.offsetHeight||680;
    let scale,x,y;
    if(focus&&target){
      const zone=target.parentElement;
      scale=Math.min(1.1,Math.max(.92,Math.min((width-36)/zone.offsetWidth,(height-36)/zone.offsetHeight)));
      const targetX=zone.offsetLeft+zone.offsetWidth/2;
      const targetY=zone.offsetTop+zone.offsetHeight/2;
      x=width/2-targetX*scale;
      y=height/2-targetY*scale;
    }else{
      scale=Math.min((width-18)/stageWidth,(height-18)/stageHeight);
      x=(width-stageWidth*scale)/2;
      y=(height-stageHeight*scale)/2;
    }
    stage.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  }

  function clearTarget(){
    camera.classList.remove('is-found');
    if(target){
      target.classList.remove('target');
      target.querySelector('.seat-arrow')?.remove();
    }
    target=null;
  }

  function focusAssignedSeat(scrollToVenue=false){
    if(!target)return;
    camera.classList.remove('is-found');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      camera.classList.add('is-found');
      frame(true);
      if(scrollToVenue){
        venuePanel?.scrollIntoView({behavior:reducedMotion.matches?'auto':'smooth',block:'start'});
      }
    }));
  }

  function selectSeat(guest){
    clearTarget();
    target=seatElements.get(guest.seat);
    if(!target)return;
    target.classList.add('target');
    const arrow=document.createElement('span');
    const label=document.createElement('b');
    arrow.className='seat-arrow';
    label.textContent=guest.table+' · Seat '+String(guest.seat).padStart(2,'0');
    arrow.append(label);
    arrow.insertAdjacentHTML('beforeend','<svg viewBox="0 0 28 36" aria-hidden="true"><path d="M14 35C12 27 5 23 3 16C1 8 6 2 14 2s13 6 11 14c-2 7-9 11-11 19Z" fill="currentColor"/><circle cx="14" cy="13" r="4" fill="#f7f3e8"/></svg>');
    target.append(arrow);
    focusAssignedSeat();
  }

  function renderResult(guest){
    result.replaceChildren();
    result.classList.toggle('is-pending',!guest.seat);
    const heading=document.createElement('span');
    const name=document.createElement('strong');
    heading.textContent=guest.seat?'Your seat assignment':'Assignment pending';
    name.className='seat-result-name';
    name.textContent=guest.name;
    result.append(heading,name);
    if(guest.seat){
      const table=document.createElement('strong');
      const seat=document.createElement('strong');
      table.textContent=guest.table;
      seat.textContent='Seat '+String(guest.seat).padStart(2,'0');
      result.append(table,seat);
      selectSeat(guest);
    }else{
      const pending=document.createElement('strong');
      pending.textContent='Seat details coming soon';
      result.append(pending);
      clearTarget();
      frame(false);
    }
  }

  function showMessage(title,text){
    clearTarget();
    frame(false);
    result.classList.remove('is-pending');
    result.replaceChildren();
    const heading=document.createElement('span');
    const body=document.createElement('strong');
    heading.textContent=title;
    body.className='seat-result-name';
    body.textContent=text;
    result.append(heading,body);
  }

  function findGuest(){
    const query=normalize(input.value);
    if(!query){showMessage('Guest lookup','Enter your full name above.');return null;}
    let guest=uniqueGuests.find(item=>item.key===query);
    if(!guest){
      const matches=uniqueGuests.filter(item=>item.key.includes(query));
      if(matches.length===1)guest=matches[0];
      else if(matches.length>1){showMessage('More than one match','Please select your full name from the suggestions.');return null;}
    }
    if(!guest){showMessage('Name not found','Please check the spelling or ask the reception team for help.');return null;}
    input.value=guest.name;
    renderResult(guest);
    return guest;
  }

  function chooseGuest(guest){
    if(!guest)return;
    input.value=guest.name;
    closeSuggestions();
    renderResult(guest);
    input.blur();
  }

  form.addEventListener('submit',event=>{
    event.preventDefault();
    closeSuggestions();
    const guest=findGuest();
    if(guest?.seat){
      input.blur();
      focusAssignedSeat(true);
    }
  });
  input.addEventListener('focus',renderSuggestions);
  input.addEventListener('input',renderSuggestions);
  input.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'){
      event.preventDefault();
      if(suggestions.hidden)renderSuggestions();
      setActiveSuggestion(activeSuggestion+1);
    }else if(event.key==='ArrowUp'){
      event.preventDefault();
      if(suggestions.hidden)renderSuggestions();
      setActiveSuggestion(activeSuggestion-1);
    }else if(event.key==='Enter'&&activeSuggestion>=0){
      event.preventDefault();
      chooseGuest(visibleGuests[activeSuggestion]);
    }else if(event.key==='Escape'){
      closeSuggestions();
    }
  });
  input.addEventListener('blur',()=>{
    setTimeout(()=>{
      if(!form.contains(document.activeElement))closeSuggestions();
    },100);
  });
  suggestions.addEventListener('click',event=>{
    const option=event.target.closest('.guest-suggestion');
    if(!option)return;
    chooseGuest(visibleGuests[Number(option.dataset.index)]);
  });
  document.addEventListener('pointerdown',event=>{
    if(!form.contains(event.target))closeSuggestions();
  });
  viewAll.addEventListener('click',()=>{camera.classList.remove('is-found');frame(false);});
  window.addEventListener('resize',()=>frame(camera.classList.contains('is-found')));
  requestAnimationFrame(()=>frame(false));
})();
