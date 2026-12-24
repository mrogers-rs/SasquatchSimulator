const K = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump', KeyC: 'crouch', KeyE: 'grab', KeyF: 'do', KeyQ: 'roar', KeyR: 'flop', KeyT: 'dance', KeyX: 'sit', KeyV: 'wave' };
export class Input {
  constructor(game) {
    this.g = game; this.k = {}; this.hits = {}; this.look = { x: 0, y: 0 }; this.idleLook = 9; this.stick = { x: 0, y: 0 }; const c = this.c = document.getElementById('c'); this.sens = 1;
    addEventListener('keydown', e => {
      if (e.target.closest?.('input')) return; const g = this.g, code = e.code;
      if (g.rhythm) { const l = { ArrowLeft: 0, KeyA: 0, ArrowDown: 1, KeyS: 1, ArrowUp: 2, KeyW: 2, ArrowRight: 3, KeyD: 3 }[code]; if (l !== undefined) { e.preventDefault(); if (!e.repeat) g.lane(l); } return; }
      if (g.dialog) { if (['KeyE', 'Enter', 'Space'].includes(code) && !e.repeat) { e.preventDefault(); g.advance(); } if (code === 'Escape' || code === 'KeyQ') g.closeTalk(); return; }
      if (!g.playing) { if ((code === 'Enter' || code === 'Space') && g.ui.ready) { e.preventDefault(); g.ui.play(); } return; }
      if (code === 'Tab' || code === 'KeyJ') { e.preventDefault(); if (!e.repeat) g.ui.journal(!g.ui.open); return; } if (g.ui.open) { if (code === 'Escape') g.ui.journal(false); return; } if (code === 'KeyM' && !e.repeat) g.ui.mute(); if (code === 'Enter' && g.ui.resultOpen) { g.ui.closeResult(); return; }
      const a = K[code]; if (!a) return; e.preventDefault(); if (!e.repeat) { this.k[a] = true; this.hits[a] = true; }
    });
    addEventListener('keyup', e => { const a = K[e.code]; if (a) this.k[a] = false; }); addEventListener('blur', () => { this.k = {}; });
    addEventListener('mousemove', e => { if (document.pointerLockElement === c || (this.drag && e.buttons)) this.move(e.movementX * 0.0024, e.movementY * 0.0022); });
    c.addEventListener('mousedown', e => { if (this.g.touch || !this.g.playing) return; if (this.g.dialog) { this.g.advance(); return; } if (document.pointerLockElement !== c) { this.lock(); this.drag = true; if (this.lockFail) this.hits[e.button === 2 ? 'grab' : 'smash'] = true; return; } this.hits[e.button === 2 ? 'grab' : 'smash'] = true; }); addEventListener('mouseup', () => { this.drag = false; }); c.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('pointerlockerror', () => { this.lockFail = true; });
    if (game.touch) this.touchInit();
  }
  lock() { if (this.g.touch) return; try { const p = this.c.requestPointerLock?.(); p?.catch?.(() => { this.lockFail = true; }); } catch { this.lockFail = true; } } unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  move(x, y) { this.look.x += x * this.sens; this.look.y += y * this.sens; this.idleLook = 0; }
  touchInit() {
    const el = document.getElementById('touch'), nub = document.getElementById('nub'), base = document.getElementById('stick'); let sid = null, lid = null, ox = 0, oy = 0, lx = 0, ly = 0;
    el.addEventListener('touchstart', e => { e.preventDefault(); if (this.g.dialog) { this.g.advance(); return; } for (const t of e.changedTouches) { const b = t.target.closest('[data-a]'); if (b) { const a = b.dataset.a; this.k[a] = true; this.hits[a] = true; b.classList.add('on'); b._t = t.identifier; if (a === 'crouch') { lid ??= t.identifier; lx = t.clientX; ly = t.clientY; } } else if (t.clientX < innerWidth * 0.45 && sid === null) { sid = t.identifier; ox = t.clientX; oy = t.clientY; base.style.cssText = `left:${ox}px;top:${oy}px;opacity:1`; } else if (lid === null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } } }, { passive: false });
    el.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === sid) { let x = (t.clientX - ox) / 52, y = (t.clientY - oy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; if (l > 1.5) { ox = t.clientX - x * 78; oy = t.clientY - y * 78; base.style.left = ox + 'px'; base.style.top = oy + 'px'; } } this.stick = { x, y: -y, f: l > 0.92 }; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; } else if (t.identifier === lid) { this.move((t.clientX - lx) * 0.0058, (t.clientY - ly) * 0.0046); lx = t.clientX; ly = t.clientY; } } }, { passive: false });
    const end = e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; this.stick = { x: 0, y: 0 }; nub.style.transform = ''; base.style.opacity = 0; } if (t.identifier === lid) lid = null; for (const b of el.querySelectorAll('[data-a]')) if (b._t === t.identifier) { b.classList.remove('on'); this.k[b.dataset.a] = false; b._t = null; } } }; el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  pad() {
    const p = [...(navigator.getGamepads?.() || [])].find(p => p?.connected); if (!p) return null; const dz = v => Math.abs(v) < 0.16 ? 0 : v, b = i => !!p.buttons[i]?.pressed, now = { jump: b(0), do: b(1), smash: b(2) || b(7), grab: b(3), roar: b(5), crouch: b(1) && false || b(6) || b(4), sprint: b(10), flop: b(11), dance: b(12), sit: b(13), wave: b(14), menu: b(9) }, o = this.po || {}; for (const k in now) if (now[k] && !o[k]) { const g = this.g; if (k === 'menu') { if (g.playing) g.ui.journal(!g.ui.open); } else if (!g.playing && k === 'jump') g.ui.play(); else if (g.dialog && (k === 'jump' || k === 'grab')) g.advance(); else if (g.rhythm) { const l = { dance: 2, sit: 1, wave: 0, jump: 1, do: 3, smash: 0, grab: 2 }[k]; if (l !== undefined) g.lane(l); } else this.hits[k] = true; } if (this.g.rhythm && b(15) && !o.r15) this.g.lane(3); now.r15 = b(15); this.po = now; this.move(dz(p.axes[2]) * 0.045, dz(p.axes[3]) * 0.032); if (!dz(p.axes[2]) && !dz(p.axes[3])) this.idleLook += 0.016; return { x: dz(p.axes[0]), y: -dz(p.axes[1]), ...now, sprint: now.sprint || Math.hypot(p.axes[0], p.axes[1]) > 0.95 };
  }
  poll(active) {
    const p = this.pad(), k = this.k, h = this.hits; this.hits = {}; this.idleLook += 0.016; const o = { x: 0, y: 0, mag: 0 }; if (!active) { this.look.x = this.look.y = 0; return o; }
    o.x = (k.r ? 1 : 0) - (k.l ? 1 : 0) + this.stick.x + (p?.x || 0); o.y = (k.u ? 1 : 0) - (k.d ? 1 : 0) + this.stick.y + (p?.y || 0); const l = Math.hypot(o.x, o.y); if (l > 1) { o.x /= l; o.y /= l; } o.sprint = k.sprint || this.stick.f || p?.sprint; o.jump = k.jump || p?.jump; o.crouch = k.crouch || p?.crouch; for (const a of ['jump', 'crouch', 'grab', 'smash', 'roar', 'flop', 'do', 'dance', 'sit', 'wave']) o[a + 'Hit'] = !!h[a]; return o;
  }
}
