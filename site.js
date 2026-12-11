/* buttons lean toward the cursor */
(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches||!matchMedia('(pointer:fine)').matches)return;
document.querySelectorAll('.btn').forEach(b=>{b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();
  b.classList.add('mag');b.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.25}px,${(e.clientY-r.top-r.height/2)*.35}px) scale(1.08)`});
  b.addEventListener('pointerleave',()=>{b.classList.remove('mag');b.style.transform=''})})})();
