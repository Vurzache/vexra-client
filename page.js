(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var all = function (selector, from) { return Array.prototype.slice.call((from || document).querySelectorAll(selector)); };

  /** Buttons of which one is pressed: the first, or the one at that place. */
  function choice(box, buttons, pick, first) {
    buttons.forEach(function (button) {
      button.type = 'button';
      button.addEventListener('click', function () {
        buttons.forEach(function (other) { other.setAttribute('aria-pressed', String(other === button)); });
        pick(button);
      });
      box.appendChild(button);
    });
    buttons[first || 0].setAttribute('aria-pressed', 'true');
  }
  function button(name, inside, number) {
    var made = document.createElement('button');
    if (inside) {
      var picture = document.createElement('i');
      if (number !== undefined) picture.style.setProperty(inside, number);
      made.appendChild(picture);
      made.setAttribute('aria-label', name);
      made.title = name;
    } else {
      made.textContent = name;
    }
    made.setAttribute('aria-pressed', 'false');
    return made;
  }

  // The character and what it wears. The names of the capes are those in the client.
  var player = window.VexraPlayer ? window.VexraPlayer($('player')) : null;
  if (player) {
    choice($('skins'), ['Scout', 'Blossom', 'Frost', 'Blaze'].map(function (name, i) { return button(name, '--n', i); }), function (picked) {
      player.wear(all('button', $('skins')).indexOf(picked));
      player.turn(-24);
    }, 3);
    var bare = button('No cape', '--n', 0);
    bare.className = 'bare';
    choice($('capes'), ['Vexra', 'Night', 'Snow', 'Fire', 'Royal', 'Toxic', 'Ice', 'Rose', 'Arena', 'Gold'].map(function (name, i) { return button(name, '--n', i); }).concat(bare), function (picked) {
      var index = all('button', $('capes')).indexOf(picked);
      player.cape(index < 10 ? index : -1);
      player.turn(index < 10 ? 158 : -24);
    }, 8);
    player.wear(3);
    player.cape(8);
  } else {
    all('.dressing')[0].hidden = true;
  }

  // Only a PC can do something with the file.
  var system = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.userAgent;
  if (!/windows|win32|win64/i.test(system) || /windows phone/i.test(system)) {
    all('a.get').forEach(function (link) {
      link.removeAttribute('download');
      link.href = location.href.split('#')[0];
      link.firstChild.textContent = 'Copy the link for your PC';
      link.lastChild.textContent = 'The client runs on Windows';
      link.addEventListener('click', function (event) {
        event.preventDefault();
        navigator.clipboard.writeText(link.href).then(function () { link.firstChild.textContent = 'Copied'; }, function () { link.firstChild.textContent = link.href; });
      });
    });
  } else {
    all('a.get').forEach(function (link) {
      link.addEventListener('click', function () {
        all('.started')[0].textContent = 'Your download has started. Here is how to go on.';
        setTimeout(function () { $('download').scrollIntoView(); }, 300);
      });
    });
  }

  hud();
  tour();
  mods();

  function hud() {
    var stage = $('stage'), seen = false, tints = [['White', '#ffffff'], ['Aqua', '#55ffff'], ['Ice', '#b9e3ff'], ['Pink', '#ffb5d6'], ['Amber', '#ffd98a'], ['Green', '#b2f2b0']];
    var guide = all('.guide', stage)[0], pieces = [], clicks = { left: [], right: [] };
    stage.classList.add('boxed');

    /** Where a piece goes at first: 0 is the left or upper edge, 1 the other one, and the distance from it in pixels. */
    function piece(name, html, x, y, wide) {
      var made = document.createElement('div');
      made.className = 'piece' + (wide ? ' ' + wide : '');
      made.innerHTML = html;
      made.tabIndex = 0;
      made.setAttribute('role', 'group');
      made.setAttribute('aria-label', name + '. Drag it or use the arrow keys to move it.');
      stage.insertBefore(made, guide);
      var one = { box: made, home: [x, y], x: x, y: y };
      pieces.push(one);
      place(one);
      made.addEventListener('pointerdown', function (event) {
        if (event.button !== 0) return;
        var spot = made.getBoundingClientRect(), dx = event.clientX - spot.left, dy = event.clientY - spot.top;
        made.setPointerCapture(event.pointerId);
        made.onpointermove = function (moved) {
          var frame = stage.getBoundingClientRect();
          put(one, moved.clientX - frame.left - dx, moved.clientY - frame.top - dy, !moved.shiftKey);
        };
      });
      ['pointerup', 'pointercancel'].forEach(function (end) { made.addEventListener(end, function () { made.onpointermove = null; guide.hidden = true; }); });
      made.addEventListener('contextmenu', function (event) { event.preventDefault(); one.x = x; one.y = y; place(one); });
      made.addEventListener('keydown', function (event) {
        var way = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[event.key];
        if (!way) return;
        event.preventDefault();
        put(one, made.offsetLeft + way[0], made.offsetTop + way[1], false);
      });
      return made;
    }

    /** A place is kept as a part of the free room, so it stays right in any size of window. */
    function place(one) {
      var gap = 16, freeX = stage.clientWidth - one.box.offsetWidth - 2 * gap, freeY = stage.clientHeight - one.box.offsetHeight - 2 * gap;
      one.box.style.left = Math.round(gap + one.x * freeX) + 'px';
      one.box.style.top = Math.round(gap + one.y * freeY) + 'px';
    }
    function put(one, x, y, snaps) {
      var gap = 16, box = one.box, freeX = stage.clientWidth - box.offsetWidth - 2 * gap, freeY = stage.clientHeight - box.offsetHeight - 2 * gap;
      var line = null;
      if (snaps) pieces.forEach(function (other) {
        if (other === one) return;
        [[other.box.offsetLeft, x], [other.box.offsetLeft + other.box.offsetWidth, x + box.offsetWidth]].forEach(function (pair) {
          if (!line && Math.abs(pair[0] - pair[1]) < 6) { x += pair[0] - pair[1]; line = [pair[0], 0]; }
        });
      });
      if (snaps && !line) pieces.forEach(function (other) {
        if (other !== one && !line && Math.abs(other.box.offsetTop - y) < 6) { y = other.box.offsetTop; line = [0, y]; }
      });
      if (snaps && !line && Math.abs(x + box.offsetWidth / 2 - stage.clientWidth / 2) < 6) { x = (stage.clientWidth - box.offsetWidth) / 2; line = [stage.clientWidth / 2, 0]; }
      guide.hidden = !line;
      if (line) guide.style.cssText = line[0] ? 'left:' + line[0] + 'px;top:0;bottom:0;width:1px' : 'top:' + line[1] + 'px;left:0;right:0;height:1px';
      one.x = Math.min(1, Math.max(0, (x - gap) / freeX));
      one.y = Math.min(1, Math.max(0, (y - gap) / freeY));
      place(one);
    }

    var small = stage.clientWidth < 620;
    var fps = piece('FPS', 'FPS: <b>60</b>', 0, 0).lastChild;
    var cps = piece('CPS', 'CPS: <b>0 | 0</b>', 0, small ? 0.085 : 0.07).lastChild;
    var clock = piece('Clock', 'Time: <b>00:00</b>', 1, 0).lastChild;
    var sprint = piece('Toggle Sprint', '<b>Sprint Toggled</b>', small ? 0.5 : 1, small ? 0.17 : 0.07).lastChild;
    var keys = piece('Keystrokes', '<span class="w">W</span><span>A</span><span>S</span><span>D</span><span class="half">LMB<small>0 CPS</small></span><span class="half">RMB<small>0 CPS</small></span><span class="space"></span>', small ? 0.5 : 0, small ? 0.48 : 0.52, 'keys');
    var caps = all('span', keys), named = { KeyW: caps[0], KeyA: caps[1], KeyS: caps[2], KeyD: caps[3], Space: caps[6] };

    function near(on) { stage.classList.toggle('near', on); }
    function key(event, down) {
      if (!seen || /^(INPUT|TEXTAREA)$/.test(event.target.tagName) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (named[event.code]) {
        named[event.code].classList.toggle('on', down);
        if (event.code === 'KeyW') sprint.textContent = down ? 'Sprinting (Toggled)' : 'Sprint Toggled';
      }
      if (event.code === 'KeyC') near(down);
    }
    addEventListener('keydown', function (event) { key(event, true); });
    addEventListener('keyup', function (event) { key(event, false); });
    addEventListener('blur', function () { near(false); caps.forEach(function (cap) { cap.classList.remove('on'); }); });

    stage.addEventListener('pointerdown', function (event) {
      if (event.target.closest('.bar') || event.button === 1) return;
      var right = event.button === 2;
      clicks[right ? 'right' : 'left'].push(performance.now());
      caps[right ? 5 : 4].classList.add('on');
      count();
    });
    addEventListener('pointerup', function () { caps[4].classList.remove('on'); caps[5].classList.remove('on'); });
    stage.addEventListener('contextmenu', function (event) { event.preventDefault(); });

    function count() {
      var now = performance.now();
      ['left', 'right'].forEach(function (side, i) {
        clicks[side] = clicks[side].filter(function (time) { return now - time < 1000; });
        caps[4 + i].lastChild.textContent = clicks[side].length + ' CPS';
      });
      cps.textContent = clicks.left.length + ' | ' + clicks.right.length;
    }
    var frames = 0, since = 0;
    function frame(now) {
      if (!seen) return;
      frames++;
      if (now - since >= 500) {
        if (since && now - since < 2000) fps.textContent = Math.round(frames * 1000 / (now - since));
        frames = 0;
        since = now;
        clock.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      }
      count();
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(function (entries) {
      var before = seen;
      seen = entries[entries.length - 1].isIntersecting;
      if (seen && !before) { since = 0; frames = 0; requestAnimationFrame(frame); }
    }, { threshold: 0.2 }).observe(stage);
    // Also when a piece gets wider, such as Sprint Toggled while W is held.
    var watch = new ResizeObserver(function () { pieces.forEach(place); });
    watch.observe(stage);
    pieces.forEach(function (one) { watch.observe(one.box); });

    choice($('tints'), tints.map(function (tint) { var made = button(tint[0], '--c', tint[1]); made.className = 'tint'; return made; }), function (picked) {
      stage.style.setProperty('--tint', picked.firstChild.style.getPropertyValue('--c'));
    });
    $('boxes').addEventListener('click', function () { this.setAttribute('aria-pressed', String(stage.classList.toggle('boxed'))); });
    $('zoom').addEventListener('pointerdown', function () { near(true); });
    ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (end) { $('zoom').addEventListener(end, function () { near(false); }); });
    $('zoom').addEventListener('keydown', function (event) { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); near(true); } });
    $('zoom').addEventListener('keyup', function () { near(false); });
    $('back').addEventListener('click', function () { pieces.forEach(function (one) { one.x = one.home[0]; one.y = one.home[1]; place(one); }); });
  }

  /** Next to each other there is room for one picture; without this script they stand below each other. */
  function tour() {
    var box = all('.tour')[0], parts = all('article', box);
    box.classList.add('tabs');
    parts.forEach(function (part) {
      var title = part.querySelector('h3'), made = document.createElement('button');
      made.type = 'button';
      made.textContent = title.textContent;
      title.textContent = '';
      title.appendChild(made);
      made.addEventListener('click', function () { open(part); });
    });
    open(parts[0]);

    function open(chosen) {
      parts.forEach(function (part) {
        part.classList.toggle('open', part === chosen);
        part.querySelector('button').setAttribute('aria-pressed', String(part === chosen));
      });
    }
  }

  function mods() {
    var FIRST = 12, list = all('#list li'), kind = 'All', open = false, search = $('search'), more = $('more');
    all('.filter')[0].hidden = false;
    choice($('kinds'), ['All', 'HUD', 'Gameplay', 'Visuals'].map(function (name) { return button(name); }), function (picked) { kind = picked.textContent; show(); });
    search.addEventListener('input', show);
    more.addEventListener('click', function () { open = true; show(); list[FIRST].tabIndex = -1; list[FIRST].focus({ preventScroll: true }); });
    show();

    function show() {
      var words = search.value.trim().toLowerCase(), found = 0, plain = kind === 'All' && !words;
      list.forEach(function (mod) {
        var fits = (kind === 'All' || mod.dataset.kind === kind) && mod.textContent.toLowerCase().indexOf(words) >= 0;
        if (fits) found++;
        mod.hidden = !fits || plain && !open && found > FIRST;
      });
      more.hidden = !plain || open;
      all('.none')[0].hidden = found > 0;
    }
  }
})();
