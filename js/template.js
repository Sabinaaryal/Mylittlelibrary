/*
 * A tiny binding layer for the page's <template> markup.
 *
 * Markup conventions (the same ones the design was written in):
 *   {{path}}                 a value from renderVals(), in text or attributes
 *   onClick="{{fn}}"         an event listener (any on* attribute)
 *   ref="{{fn}}"             called once with the element when it is created
 *   <sc-if value="{{x}}">    renders its children while x is truthy
 *   <sc-for list="{{xs}}" as="item">  repeats its children for each entry
 *
 * Elements are created once and then patched in place, so CSS transitions
 * (page turns, the book sliding off the shelf) keep running between renders.
 */
(function () {
  'use strict';

  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var ONE_HOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function hasHole(s) { HOLE.lastIndex = 0; return HOLE.test(s); }

  function walk(obj, parts, from) {
    for (var i = from; i < parts.length; i++) {
      if (obj == null) return undefined;
      obj = obj[parts[i]];
    }
    return obj;
  }

  function lookup(ctx, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.');
    for (var c = ctx; c; c = c.parent) {
      if (c.locals && Object.prototype.hasOwnProperty.call(c.locals, parts[0])) {
        return walk(c.locals[parts[0]], parts, 1);
      }
    }
    return walk(ctx.root.vals, parts, 0);
  }

  function interpolate(ctx, s) {
    return s.replace(HOLE, function (_, p) {
      var v = lookup(ctx, p);
      return v == null || v === false ? '' : String(v);
    });
  }

  /* ---------- style attribute: patch properties, keep ones set from script ---------- */
  function parseStyle(s) {
    var out = {}, depth = 0, start = 0;
    for (var i = 0; i <= s.length; i++) {
      var ch = s.charAt(i);
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if ((ch === ';' && depth === 0) || i === s.length) {
        var decl = s.slice(start, i), k = decl.indexOf(':');
        if (k > 0) {
          var name = decl.slice(0, k).trim(), val = decl.slice(k + 1).trim();
          if (name) out[name] = val;
        }
        start = i + 1;
      }
    }
    return out;
  }

  function styleBinding(el, tpl, ctx) {
    var last = '', lastProps = {};
    return {
      update: function () {
        var s = interpolate(ctx, tpl);
        if (s === last) return;
        last = s;
        var props = parseStyle(s);
        Object.keys(lastProps).forEach(function (k) { if (!(k in props)) el.style.removeProperty(k); });
        Object.keys(props).forEach(function (k) {
          var v = props[k], imp = '';
          if (/!important$/.test(v)) { v = v.replace(/\s*!important$/, ''); imp = 'important'; }
          if (v === '') el.style.removeProperty(k); else el.style.setProperty(k, v, imp);
        });
        lastProps = props;
      }
    };
  }

  function attrBinding(el, name, tpl, ctx) {
    var single = ONE_HOLE.exec(tpl), last;
    return {
      update: function () {
        var v;
        if (single) {
          v = lookup(ctx, single[1]);
          if (v == null || v === false) v = null;
          else if (v === true) v = '';
          else v = String(v);
        } else {
          v = interpolate(ctx, tpl);
        }
        if (v === last) return;
        last = v;
        if (v === null) el.removeAttribute(name); else el.setAttribute(name, v);
      }
    };
  }

  function textBinding(node, tpl, ctx) {
    var last;
    return {
      update: function () {
        var v = interpolate(ctx, tpl);
        if (v !== last) { node.data = v; last = v; }
      }
    };
  }

  /* ---------- blocks ---------- */
  // Keep block markup in the template's inert document, so its images load
  // only once the block is actually shown.
  function takeChildren(el) {
    var frag = el.ownerDocument.createDocumentFragment();
    while (el.firstChild) frag.appendChild(el.firstChild);
    return frag;
  }

  function replaceWithAnchors(el, label) {
    var start = document.createComment(label), end = document.createComment('/' + label);
    el.parentNode.insertBefore(start, el);
    el.parentNode.insertBefore(end, el);
    el.parentNode.removeChild(el);
    return { start: start, end: end };
  }

  function removeBetween(a) {
    while (a.start.nextSibling && a.start.nextSibling !== a.end) a.start.parentNode.removeChild(a.start.nextSibling);
  }

  function instantiate(frag, ctx) {
    var copy = frag.cloneNode(true), list = [];
    Array.prototype.slice.call(copy.childNodes).forEach(function (n) { bindNode(n, ctx, list); });
    list.forEach(function (b) { b.update(); });
    return { frag: copy, list: list };
  }

  function ifBinding(el, ctx) {
    var cond = (ONE_HOLE.exec(el.getAttribute('value') || '') || [])[1] || 'false';
    var tpl = takeChildren(el), anchors = replaceWithAnchors(el, 'if'), inner = null;
    return {
      update: function () {
        if (lookup(ctx, cond)) {
          if (!inner) {
            var made = instantiate(tpl, ctx);
            inner = made.list;
            anchors.end.parentNode.insertBefore(made.frag, anchors.end);
          } else {
            inner.forEach(function (b) { b.update(); });
          }
        } else if (inner) {
          removeBetween(anchors);
          inner = null;
        }
      }
    };
  }

  function forBinding(el, ctx) {
    var listPath = (ONE_HOLE.exec(el.getAttribute('list') || '') || [])[1];
    var as = el.getAttribute('as') || 'item';
    var tpl = takeChildren(el), anchors = replaceWithAnchors(el, 'for'), rows = [];
    return {
      update: function () {
        var items = (listPath && lookup(ctx, listPath)) || [];
        while (rows.length > items.length) {
          var gone = rows.pop();
          gone.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
        }
        items.forEach(function (item, i) {
          if (rows[i]) {
            rows[i].ctx.locals[as] = item;
            rows[i].list.forEach(function (b) { b.update(); });
            return;
          }
          var locals = {}; locals[as] = item;
          var rowCtx = { root: ctx.root, parent: ctx, locals: locals };
          var made = instantiate(tpl, rowCtx);
          var nodes = Array.prototype.slice.call(made.frag.childNodes);
          anchors.end.parentNode.insertBefore(made.frag, anchors.end);
          rows.push({ ctx: rowCtx, list: made.list, nodes: nodes });
        });
      }
    };
  }

  /* ---------- walking the markup ---------- */
  function bindElement(el, ctx, list) {
    var attrs = Array.prototype.slice.call(el.attributes);
    attrs.forEach(function (a) {
      var name = a.name, val = a.value;
      if (/^hint-/.test(name)) { el.removeAttribute(name); return; }
      if (!hasHole(val)) return;
      var single = ONE_HOLE.exec(val);
      if (/^on/.test(name) && single) {
        el.removeAttribute(name);
        var type = name.slice(2), path = single[1];
        el.addEventListener(type, function (e) {
          var fn = lookup(ctx, path);
          if (typeof fn === 'function') fn(e);
        }, type === 'wheel' || type === 'scroll' ? { passive: true } : false);
        return;
      }
      if (name === 'ref' && single) {
        el.removeAttribute(name);
        var refFn = lookup(ctx, single[1]);
        if (typeof refFn === 'function') refFn(el);
        return;
      }
      if (name === 'style') { el.removeAttribute('style'); list.push(styleBinding(el, val, ctx)); return; }
      list.push(attrBinding(el, name, val, ctx));
    });
  }

  function bindNode(node, ctx, list) {
    if (node.nodeType === 3) {
      if (hasHole(node.data)) list.push(textBinding(node, node.data, ctx));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === 'sc-if') { list.push(ifBinding(node, ctx)); return; }
    if (tag === 'sc-for') { list.push(forBinding(node, ctx)); return; }
    bindElement(node, ctx, list);
    Array.prototype.slice.call(node.childNodes).forEach(function (c) { bindNode(c, ctx, list); });
  }

  /* ---------- components ---------- */
  function Component(props) {
    this.props = props || {};
    this.state = {};
  }
  Component.prototype.setState = function (patch, cb) {
    this.state = Object.assign({}, this.state, patch);
    var self = this;
    if (cb) (this._cbs || (this._cbs = [])).push(cb);
    if (this._queued) return;
    this._queued = true;
    Promise.resolve().then(function () {
      self._queued = false;
      if (self._render) self._render();
      var cbs = self._cbs || [];
      self._cbs = [];
      cbs.forEach(function (f) { f(); });
    });
  };
  Component.prototype.renderVals = function () { return {}; };

  function mount(component, template, container) {
    var root = { vals: component.renderVals() };
    var ctx = { root: root, parent: null, locals: null };
    var made = instantiate(template.content, ctx);
    container.appendChild(made.frag);
    component._render = function () {
      root.vals = component.renderVals();
      made.list.forEach(function (b) { b.update(); });
    };
    if (component.componentDidMount) component.componentDidMount();
    return component;
  }

  window.Templ = { Component: Component, mount: mount };
})();
