// QA fly mode uses the existing render camera (same FOV, shaders and post).
// It never changes the player's position, ladder/lift state or collisions.
export function createDevCamera(camera, canvas, requestLock, status) {
  let active=false, dragging=false, previous, pitch=0, yaw=0;
  const keys=new Set();
  const clear=()=>{keys.clear();dragging=false;};
  const bindings=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','Space','KeyC','ShiftLeft','ShiftRight','ControlLeft','ControlRight']);
  window.addEventListener('blur',clear);
  window.addEventListener('keydown',e=>{
    if(active && bindings.has(e.code) && !e.target.closest?.('button,input,select,textarea')) {
      keys.add(e.code);
      e.preventDefault();
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('pointerdown',e=>{
    if(!active || e.button!==0) return;
    dragging=true;
    previous=[e.clientX,e.clientY];
    canvas.focus();
    requestLock();
  });
  window.addEventListener('pointerup',()=>{dragging=false;});
  window.addEventListener('pointercancel',()=>{dragging=false;});
  document.addEventListener('pointermove',e=>{
    if(!active) return;
    const locked=document.pointerLockElement===canvas;
    if(!locked && !dragging) return;
    const dx=locked?e.movementX:e.clientX-previous[0];
    const dy=locked?e.movementY:e.clientY-previous[1];
    previous=[e.clientX,e.clientY];
    yaw+=dx*.0024;
    pitch=Math.max(-1.56,Math.min(1.56,pitch+dy*.0024));
  });
  let nextStatus=0;
  return {
    get active() {return active;},
    setEnabled(value) {
      active=value;
      clear();
      if(active) {
        pitch=camera.rotation.x; yaw=camera.rotation.y; nextStatus=0;
      }
      status.hidden=!active;
    },
    clear,
    update(time,dt) {
      if(!active) return;
      const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
      const r=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
      const v=Number(keys.has('KeyE')||keys.has('Space'))-Number(keys.has('KeyQ')||keys.has('KeyC'));
      const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?18:keys.has('ControlLeft')||keys.has('ControlRight')?1.4:5)*dt/Math.max(1,Math.hypot(f,r,v));
      const sy=Math.sin(yaw),cy=Math.cos(yaw),cp=Math.cos(pitch);
      camera.position.x += (f*sy*cp+r*cy)*speed;
      camera.position.y += (v-f*Math.sin(pitch))*speed;
      camera.position.z += (f*cy*cp-r*sy)*speed;
      camera.rotation.set(pitch,yaw,0);
      if(time>=nextStatus) {
        nextStatus=time+.15;
        status.textContent=`DEV · ${[camera.position.x,camera.position.y,camera.position.z].map(x=>x.toFixed(2)).join(' / ')} м · WASD / Q–E · Shift / Ctrl · F7 — ракурс · F8 — выход`;
      }
    },
  };
}
