const WORD_INTERVAL = 115;

export function bindDialogue(panel) {
  const speaker=panel.querySelector('.dialogue-speaker');
  const text=panel.querySelector('.dialogue-text');
  const announcement=panel.querySelector('.dialogue-announcement');
  const next=panel.querySelector('.dialogue-next');
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let session=null;
  const close=()=>{session=null;panel.hidden=true;announcement.textContent='';};
  function reveal(count) {
    while(session.shown<count) session.words[session.shown++].classList.add('revealed');
    const label=session.shown<session.words.length?'Показать целиком':
      session.index+1<session.lines.length?'Дальше':'Закончить';
    if(next.textContent!==label) next.textContent=label;
  }
  function showLine() {
    const line=session.lines[session.index];
    session.words=line.split(/\s+/).map(word=>{
      const span=document.createElement('span');span.textContent=word;return span;
    });
    text.replaceChildren(...session.words.flatMap((word,i)=>i?[' ',word]:[word]));
    announcement.textContent=`${session.speaker}: ${line}`;
    session.shown=0;
    session.start=performance.now();
    reveal(reducedMotion.matches?session.words.length:1);
  }
  function advance() {
    if(!session) return;
    if(session.shown<session.words.length) reveal(session.words.length);
    else if(++session.index<session.lines.length) showLine();
    else close();
  }
  next.addEventListener('click',advance);
  panel.querySelector('.dialogue-close').addEventListener('click',close);
  return {
    get open(){return !!session;},
    start(data) {
      const active=session={...data,index:0};
      speaker.textContent=data.speaker;
      panel.hidden=false;
      showLine();
      const speaking=()=>session===active&&performance.now()-active.start<(active.words.length-1)*WORD_INTERVAL+350?active.index+1:0;
      speaking.isOpen=()=>session===active;
      return speaking;
    },
    close,advance,
    update(now,x,z,available) {
      if(!session) return;
      if(!available||Math.hypot(x-session.x,z-session.z)>3.6) {close();return;}
      reveal(Math.min(session.words.length,1+Math.floor(Math.max(0,now-session.start)/WORD_INTERVAL)));
    },
  };
}
