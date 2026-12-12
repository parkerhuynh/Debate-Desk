/* ================= First launch: logo, Start button, boot sequence =================
   Shown once, on the very first launch after download, before the opening animation,
   the beta notice and the terms. index.html holds the opening animation (body.boothold)
   until app.js has loaded the data and calls pdBootGate(). Anyone who already used
   Podium (terms accepted, or the boot already seen) skips straight to the usual intro.
   Everything here runs locally: no network, no Claude. */
(function () {
  const RM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
  const LOGO = `<svg viewBox="0 0 1024 1024" aria-hidden="true"><rect x="100" y="100" width="824" height="824" rx="185" class="bt-lb"/><path d="M372 354 680 313 680 508 452 538 452 720 372 720Z M426 393 626 366 626 464 426 491Z M312 720 512 720 512 754 312 754Z" class="bt-lf" fill-rule="evenodd"/><path d="M332 320 712 270 712 304 332 354Z" class="bt-ac"/></svg>`;
  const LINES = [
    ['Mounting data folder', 'OK'],
    ['Loading flows', 'OK'],
    ['Loading research map', 'OK'],
    ['Tuning speech timers', 'OK'],
    ['Shuffling drill cards', 'OK'],
    ['Opening card search', 'OK'],
    ['Aff', 'READY'],
    ['Neg', 'READY'],
  ];
  const CSS = `
#boot{position:fixed;inset:0;z-index:1100;background:#000;color:#fff;display:grid;place-items:center;overflow:hidden;font-family:var(--mono);-webkit-font-smoothing:antialiased;transition:opacity .45s ease}
#boot.out{opacity:0;pointer-events:none}
#boot .bt-grid{position:absolute;inset:-40px;background-image:radial-gradient(rgba(255,255,255,.16) 1px,transparent 1.4px);background-size:26px 26px;opacity:0;animation:btGrid 2.4s .3s ease forwards;mask-image:radial-gradient(ellipse at center,#000 0%,transparent 70%);-webkit-mask-image:radial-gradient(ellipse at center,#000 0%,transparent 70%)}
#boot.go .bt-grid{animation:btGridGo 3.4s linear forwards}
@keyframes btGrid{to{opacity:.55}}
@keyframes btGridGo{from{opacity:.55;transform:scale(1)}to{opacity:0;transform:scale(1.5)}}
#boot .bt-stage{position:relative;display:grid;justify-items:center;padding:56px 72px 48px}
#boot .bt-stage::before,#boot .bt-stage::after{content:"";position:absolute;width:22px;height:22px;border:1px solid rgba(255,255,255,.5);opacity:0;animation:btFade .6s 1.1s ease forwards}
#boot .bt-stage::before{top:0;left:0;border-right:0;border-bottom:0}
#boot .bt-stage::after{bottom:0;right:0;border-left:0;border-top:0}
#boot .bt-logo{position:relative;width:132px;height:132px;animation:btLogo 1.1s cubic-bezier(.2,.8,.2,1) both}
#boot .bt-logo>svg:first-child{width:100%;height:100%;display:block;overflow:visible}
#boot .bt-lb{fill:#000;stroke:rgba(255,255,255,.22);stroke-width:6}
#boot .bt-lf{fill:#fff}
html[data-logo=blue] #boot .bt-lb{fill:#0a84ff}html[data-logo=blue] #boot .bt-ac{fill:#000}
#boot .bt-ac{fill:#0a84ff;animation:btAc .7s .55s cubic-bezier(.2,1.4,.4,1) both}
@keyframes btLogo{from{opacity:0;transform:scale(.6);filter:blur(14px)}to{opacity:1;transform:none;filter:none}}
@keyframes btAc{from{transform:translateY(-120px);opacity:0}to{transform:none;opacity:1}}
#boot .bt-ring{position:absolute;left:-26px;top:-26px;width:calc(100% + 52px);height:calc(100% + 52px);opacity:0;transition:opacity .4s}
#boot .bt-ring circle{fill:none;stroke:#fff;stroke-width:1.2;stroke-dasharray:2 7;transform-origin:50% 50%}
#boot .bt-ring .r2{transform:rotate(-90deg);stroke:#0a84ff;stroke-width:2;stroke-dasharray:0 600;stroke-linecap:round}
#boot h1{margin:30px 0 0;font:600 15px var(--mono);letter-spacing:.62em;text-indent:.62em;text-transform:uppercase}
#boot h1 span{display:inline-block;opacity:0;animation:btLetter .5s cubic-bezier(.2,.8,.2,1) both}
@keyframes btLetter{from{opacity:0;transform:translateY(8px);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
#boot .bt-sub{margin:10px 0 0;font-size:10.5px;letter-spacing:.3em;text-transform:uppercase;opacity:0;animation:btFadeTo .8s 1.05s ease forwards;--to:.5}
@keyframes btFade{to{opacity:1}}
@keyframes btFadeTo{to{opacity:var(--to,1)}}
#boot .bt-start{position:relative;margin-top:40px;width:230px;height:54px;border:0;border-radius:999px;background:transparent;color:#fff;font:600 13px var(--mono);letter-spacing:.42em;text-indent:.42em;text-transform:uppercase;cursor:pointer;opacity:0;animation:btFade .6s 1.35s ease forwards, btPulse 2.6s 2s ease-in-out infinite;isolation:isolate;display:flex;align-items:center;justify-content:center;gap:14px;transition:color .25s,transform .25s cubic-bezier(.2,.8,.2,1)}
#boot .bt-start::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1.5px;background:conic-gradient(from var(--a,0deg),rgba(255,255,255,.25) 0deg,#fff 50deg,#0a84ff 90deg,rgba(255,255,255,.25) 140deg,rgba(255,255,255,.25) 360deg);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:btSpin 2.8s linear infinite;z-index:-1}
#boot .bt-start::after{content:"";position:absolute;inset:0;border-radius:inherit;background:#fff;transform:scaleX(0);transition:transform .35s cubic-bezier(.2,.8,.2,1);z-index:-2}
#boot .bt-start:hover,#boot .bt-start:focus-visible{color:#000;transform:scale(1.04);outline:none}
#boot .bt-start:hover::after,#boot .bt-start:focus-visible::after{transform:scaleX(1)}
#boot .bt-start kbd{font:10px var(--mono);letter-spacing:0;text-indent:0;opacity:.55;border:1px solid currentColor;border-radius:4px;padding:1px 5px}
@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}
@keyframes btSpin{to{--a:360deg}}
@keyframes btPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,0)}50%{box-shadow:0 0 34px 2px rgba(10,132,255,.28)}}
#boot .bt-hint{position:absolute;bottom:22px;font-size:10px;letter-spacing:.24em;text-transform:uppercase;opacity:0;animation:btFadeTo .6s 2s ease forwards;--to:.35}
#boot .bt-hint.l{left:26px}#boot .bt-hint.r{right:26px}
#boot .bt-log{position:absolute;left:50%;top:calc(50% + 40px);width:min(420px,86vw);transform:translateX(-50%);margin:0;font:11.5px/1.9 var(--mono);letter-spacing:.06em;white-space:pre;text-transform:uppercase;pointer-events:none}
#boot .bt-log div{display:flex;gap:8px;opacity:0;transform:translateX(-10px);transition:opacity .18s,transform .25s cubic-bezier(.2,.8,.2,1)}
#boot .bt-log div.in{opacity:.82;transform:none}
#boot .bt-log .dots{flex:1;overflow:hidden;opacity:.3}
#boot .bt-log .dots::after{content:"................................................................................"}
#boot .bt-log .st{opacity:0;transition:opacity .12s}
#boot .bt-log .st.in{opacity:1}
#boot .bt-log .st.rd{color:#0a84ff}
#boot .bt-log .hx{opacity:.35}
#boot .bt-bar{position:absolute;left:50%;bottom:64px;width:min(420px,86vw);height:2px;transform:translateX(-50%);background:rgba(255,255,255,.14);opacity:0;transition:opacity .3s}
#boot .bt-bar i{display:block;height:100%;width:0;background:#fff;box-shadow:0 0 12px #fff}
#boot .bt-pct{position:absolute;left:50%;bottom:76px;width:min(420px,86vw);transform:translateX(-50%);display:flex;justify-content:space-between;font-size:10px;letter-spacing:.24em;opacity:0;transition:opacity .3s}
#boot .bt-scan{position:absolute;left:0;right:0;top:50%;height:2px;background:#fff;box-shadow:0 0 18px 3px rgba(255,255,255,.8),0 0 60px 10px rgba(10,132,255,.4);transform:scaleX(0);opacity:0;pointer-events:none}
#boot .bt-crt{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px);opacity:0;transition:opacity .4s}
#boot .bt-skip{position:absolute;top:18px;right:22px;background:none;border:0;color:#fff;font:10px var(--mono);letter-spacing:.24em;text-transform:uppercase;opacity:0;cursor:pointer;padding:6px}
#boot.go .bt-skip{opacity:.4}#boot .bt-skip:hover,#boot .bt-skip:focus-visible{opacity:1;outline:none;text-decoration:underline;text-underline-offset:4px}
#boot .bt-burst{position:absolute;left:50%;top:50%;width:132px;height:132px;margin:-66px 0 0 -66px;border-radius:38px;border:2px solid #fff;opacity:0;pointer-events:none}
/* Start pressed */
#boot.go .bt-start{animation:btPress .5s cubic-bezier(.7,0,.2,1) forwards}
@keyframes btPress{0%{opacity:1}30%{transform:scale(.92);opacity:1}100%{transform:scaleX(2.2) scaleY(.04);opacity:0}}
#boot.go .bt-scan{animation:btScan 1s .18s cubic-bezier(.7,0,.2,1) forwards}
@keyframes btScan{0%{transform:scaleX(0);opacity:1;top:calc(50% + 88px)}35%{transform:scaleX(1);opacity:1;top:calc(50% + 88px)}100%{transform:scaleX(1);opacity:0;top:-4px}}
#boot.go h1,#boot.go .bt-sub,#boot.go .bt-hint,#boot.go .bt-stage::before,#boot.go .bt-stage::after{animation:btGone .35s ease forwards}
@keyframes btGone{to{opacity:0;filter:blur(4px)}}
#boot.go .bt-crt{opacity:1}
#boot.go .bt-logo{animation:btUp .8s .3s cubic-bezier(.7,0,.2,1) forwards}
@keyframes btUp{from{transform:none}to{transform:translateY(-64px) scale(.72)}}
#boot.go .bt-ring{opacity:1}
#boot.go .bt-ring .r1{animation:btRot 6s linear infinite}
@keyframes btRot{to{transform:rotate(360deg)}}
#boot.go .bt-bar,#boot.go .bt-pct{opacity:1}
#boot .bt-logo.glitch svg{animation:btGlitch .22s steps(2) 1}
@keyframes btGlitch{0%{transform:translate(3px,-2px);filter:drop-shadow(-4px 0 #0a84ff) drop-shadow(4px 0 rgba(255,255,255,.7))}50%{transform:translate(-3px,1px)}100%{transform:none;filter:none}}
/* finish: everything clears, the logo settles where the opening animation starts */
#boot.done .bt-log,#boot.done .bt-bar,#boot.done .bt-pct,#boot.done .bt-ring,#boot.done .bt-crt,#boot.done .bt-skip{opacity:0;transition:opacity .3s}
#boot.done .bt-logo{animation:btHome .55s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes btHome{from{transform:translateY(-64px) scale(.72)}to{transform:translateY(var(--home,0px))}}
#boot.done .bt-burst{animation:btBurst .9s .35s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes btBurst{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(4.5)}}
#boot.done .bt-lb{stroke:rgba(255,255,255,0);transition:stroke .4s}
@media (prefers-reduced-motion: reduce){
  #boot *,#boot *::before,#boot *::after{animation:none!important;transition:none!important}
  #boot .bt-grid{opacity:.35}#boot .bt-start,#boot .bt-sub,#boot .bt-hint,#boot h1 span,#boot .bt-stage::before,#boot .bt-stage::after{opacity:1}
  #boot .bt-sub{opacity:.5}#boot .bt-hint{opacity:.35}
  #boot.go .bt-stage>*:not(.bt-logo),#boot.go .bt-hint,#boot.go .bt-stage::before,#boot.go .bt-stage::after{visibility:hidden}
  #boot.go .bt-logo{transform:translateY(-64px) scale(.72)}#boot.done .bt-logo{transform:translateY(var(--home,0px))}
  #boot .bt-log div,#boot .bt-log .st{opacity:.82;transform:none}
}
`;

  let active = null;
  function chime() {
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const ctx = new A(), t = ctx.currentTime, out = ctx.createGain();
      out.gain.value = .07; out.connect(ctx.destination);
      [[220, 0, .9], [330, .12, .8], [440, .24, 1.1], [660, .36, 1.4]].forEach(([f, d, len]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f, t + d);
        g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(1, t + d + .03); g.gain.exponentialRampToValueAtTime(.001, t + d + len);
        o.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + len + .05);
      });
      setTimeout(() => ctx.close && ctx.close(), 2500);
    } catch { }
  }

  function show(version, finish) {
    if (!document.getElementById('bootCss')) { const st = document.createElement('style'); st.id = 'bootCss'; st.textContent = CSS; document.head.appendChild(st); }
    const box = document.createElement('div');
    box.id = 'boot'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'bootH');
    const word = 'Podium'.split('').map((c, i) => `<span style="animation-delay:${.6 + i * .07}s">${c}</span>`).join('');
    box.innerHTML = `<div class="bt-grid"></div><div class="bt-crt"></div><div class="bt-scan"></div><div class="bt-burst"></div>
      <div class="bt-stage">
        <div class="bt-logo">${LOGO}<svg class="bt-ring" viewBox="0 0 184 184" aria-hidden="true"><circle class="r1" cx="92" cy="92" r="90"/><circle class="r2" cx="92" cy="92" r="90"/></svg></div>
        <h1 id="bootH" aria-label="Podium">${word}</h1>
        <p class="bt-sub">Debate, on your computer${version ? ' · v' + version : ''}</p>
        <button class="bt-start" type="button"><span>Start</span><kbd aria-hidden="true">↵</kbd></button>
      </div>
      <div class="bt-log" aria-live="polite"></div>
      <div class="bt-pct" aria-hidden="true"><span>Booting</span><span class="n">000%</span></div><div class="bt-bar" aria-hidden="true"><i></i></div>
      <button class="bt-skip" type="button" tabindex="-1">Skip ›</button>
      <div class="bt-hint l" aria-hidden="true">Podium${version ? ' ' + version : ''} · first launch</div><div class="bt-hint r" aria-hidden="true">Press Enter</div>`;
    document.body.appendChild(box);
    const $b = s => box.querySelector(s);
    const start = $b('.bt-start'), log = $b('.bt-log'), bar = $b('.bt-bar i'), pct = $b('.bt-pct .n'), ring = $b('.r2'), logo = $b('.bt-logo'), skip = $b('.bt-skip');
    const timers = []; let raf = 0, ended = false, going = false;
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    // keep the app's page keys (H, 1-9, Cmd+K) quiet while this is up
    const keys = e => {
      if (!box.isConnected) return;
      if (e.key === 'Tab') { e.preventDefault(); (going ? skip : start).focus(); return; }
      e.stopPropagation();
      if (e.key === 'Escape' && going) { e.preventDefault(); end(true); }
      else if ((e.key === 'Enter' || e.key === ' ') && !going && e.target !== start) { e.preventDefault(); go(); }
    };
    window.addEventListener('keydown', keys, true);

    function end(skipped) {
      if (ended) return; ended = true;
      timers.forEach(clearTimeout); cancelAnimationFrame(raf);
      window.removeEventListener('keydown', keys, true);
      finish(!skipped);
      // a full run ends with the logo exactly where the opening animation holds it, so hand over without a fade
      if (!skipped) return box.remove();
      box.classList.add('out');
      setTimeout(() => box.remove(), 450);
    }
    function go() {
      if (going) return; going = true;
      const reduce = RM();
      { const r = logo.getBoundingClientRect(); logo.style.setProperty('--home', Math.round(innerHeight / 2 - (r.top + r.height / 2)) + 'px'); }
      box.classList.add('go');
      if (!reduce) chime();
      skip.tabIndex = 0; skip.onclick = () => end(true);
      setTimeout(() => skip.focus({ preventScroll: true }), 60);
      const hex = () => '0x' + Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0').toUpperCase();
      log.innerHTML = LINES.map(([a, b]) => `<div><span class="hx">${hex()}</span><span>${a}</span><span class="dots"></span><span class="st${b === 'READY' ? ' rd' : ''}">${b}</span></div>`).join('');
      const rows = [...log.children];
      if (reduce) {
        rows.forEach(r => { r.classList.add('in'); r.lastChild.classList.add('in'); });
        bar.style.width = '100%'; pct.textContent = '100%'; ring.style.strokeDasharray = '566 600';
        later(() => box.classList.add('done'), 900);
        return later(() => end(false), 1500);
      }
      const T0 = 450, STEP = 260, DUR = T0 + rows.length * STEP + 300;
      rows.forEach((r, i) => {
        later(() => r.classList.add('in'), T0 + i * STEP);
        later(() => { r.lastChild.classList.add('in'); if (i % 3 === 1) { logo.classList.remove('glitch'); void logo.offsetWidth; logo.classList.add('glitch'); } }, T0 + i * STEP + 150);
      });
      const t0 = performance.now();
      const tick = now => {
        const p = Math.min(1, Math.max(0, (now - t0 - T0 + 200) / (DUR - T0 + 200)));
        const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        bar.style.width = (e * 100).toFixed(1) + '%';
        pct.textContent = String(Math.round(e * 100)).padStart(3, '0') + '%';
        ring.style.strokeDasharray = `${(e * 566).toFixed(1)} 600`;
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      later(() => { $b('.bt-pct span').textContent = 'All systems go'; }, DUR);
      later(() => box.classList.add('done'), DUR + 350);
      later(() => end(false), DUR + 1250);
    }
    start.onclick = go;
    setTimeout(() => start.focus({ preventScroll: true }), 80);
    active = box;
  }

  // Called by app.js once the data has loaded. Resolves when the beta notice may show.
  window.pdBootGate = function (wasUser) {
    return new Promise(resolve => {
      const held = document.body.classList.contains('boothold');
      const release = () => {
        try { localStorage.setItem('pd-booted', '1'); } catch { }
        document.body.classList.remove('boothold');
        if (held && typeof window.pdIntro === 'function') window.pdIntro();
      };
      const seen = (typeof S !== 'undefined' && S.settings && S.settings.booted) || wasUser;
      if (seen) { release(); return resolve(); }
      if (!held) return resolve(); // opening animation already ran (another window, or a reload): don't interrupt
      let version = '';
      fetch('/changelog.json', { cache: 'no-store' }).then(r => r.json()).then(l => { version = (l && l[0] && l[0].v) || ''; }).catch(() => { }).finally(() => {
        show(version, seamless => {
          try { S.settings.booted = true; save(); } catch { }
          if (seamless) document.body.classList.add('fromboot');
          release();
          // the opening animation runs about two seconds; bring the beta notice in as it ends
          setTimeout(resolve, RM() ? 0 : 1500);
        });
      });
    });
  };
})();
