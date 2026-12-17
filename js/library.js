/*
 * My Little Library: the shelf, the seven books and the page turning.
 * State lives here; js/template.js applies renderVals() to the markup in index.html.
 */
(function () {
'use strict';

class Library extends Templ.Component {
  constructor(props) {
    super(props);
    var self = this;
    this.state = { focus: 0, hinted: false, arrived: false, sw: 0, pulling: -1, hover: -1, reading: false, rBook: 0, rLeaving: false, rStage: 'shelf', rOpened: false, rSpread: 0, rFlipping: [], rDelays: {}, rKeep: [], rSide: 'right', rProj: -1, rZoom: 0, rNews: 0 };
    this.measure = function () { if (!self.el) return; var w = self.el.scrollWidth, c = self.el.clientWidth; if (Math.abs(w - (self.state.sw || 0)) > 1 || c !== self.state.cw) self.setState({ sw: w, cw: c }); };
    this.remeasure = function () { self.setState({ sw: 0 }, function () { requestAnimationFrame(self.measure); }); };
    this.setRef = function (el) { self.el = el; };
    this.setLink = function (el) { self.linkEl = el; };
    this.setWall = function (el) { self.wallEl = el; self.moveWall(); };
    this.setRoot = function (el) { self.root = el; };
    this.onScroll = function () { self.updateFocus(); };
    this.clearPick = function () { self.pick = null; };
    this.hOut = function () { if (self.state.hover !== -1) self.setState({ hover: -1 }); };
    this.onWheel = function (e) { self.wheel(e); };
  }
  componentDidMount() {
    var self = this;
    this.raf0 = requestAnimationFrame(function () { if (self.el) { self.el.scrollLeft = 0; self.target = 0; self.updateFocus(); } self.start = 0; self.measure(); });
    this.measT = setTimeout(this.measure, 2600);
    try { window.addEventListener('resize', this.remeasure); } catch (e) {}
    if (this.props.preview && this.props.preview !== 'Shelf') this.applyPreview();
    var hasIO = false;
    try { hasIO = typeof IntersectionObserver !== 'undefined'; } catch (e) { hasIO = false; }
    if (hasIO && this.root) {
      this.io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && en.intersectionRatio >= 0.2) {
            if (!self.state.arrived) self.setState({ arrived: true });
          } else if (!en.isIntersecting) {
            if (self.state.arrived) self.setState({ arrived: false });
          }
        });
      }, { threshold: [0, 0.2] });
      this.io.observe(this.root);
    } else {
      this.fallT = setTimeout(function () { self.setState({ arrived: true }); }, 300);
    }
  }
  applyPreview() {
    var v = this.props.preview || 'Shelf';
    var m = { 'Book 01 · opening': [0, 'right'], 'Book 01 · Chapter 01': [1, 'right'], 'Book 01 · Chapter 02': [2, 'left'] };
    if (m[v]) { this.setState({ reading: true, rLeaving: false, rStage: 'front', rOpened: true, rSpread: m[v][0], rFlipping: [], rDelays: {}, rKeep: [], rSide: m[v][1] }); }
    else if (this.state.reading) { this.setState({ reading: false, rLeaving: false }); }
  }
  componentDidUpdate(prev) {
    if (prev.preview !== this.props.preview) this.applyPreview();
  }
  componentWillUnmount() {
    cancelAnimationFrame(this.raf0); cancelAnimationFrame(this.anim); clearTimeout(this.settleT); clearTimeout(this.fallT); clearTimeout(this.openT); ['rt0','rt1','rt3','rt4','rt5','rt6'].forEach(function (k) { clearTimeout(this[k]); }, this); clearTimeout(this.measT);
    try { window.removeEventListener('resize', this.remeasure); } catch (e) {}
    if (this.io) this.io.disconnect();
  }
  coarse() { try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  maxScroll() { return this.el ? this.el.scrollWidth - this.el.clientWidth : 0; }
  centerOf(i) {
    var el = this.el; if (!el) return 0;
    var slot = el.querySelector('[data-book="' + i + '"]'); if (!slot) return 0;
    return Math.max(0, Math.min(this.maxScroll(), slot.offsetLeft + slot.offsetWidth / 2 - el.clientWidth / 2));
  }
  rawCenterOf(i) {
    var el = this.el; if (!el) return 0;
    var slot = el.querySelector('[data-book="' + i + '"]'); if (!slot) return 0;
    return slot.offsetLeft + slot.offsetWidth / 2 - el.clientWidth / 2;
  }
  nearest(x) {
    var best = 0, bd = Infinity;
    for (var i = 0; i < 7; i++) { var d = Math.abs(this.rawCenterOf(i) - x); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  moveWall() {
    if (this.wallEl && this.el) this.wallEl.style.transform = 'translateX(' + (-this.el.scrollLeft * 0.81).toFixed(1) + 'px)';
  }
  updateFocus() {
    if (!this.el) return;
    this.moveWall();
    var f = this.pick != null ? this.pick : this.nearest(this.el.scrollLeft);
    var patch = {};
    if (f !== this.state.focus) patch.focus = f;
    if (!this.state.hinted && this.start != null && Math.abs(this.el.scrollLeft - this.start) > 40) patch.hinted = true;
    if (Object.keys(patch).length) this.setState(patch);
  }
  run() {
    var self = this;
    if (this.anim) return;
    this.pos = this.el.scrollLeft;
    var k = Number(this.props.glide); if (!(k > 0.01)) k = 0.1;
    var step = function () {
      var d = self.target - self.pos;
      if (Math.abs(d) < 0.5) { self.el.scrollLeft = self.target; self.anim = null; return; }
      self.pos += d * k;
      self.el.scrollLeft = self.pos;
      self.anim = requestAnimationFrame(step);
    };
    this.anim = requestAnimationFrame(step);
  }
  goTo(i, instant) {
    if (!this.el) return;
    this.pick = i;
    if (this.state.focus !== i) this.setState({ focus: i });
    var t = this.centerOf(i);
    if (instant) { cancelAnimationFrame(this.anim); this.anim = null; this.el.scrollLeft = t; this.target = t; this.updateFocus(); return; }
    if (this.coarse()) { this.el.scrollTo({ left: t, behavior: 'smooth' }); return; }
    this.target = t; this.run();
  }
  wheel(e) {
    if (this.state.reading) { this.rWheel(e); return; }
    if (!this.el || this.coarse()) return;
    var dy = e.deltaY, dx = e.deltaX;
    if (Math.abs(dy) <= Math.abs(dx)) { this.pick = null; return; }
    this.pick = null;
    if (e.deltaMode === 1) dy *= 32;
    var base = this.anim ? this.target : this.el.scrollLeft;
    this.target = Math.max(0, Math.min(this.maxScroll(), base + dy * 0.9));
    this.run();
    var self = this;
    clearTimeout(this.settleT);
    this.settleT = setTimeout(function () { self.goTo(self.nearest(self.target)); }, 260);
  }
  openBook(i, sp, side) {
    var self = this;
    if (this.state.reading) return;
    sp = sp || 0; side = side || 'right';
    this.goTo(i);
    this.setState({ pulling: i });
    clearTimeout(this.openT);
    this.openT = setTimeout(function () {
      self.setState({ pulling: -1, rProj: -1, reading: true, rBook: i, rLeaving: false, rStage: 'shelf', rOpened: false, rSpread: 0, rFlipping: [], rDelays: {}, rKeep: [], rSide: 'right' });
      self.rt0 = setTimeout(function () { self.setState({ rStage: 'front' }); }, 150);
      self.rt3 = setTimeout(function () { self.rGoTo(sp, true, side); }, 1500);
    }, 850);
  }
  goToBook(i, sp, side) {
    var st = this.state;
    if (!st.reading) { this.openBook(i, sp, side); return; }
    if (st.rLeaving) return;
    if (st.rBook === i) { if (st.rProj >= 0) this.setState({ rProj: -1 }); this.rGoTo(sp, true, side); return; }
    this.switchBook(i, sp, side);
  }
  switchBook(i, sp, side) {
    sp = sp || 0; side = side || 'right';
    var self = this, st = this.state;
    if (i < 0 || i > 6 || st.rLeaving) return;
    clearTimeout(this.rt0); clearTimeout(this.rt3); clearTimeout(this.rt4); clearTimeout(this.rt5); clearTimeout(this.rt6); clearTimeout(this.rt7); clearTimeout(this.rt8);
    var wait = 0;
    if (st.rOpened) { wait = (this.rDur() * 1.25 + st.rSpread * 0.17) * 1000 + 250; this.rGoTo(0, false, 'right'); }
    this.rt4 = setTimeout(function () {
      self.setState({ rStage: 'shelf' });
      self.rt7 = setTimeout(function () {
        try { self.goTo(i); } catch (e) {}
        self.setState({ rBook: i, rProj: -1, rOpened: false, rSpread: 0, rFlipping: [], rDelays: {}, rKeep: [], rSide: 'right' });
        self.rt8 = setTimeout(function () { self.setState({ rStage: 'front' }); }, 150);
        self.rt3 = setTimeout(function () { self.rGoTo(sp, true, side); }, 1500);
      }, 650);
    }, wait);
  }
  closeBook() {
    var self = this, st = this.state;
    clearTimeout(this.rt0); clearTimeout(this.rt3); clearTimeout(this.rt4); clearTimeout(this.rt5); clearTimeout(this.rt6);
    var wait = 0;
    if (st.rOpened) { wait = (this.rDur() * 1.25 + st.rSpread * 0.17) * 1000 + 250; this.rGoTo(0, false, 'right'); }
    this.rt4 = setTimeout(function () {
      self.setState({ rStage: 'shelf' });
      self.rt5 = setTimeout(function () {
        self.setState({ rLeaving: true });
        self.rt6 = setTimeout(function () { self.setState({ reading: false, rLeaving: false }); }, 700);
      }, 650);
    }, wait);
  }
  rWheel(e) {
    var st = this.state;
    if (!st.reading || st.rLeaving || st.rStage !== 'front' || st.rProj >= 0 || st.rNews) return;
    var dy = e.deltaY, dx = e.deltaX;
    if (Math.abs(dy) < Math.abs(dx)) dy = dx;
    if (e.deltaMode === 1) dy *= 32;
    var t = e.target, pg = t && t.closest ? t.closest('.rb-pg') : null;
    var canScroll = false;
    if (pg) { try { var oy = getComputedStyle(pg).overflowY; canScroll = oy === 'auto' || oy === 'scroll'; } catch (err) {} }
    if (pg && canScroll && pg.scrollHeight > pg.clientHeight + 2) {
      var atTop = pg.scrollTop <= 0, atEnd = pg.scrollTop + pg.clientHeight >= pg.scrollHeight - 2;
      if ((dy > 0 && !atEnd) || (dy < 0 && !atTop)) return;
    }
    var now = Date.now();
    if (now < (this.rLockUntil || 0)) return;
    if (now - (this.rAccT || 0) > 250) this.rAcc = 0;
    this.rAccT = now;
    this.rAcc = (this.rAcc || 0) + dy;
    if (Math.abs(this.rAcc) < 40) return;
    var dir = this.rAcc > 0 ? 1 : -1;
    this.rAcc = 0;
    var R = this.rVals();
    if (dir > 0) { if (st.rOpened && st.rSpread >= this.rMax()) return; R.next(); }
    else { if (!st.rOpened || (st.rSpread <= 0 && !(this.rNarrow() && st.rSide === 'right'))) return; R.prev(); }
    this.rLockUntil = now + this.rDur() * 1000 * 0.85;
  }
  rMax() { return this.state.rBook === 6 ? 3 : 4; }
  rDur() { var d = Number(this.props.turnSpeed); return d >= 0.3 ? d : 1.1; }
  rNarrow() { try { return window.matchMedia('(max-width: 720px)').matches; } catch (e) { return false; } }
  rFaces(st) {
    var set = {};
    if (!st.rOpened) { set.f0 = 1; }
    else { set.b0 = 1; set['b' + st.rSpread] = 1; if (st.rSpread < 4) set['f' + (st.rSpread + 1)] = 1; }
    (st.rKeep || []).forEach(function (k) { set[k] = 1; });
    (st.rFlipping || []).forEach(function (i) { set['f' + i] = 1; set['b' + i] = 1; });
    return set;
  }
  rGoTo(target, opened, side) {
    var s = this.state;
    var was = function (i) { return s.rOpened && i <= s.rSpread; };
    var will = function (i) { return opened && i <= target; };
    var changed = [0, 1, 2, 3, 4].filter(function (i) { return was(i) !== will(i); });
    if (!changed.length) { this.setState({ rSide: side || s.rSide, rStage: 'front' }); return; }
    var fwd = will(changed[0]);
    var order = fwd ? changed.slice() : changed.slice().reverse();
    var delays = {};
    order.forEach(function (i, k) { delays[i] = k * 0.17; });
    var keep = Object.keys(this.rFaces(s));
    var flipping = (s.rFlipping || []).concat(changed).filter(function (v, i, a) { return a.indexOf(v) === i; });
    this.setState({ rStage: 'front', rOpened: opened, rSpread: target, rFlipping: flipping, rDelays: delays, rKeep: keep, rSide: side || 'right' });
    clearTimeout(this.rt1);
    var total = (this.rDur() * 1.25 + (order.length - 1) * 0.17) * 1000 + 160;
    var self = this;
    this.rt1 = setTimeout(function () { self.setState({ rFlipping: [], rKeep: [], rDelays: {} }); }, total);
  }
  rVals() {
    var self = this, s = this.state, dur = this.rDur(), N = 5;
    var P = function (str) { return String(str || '').split(' ').filter(Boolean).map(function (t) { return 'rb-' + t; }).join(' '); };
    var L = {};
    for (var i = 0; i < N; i++) {
      var turned = s.rOpened && i <= s.rSpread;
      var d = s.rDelays[i] || 0;
      var du = i === 0 ? dur * 1.25 : dur;
      L['c' + i] = P((turned ? 'turned' : '') + (s.rFlipping.indexOf(i) >= 0 ? ' flipping' : ''));
      L['z' + i] = turned ? 20 + 2 * i : 20 + 2 * (N - i);
      L['t' + i] = 'transform ' + du.toFixed(2) + 's cubic-bezier(.645,.045,.355,1) ' + d.toFixed(2) + 's, z-index .01s linear ' + (d + du / 2).toFixed(2) + 's';
      L['ad' + i] = du.toFixed(2) + 's';
      L['dl' + i] = d.toFixed(2) + 's';
    }
    var F = this.rFaces(s), V = {};
    ['f0', 'b0', 'f1', 'b1', 'f2', 'b2', 'f3', 'b3', 'f4', 'b4'].forEach(function (k) { V[k] = P(F[k] ? 'on' : 'off'); });
    var openDelay = (dur * 1.25).toFixed(2);
    var b2 = s.rBook === 1, b3 = s.rBook === 2, b4 = s.rBook === 3, b5 = s.rBook === 4, b6 = s.rBook === 5, b7 = s.rBook === 6;
    var names = b7 ? ['Opening page', 'Chapter 01 & 02 — Let’s Connect · Find Me Around', 'Chapter 03 & 04 — A Copy of My Resume · One Last Note', 'The end of Book 07', 'The end of Book 07']
      : b6 ? ['Opening page', 'Chapter 01 & 02 — A Little Sketchbook · Digital Doodles', 'Chapter 03 — Color Outside the Lines', 'Chapter 04 — Little Notes', 'The end of Book 06']
      : b5 ? ['Opening page', 'Chapter 01 & 02 — Design Tools · AI-Powered Tools', 'Chapter 03 & 04 — Design Skills · How I Approach Design', 'Chapter 05 — Exploring New Possibilities', 'The end of Book 05']
      : b4 ? ['Opening page · A Little of What I Do', 'Chapter 01 & 02 — BizVue · Punch In / Out System', 'Chapter 03 — Websites', 'Chapter 04 — Dashboard Design · Closing page', 'The end of Book 04']
      : b3 ? ['Opening page · My Professional Story', 'Chapter 01 & 02 — The Latest Chapter · A Chapter of Growth', 'Chapter 03 & 04 — First Professional Steps · Where It All Started', 'Chapter 05 & 06 — Timeline · What Each Chapter Taught Me', 'The end of Book 03']
      : b2 ? ['Opening page · Where It All Began', 'Chapter 01 — Building the Foundation', 'Chapter 02 & 03 — Discovering UI/UX · First Steps', 'Chapter 04 & 05 — Continuing to Grow · The Next Learning Chapter', 'The end of Book 02']
      : ['Opening page', 'Opening page · Chapter 01 — The Basics', 'Chapter 02 — Beyond the Design Screen', 'Chapter 03 & 04', 'The end of Book 01'];
    var mx = this.rMax();
    var dots = [0, 1, 2, 3, 4].slice(0, mx + 1).map(function (k) {
      return { cls: P(s.rOpened && s.rSpread === k ? 'dot cur' : 'dot'), aria: 'Go to ' + names[k], go: function () { self.rGoTo(k, true, k === 0 ? 'right' : 'left'); } };
    });
    var cur = s.rOpened ? s.rSpread : -1;
    var c = function (b) { return b ? 'rb-cur' : ''; };
    return {
      rootCls: s.rLeaving ? 'rb-leaving' : '',
      paper: this.props.paper ?? '#F5EEE2',
      L: L, V: V,
      eL: { w: (s.rOpened ? s.rSpread * 0.1 + 0.04 : 0).toFixed(2) + 'em', o: s.rOpened ? 1 : 0, t: 'opacity .01s linear ' + (s.rOpened ? openDelay : '0') + 's, width .6s ease' },
      eR: { w: ((s.rOpened ? mx - s.rSpread : mx) * 0.1 + (s.rOpened && s.rSpread >= mx ? 0 : 0.04)).toFixed(2) + 'em' },
      shL: { o: s.rOpened ? 1 : 0, t: 'opacity .5s ease ' + (s.rOpened ? (dur * 0.7).toFixed(2) : '0') + 's' },
      wrapCls: P(s.rStage === 'shelf' ? 'shelf' : (s.rOpened ? 'open side-' + s.rSide : 'closed')),
      isOpen: s.rOpened,
      showNextCorner: !s.rOpened || s.rSpread < mx,
      nextCornerCls: P('corner r' + (s.rFlipping.length ? ' folding' : (!s.rOpened || s.rSpread === 0 ? ' hint' : ''))),
      foldCls: s.rFlipping.length ? 'rb-folding' : '',
      atStart: !s.rOpened,
      atEnd: s.rOpened && s.rSpread >= mx,
      label: s.rOpened ? names[s.rSpread] : (b7 ? 'Book 07 · The Next Chapter' : b6 ? 'Book 06 · Between the Lines' : b5 ? 'Book 05 · Things in My Toolkit' : b4 ? 'Book 04 · The Making of Things' : b3 ? 'Book 03 · Chapters of Experience' : b2 ? 'Book 02 · The Journey So Far' : 'Book 01 · The Person Behind the Pages'),
      title: b7 ? 'Book 07: The Next Chapter' : b6 ? 'Book 06: Between the Lines' : b5 ? 'Book 05: Things in My Toolkit' : b4 ? 'Book 04: The Making of Things' : b3 ? 'Book 03: Chapters of Experience' : b2 ? 'Book 02: The Journey So Far' : 'Book 01: The Person Behind the Pages',
      bk1: !b2 && !b3 && !b4 && !b5 && !b6 && !b7, bk2: b2, bk3: b3, bk4: b4, bk5: b5, bk6: b6, bk7: b7,
      projOpen: s.rProj >= 0,
      P: (function () {
        var L = [
          { name: 'BizVue', kicker: 'Chapter 01 · Web Application', desc: 'A collaborative team redesign focused on creating a more intuitive, organized, and seamless user experience.', hero: '[BizVue web application mockup]', ratio: '16 / 10', img: 'assets/images/8454acaaacf98e3271ad6f02cb591892.jpg', role: 'UI/UX Designer', team: 'Design & .NET Development', timeline: 'Iterative Development', tools: 'Figma', overview: 'BizVue is a professional services operating system that brings time tracking, hour forecasting, billing, and client project management together in one centralized platform. As an evolving in-house product, it undergoes continuous feature additions and improvements to meet changing business requirements.', challenge: 'Managing a large application meant maintaining consistency across numerous screens, modules, and layouts while ensuring the interface remained scalable. The challenge was to accommodate new features and functionalities without disrupting existing layouts or compromising the overall design system.', process: 'My role involved continuously maintaining and refining the design system and style guide to ensure consistency across the application. I designed new features and updated existing interfaces based on evolving requirements, collaborated closely with developers during implementation, and conducted application-wide UI reviews to identify inconsistencies and ensure alignment with the intended designs.', processTitle: 'Process & My Contribution', g1: 'assets/images/15b6238795248fdbde0b0a203e7b153c.jpg', g1alt: 'BizVue task list view for a website design project', g2: 'assets/images/b31d9e6ed0907bd18449fce6706f3901.jpg', g2alt: 'BizVue white labeling settings for logos and button colours', g3: 'assets/images/641c38f38d0112e3dcef31b10f23a048.jpg', g3alt: 'BizVue time forecasts table with weekly hours by account and department', outcome: "The continuous design and refinement process helped establish a more consistent and scalable interface across the application. Maintaining a structured design system, collaborating with developers, and regularly reviewing implemented interfaces helped support ongoing development while preserving the application's visual consistency and usability.", imgAlt: 'BizVue dashboard on a laptop, with the organizational unit map and kanban board screens behind it', frame: 'rb-has-img' },
          { name: 'Punch In / Out System', kicker: 'Chapter 02 · Tablet Application', desc: 'A tablet-based interface designed around employee time-tracking interactions.', hero: '[Punch In / Out tablet mockup]', ratio: '4 / 3', img: 'assets/images/0a04196201434d47d58a4e07e5f5e1b0.jpg', imgAlt: 'Punch In / Out System on three tablets: the punch-in screen, the employee number keypad and the punch-out summary', role: 'UI/UX Designer', team: 'Design & Mobile Development', tools: 'Figma', overview: 'The Punch In / Out System is a tablet-based employee time-tracking application and part of the BizVue platform. It provides employees with a simple way to record their working hours through an interactive interface, from employee identification and verification to punch-in, punch-out, and time-entry review.', challenge: 'The main challenge was to create a straightforward and user-friendly experience for employees to record their working hours with minimal effort. The interface needed to guide users through different steps, including employee identification, PIN entry, identity verification, and punch confirmation, while keeping the experience clear and easy to navigate.', process: "My contribution involved designing the tablet interface and structuring the employee time-tracking journey. I worked on the screen layouts, input interactions, verification states, and punch confirmation screens, ensuring consistency with BizVue's overall design language. I also collaborated with developers and reviewed the implemented interface to identify and address UI inconsistencies.", outcome: 'The resulting interface provides a guided time-tracking experience, allowing employees to identify themselves, complete the required verification steps, and record their working hours through a clear sequence of interactions. Its focused layout and consistent design make the application easier to navigate and maintain.', processTitle: 'Process & My Contribution', g1: 'assets/images/c611448bc281ce82deeb6990de1b11e1.jpg', g1alt: 'Ready to punch out screen with Punch Out, Start Break and Start Lunch buttons', g2: 'assets/images/afb053cbfb79ebdcb142cfc2059b7c7d.jpg', g2alt: 'Add non working time form with department, office, punch in and out times and TE code', g3: 'assets/images/fc55346071c857431d19591b5ce7cb80.jpg', g3alt: 'Punch out successful screen with time elapsed and today’s activity log', frame: 'rb-has-img' },
          { name: 'CCC of NY', kicker: 'Chapter 03 · Website', desc: 'A website redesign project for Commercial Collection Corporation of NY, focused on presenting its debt recovery services through a clear, professional, and user-friendly digital experience.', hero: '[Desktop and/or mobile website mockup]', ratio: '16 / 10', img: 'assets/images/0eb1b7b17818d90f4cfc483eee1b004d.jpg', imgAlt: 'Commercial Collection Corporation of NY home and about pages shown as flexible screens draped over a block', role: 'UI/UX Designer', team: 'Design & WordPress Development', tools: 'Figma', overview: 'A website redesign project for Commercial Collection Corporation of NY, a company providing commercial debt collection services. The goal was to create a professional digital presence that clearly communicates its services and expertise.', challenge: 'Presenting complex debt recovery services in a way that feels clear, accessible, and trustworthy while maintaining a professional brand image.', process: 'I worked on structuring the website content, establishing visual hierarchy, and designing page layouts that make information easy to navigate. The focus was on consistent styling, clear messaging, and a responsive experience.', outcome: "A refreshed website experience with a more structured layout, consistent visual language, and clearer presentation of the company's services.", g1: 'assets/images/cef0da58278e31656259ee854901ad18.jpg', g1alt: 'CCC of NY home page, full length', g2: 'assets/images/d370495c9d67604dfb94eb35235264e6.jpg', g2alt: 'CCC of NY about page, full length', g3: 'assets/images/892ab4ef8ece427faeb7224261683143.jpg', g3alt: 'CCC of NY services page, full length', frame: 'rb-has-img', url: 'https://commercialcollection.com/' },
          { name: 'TOSSD', kicker: 'Chapter 03 · Website', desc: "A website design project for TOSSD, focused on translating the client's brand guidelines and vision into a cohesive, engaging, and user-friendly digital experience.", hero: '[Desktop and/or mobile website mockup]', ratio: '16 / 10', img: 'assets/images/0c2a2e985dde057890b15e24ee2ee743.jpg', imgAlt: 'Tossd home page shown as a flexible screen draped over a block', role: 'UI/UX Designer', team: 'Design & WordPress Development', tools: 'Figma', overview: "A website design project for TOSSD, developed around the client's established brand identity and design guidelines. The focus was on translating their vision into a cohesive and engaging digital experience.", challenge: "The main challenge was aligning the website design with the client's specific vision and expectations while ensuring consistency with their existing brand guidelines. This required multiple design iterations and refinements based on client feedback.", process: "I followed the provided brand guidelines and design direction to develop the website layouts and visual elements. Through continuous feedback and multiple iterations, I refined the designs to better align with the client's expectations and achieve the desired look and feel.", outcome: "A refined website design that aligns with the client's brand identity and visual direction, shaped through an iterative design process and close collaboration with the client.", g1: 'assets/images/6243778b328de93b53fc33849f46d6ce.jpg', g1alt: 'Tossd home page, full length', g2: 'assets/images/a798842370f7f4f47e858d2534f710f4.jpg', g2alt: 'Tossd Tastemaker page, full length', g3: 'assets/images/a787d5a48019c253d1abc97043339e66.jpg', g3alt: 'Tossd locations page with map, full length', frame: 'rb-has-img', url: 'https://eattossd.com/' },
          { name: 'ReliaMed', kicker: 'Chapter 03 · Website', desc: "A website design project for ReliaMed, involving detailed client requirements and multiple rounds of refinement to create a website that aligned with the client's expectations and business needs.", hero: '[Desktop and/or mobile website mockup]', ratio: '16 / 10', img: 'assets/images/0b1a9aa86ecd66f32daaeda93d9ef67c.jpg', imgAlt: 'ReliaMed home and products pages arranged as a three-screen fan with reflections', role: 'UI/UX Designer', team: 'Design & WordPress Development', tools: 'Figma', overview: "A website design project for ReliaMed, focused on translating the client's requirements and expectations into a structured and user-friendly digital experience.", challenge: 'The project involved managing numerous specific client requirements and design preferences. Addressing each detail while maintaining visual consistency, usability, and a cohesive website experience required careful attention, ongoing communication, and multiple design refinements.', process: "I worked through the client's requirements, developed and refined the website designs based on their feedback, and prepared the finalized designs for developer handoff. My involvement also extended to post-implementation UI reviews, where I tested the developed website against the approved designs, identified inconsistencies, and communicated necessary adjustments to ensure accurate implementation.", processTitle: 'Process & My Contribution', outcome: "The collaborative and iterative workflow helped translate the client's detailed requirements into a cohesive website experience. Design handoff and post-implementation reviews also helped maintain consistency between the approved designs and the developed website.", g1: 'assets/images/53c5bbc70c7f878070cdfa2ae043ec08.jpg', g1alt: 'ReliaMed home page, full length', g2: 'assets/images/650c60b1fa53a48e7da1aca0ce95e21d.jpg', g2alt: 'ReliaMed products page, full length', g3: 'assets/images/aecad1528806a977d25cdf68bcaa5213.jpg', g3alt: 'ReliaMed Alternative Access Controls product page, full length', frame: 'rb-has-img', url: 'https://reliamed.com/' },
          { name: 'Catalyst Legal', kicker: 'Chapter 03 · Website', desc: "A website design project for Catalyst Legal, centered around a dark blue visual theme and a professional digital presence.", hero: '[Desktop and/or mobile website mockup]', ratio: '16 / 10', img: 'assets/images/4e0039c6572a7f479ca05d7d57cfd49d.jpg', role: "UI/UX Designer", team: "Design & WordPress Development", tools: "Figma, Figma Make, Google Stitch", overview: "A website design project for Catalyst Legal, centered around a dark blue visual theme and a professional digital presence. The design was primarily created manually, with AI-assisted exploration for visual direction, alongside style guide development, developer handoff, and post-implementation UI reviews.", challenge: "The key challenge was translating the client's preferred dark blue visual direction into a polished and user-friendly website. This required balancing the overall aesthetic with readability, visual hierarchy, and consistency across different website sections and pages.", process: "I explored the visual direction using AI-assisted tools to generate references, then manually designed and refined the website based on the chosen direction and client requirements. I also created the style guide for consistent colors, typography, and reusable elements, prepared the pages for developer handoff, and conducted post-implementation UI reviews to identify inconsistencies and communicate corrections.", processTitle: "Process & My Contribution", outcome: "The project resulted in a cohesive website design built around the client's preferred dark blue theme. Establishing a style guide and carrying out post-implementation UI reviews helped maintain visual consistency and alignment between the design and the final developed website.", imgAlt: 'Catalyst Legal home, about and counsel pages arranged as a three-screen fan with reflections', frame: 'rb-has-img', g1: 'assets/images/623219dab6513521d851cd131230b507.jpg', g1alt: 'Catalyst Legal home page, full length', g2: 'assets/images/c8721b70f714383950bbffaabbb62bb9.jpg', g2alt: 'Catalyst Legal About Us page, full length', g3: 'assets/images/19dc7673dec6cdf557738187231c5b30.jpg', g3alt: 'Catalyst Legal Employment services page, full length', url: 'https://catalystogc.com/' }
        ];
        var i = s.rProj >= 0 ? s.rProj : 0, n = L.length, o = L[i];
        o.num = (i + 1 < 10 ? '0' : '') + (i + 1);
        o.noImg = !o.img;
        o.overview = o.overview || '[What the project is and who it’s for]'; o.challenge = o.challenge || '[The problem you were solving]'; o.process = o.process || '[How you approached the design]'; o.outcome = o.outcome || '[What came of it]';
        o.processTitle = o.processTitle || 'Process';
        o.g1none = !o.g1; o.g2none = !o.g2; o.g3none = !o.g3;
        o.zoomSrc = (s.rZoom && o['g' + s.rZoom]) || ''; o.zoomAlt = (s.rZoom && o['g' + s.rZoom + 'alt']) || '';
        o.role = o.role || '[Your role]'; o.team = o.team || '[Team]'; o.timeline = o.timeline || '[Timeline]'; o.tools = o.tools || '[Tools used]';
        o.prevName = L[(i + n - 1) % n].name;
        o.nextName = L[(i + 1) % n].name;
        return o;
      })(),
      pj0: function () { self.setState({ rProj: 0 }); },
      pj1: function () { self.setState({ rProj: 1 }); },
      pj2: function () { self.setState({ rProj: 2 }); },
      pj3: function () { self.setState({ rProj: 3 }); },
      pj4: function () { self.setState({ rProj: 4 }); },
      pj5: function () { self.setState({ rProj: 5 }); },
      pjClose: function () { self.setState({ rProj: -1, rZoom: 0 }); },
      zoomOpen: !!s.rZoom && s.rProj >= 0,
      zoom1: function () { self.setState({ rZoom: 1 }); },
      zoom2: function () { self.setState({ rZoom: 2 }); },
      zoom3: function () { self.setState({ rZoom: 3 }); },
      N: (function () {
        // Dashboard image: set src (/_blob/...) and alt for each.
        var L = [{ src: 'assets/images/d68b02d74bb4f8b4fa43ddd84cdf79a0.jpg', alt: 'KPI report, a Power BI dashboard with actuals, budget, income and year-over-year charts' }], o = {};
        L.forEach(function (x, i) { var k = i + 1; o['n' + k] = x.src; o['n' + k + 'alt'] = x.alt || ('Dashboard ' + k); o['n' + k + 'none'] = !x.src; });
        var z = s.rNews ? L[s.rNews - 1] : null; o.zoomSrc = (z && z.src) || ''; o.zoomAlt = (z && z.alt) || '';
        return o;
      })(),
      newsOpen: !!s.rNews,
      news1: function () { self.setState({ rNews: 1 }); },
      newsClose: function (e) { if (e && e.target && e.target.closest && e.target.closest('.rb-lb-img')) return; self.setState({ rNews: 0 }); },
      zoomClose: function (e) { if (e && e.target && e.target.closest && e.target.closest('.rb-lb-img')) return; self.setState({ rZoom: 0 }); },
      pjPrev: function (e) { var pd = e && e.currentTarget && e.currentTarget.closest ? e.currentTarget.closest('.rb-pd') : null; if (pd) { try { pd.scrollTo({ top: 0, behavior: 'auto' }); } catch (x) { pd.scrollTop = 0; } } self.setState({ rZoom: 0, rProj: (self.state.rProj + 5) % 6 }); },
      pjNext: function (e) { var pd = e && e.currentTarget && e.currentTarget.closest ? e.currentTarget.closest('.rb-pd') : null; if (pd) { try { pd.scrollTo({ top: 0, behavior: 'auto' }); } catch (x) { pd.scrollTop = 0; } } self.setState({ rZoom: 0, rProj: (self.state.rProj + 1) % 6 }); },
      q4: { t0: c(cur === 0), t1: c(cur === 1), t2: c(cur === 1), t3: c(cur === 2), t4: c(cur === 3), t5: c(cur === 3) },
      w0: function () { self.rGoTo(0, true, 'right'); },
      w1: function () { self.rGoTo(1, true, 'left'); },
      w2: function () { self.rGoTo(1, true, 'right'); },
      w3: function () { self.rGoTo(2, true, 'left'); },
      w4: function () { self.rGoTo(3, true, 'left'); },
      w5: function () { self.rGoTo(3, true, 'right'); },
      q3: { t0: c(cur === 0), t1: c(cur === 1), t2: c(cur === 1), t3: c(cur === 2), t4: c(cur === 2), t5: c(cur === 3), t6: c(cur === 3) },
      v0: function () { self.rGoTo(0, true, 'right'); },
      v1: function () { self.rGoTo(1, true, 'left'); },
      v2: function () { self.rGoTo(1, true, 'right'); },
      v3: function () { self.rGoTo(2, true, 'left'); },
      v4: function () { self.rGoTo(2, true, 'right'); },
      v5: function () { self.rGoTo(3, true, 'left'); },
      v6: function () { self.rGoTo(3, true, 'right'); },
      q: { a: c(cur === 0), b: c(cur === 1), c: c(cur === 2), d: c(cur === 2), e: c(cur === 3), f: c(cur === 3) },
      u0: function () { self.rGoTo(0, true, 'right'); },
      u1: function () { self.rGoTo(1, true, 'right'); },
      u2: function () { self.rGoTo(2, true, 'left'); },
      u3: function () { self.rGoTo(2, true, 'right'); },
      u4: function () { self.rGoTo(3, true, 'left'); },
      u5: function () { self.rGoTo(3, true, 'right'); },
      dots: dots,
      tabC: { a: c(cur === 0), b: c(cur === 1), c: c(cur === 2), d: c(cur === 3), e: c(cur === 3) },
      next: function () {
        var st = self.state;
        if (!st.rOpened) { self.rGoTo(0, true, 'right'); return; }
        if (self.rNarrow() && st.rSide === 'left') { self.setState({ rSide: 'right' }); return; }
        if (st.rSpread >= self.rMax()) return;
        self.rGoTo(st.rSpread + 1, true, 'left');
      },
      prev: function () {
        var st = self.state;
        if (!st.rOpened) return;
        if (self.rNarrow() && st.rSide === 'right') { self.setState({ rSide: 'left' }); return; }
        if (st.rSpread <= 0) { self.rGoTo(0, false, 'right'); return; }
        self.rGoTo(st.rSpread - 1, true, 'right');
      },
      restart: function () { self.rGoTo(0, true, 'right'); },
      close: function () { self.closeBook(); },
      nextBook: function () { self.switchBook(self.state.rBook + 1); },
      toS0: function () { self.rGoTo(0, true, 'right'); },
      toS1: function () { self.rGoTo(1, true, 'right'); },
      toS2: function () { self.rGoTo(2, true, 'left'); },
      toS3: function () { self.rGoTo(3, true, 'left'); },
      toS3r: function () { self.rGoTo(3, true, 'right'); }
    };
  }
  renderVals() {
    var self = this, f = this.state.focus;
    var shown = this.state.hover >= 0 ? this.state.hover : f;
    var F = {};
    for (var i = 0; i < 7; i++) {
      F['c' + i] = 's-book' + (f === i ? ' focus' : '') + (this.state.pulling === i ? ' pulling' : '');
      F['s' + i] = shown === i;
      F['i' + i] = 'idx' + (shown === i ? ' cur' : '');
    }
    var mk = function (i) { return function () { self.goTo(i); }; };
    var entrance = this.props.entrance ?? true;
    return {
      wall: this.props.wall ?? '#EFE5D6',
      wood: this.props.wood ?? '#C9A27A',
      showLight: this.props.showLight ?? true,
      showObjects: this.props.showObjects ?? true,
      shelfW: this.state.sw ? this.state.sw + 'px' : '100%',
      wallW: this.state.sw ? Math.round(this.state.sw * 0.81 + (this.state.cw || 0) + 200) + 'px' : '400%',
      setWall: this.setWall,
      arriveCls: entrance ? (this.state.arrived ? 'arrived' : '') : 'arrived still',
      F: F,
      open0: function () { self.openBook(0); },
      open1: function () { self.openBook(1); },
      open2: function () { self.openBook(2); },
      open3: function () { self.openBook(3); },
      open4: function () { self.openBook(4); },
      open5: function () { self.openBook(5); },
      open6: function () { self.openBook(6); },
      navWork: function () { self.goToBook(3, 1, 'left'); },
      navAbout: function () { self.goToBook(0, 0, 'right'); },
      navResume: function () { self.goToBook(6, 2, 'left'); },
      navContact: function () { self.goToBook(6, 1, 'right'); },
      reading: this.state.reading,
      R: this.state.reading ? this.rVals() : {},
      setLink: this.setLink,
      g0: mk(0), g1: mk(1), g2: mk(2), g3: mk(3), g4: mk(4), g5: mk(5), g6: mk(6),
      prev: function () { self.goTo(Math.max(0, self.state.focus - 1)); },
      next: function () { self.goTo(Math.min(6, self.state.focus + 1)); },
      atFirst: f === 0,
      atLast: f === 6,
      showHint: !this.state.hinted,
      setRef: this.setRef,
      setRoot: this.setRoot,
      onScroll: this.onScroll,
      clearPick: this.clearPick,
      hOut: this.hOut,
      h0: function () { self.setState({ hover: 0 }); }, h1: function () { self.setState({ hover: 1 }); }, h2: function () { self.setState({ hover: 2 }); }, h3: function () { self.setState({ hover: 3 }); }, h4: function () { self.setState({ hover: 4 }); }, h5: function () { self.setState({ hover: 5 }); }, h6: function () { self.setState({ hover: 6 }); },
      onWheel: this.onWheel
    };
  }
}

window.Library = Library;
})();