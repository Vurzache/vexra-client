/* The character at the top: a Minecraft player drawn with WebGL, without any library. Window.VexraPlayer(canvas) gives
   { wear(skin), cape(index or -1), turn(degrees) }, or null where there is no WebGL. */
(function () {
  'use strict';
  var SKINS = 4, CAPES = 10;
  // Every part: corner on the skin, corner of its outer layer, size, the joint it moves around, its middle seen from there.
  var PARTS = {
    head: [0, 0, 32, 0, 8, 8, 8, 0, 24, 0, 0, 4, 0],
    body: [16, 16, 16, 32, 8, 12, 4, 0, 24, 0, 0, -6, 0],
    right: [40, 16, 40, 32, 4, 12, 4, -5, 22, 0, -1, -4, 0],
    left: [32, 48, 48, 48, 4, 12, 4, 5, 22, 0, 1, -4, 0],
    rightLeg: [0, 16, 0, 32, 4, 12, 4, -2, 12, 0, 0, -6, 0],
    leftLeg: [16, 48, 0, 48, 4, 12, 4, 2, 12, 0, 0, -6, 0]
  };
  var VERTEX = 'attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform mat4 view;uniform mat4 model;uniform vec4 at;varying vec2 uv;varying float light;' +
    'void main(){gl_Position=view*model*vec4(p,1.);uv=t*at.xy+at.zw;vec3 w=normalize((model*vec4(n,0.)).xyz);' +
    'light=.52+.42*max(0.,dot(w,normalize(vec3(-.35,.75,.75))))+.2*max(0.,dot(w,normalize(vec3(.8,.2,.4))));}';
  var FRAGMENT = 'precision mediump float;uniform sampler2D skin;varying vec2 uv;varying float light;' +
    'void main(){vec4 c=texture2D(skin,uv);if(c.a<.5)discard;gl_FragColor=vec4(c.rgb*min(light,1.12),1.);}';

  function times(a, b) {
    var out = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) for (var k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return out;
  }
  function move(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
  function aboutX(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  function aboutY(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  function aboutZ(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function lens(angle, wide, near, far) {
    var f = 1 / Math.tan(angle / 2);
    return new Float32Array([f / wide, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
  }

  /** A box as triangles: place, side and place on the picture of every corner. */
  function box(out, u, v, w, h, d, x, y, z, more) {
    var X = w / 2 + more, Y = h / 2 + more, Z = d / 2 + more;
    function side(n, a, b, c, e, left, top, wide, high) { // corners: top left, top right, bottom right, bottom left
      // A hair inside, or the edge shows a line of the next picture.
      var l = left + 0.02, r = left + wide - 0.02, t = top + 0.02, m = top + high - 0.02;
      var uv = [[l, t], [r, t], [r, m], [l, m]], all = [a, b, c, e];
      [0, 1, 2, 0, 2, 3].forEach(function (i) {
        out.push(all[i][0] + x, all[i][1] + y, all[i][2] + z, n[0], n[1], n[2], uv[i][0], uv[i][1]);
      });
    }
    side([0, 0, 1], [-X, Y, Z], [X, Y, Z], [X, -Y, Z], [-X, -Y, Z], u + d, v + d, w, h);
    side([0, 0, -1], [X, Y, -Z], [-X, Y, -Z], [-X, -Y, -Z], [X, -Y, -Z], u + 2 * d + w, v + d, w, h);
    side([-1, 0, 0], [-X, Y, -Z], [-X, Y, Z], [-X, -Y, Z], [-X, -Y, -Z], u, v + d, d, h);
    side([1, 0, 0], [X, Y, Z], [X, Y, -Z], [X, -Y, -Z], [X, -Y, Z], u + d + w, v + d, d, h);
    side([0, 1, 0], [-X, Y, -Z], [X, Y, -Z], [X, Y, Z], [-X, Y, Z], u + d, v, w, d);
    side([0, -1, 0], [-X, -Y, Z], [X, -Y, Z], [X, -Y, -Z], [-X, -Y, -Z], u + d + w, v, w, d);
  }

  window.VexraPlayer = function (canvas) {
    var gl = canvas.getContext('webgl', { antialias: true, alpha: true });
    if (!gl) return null;
    var program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(function (each) {
      var shader = gl.createShader(each[0]);
      gl.shaderSource(shader, each[1]);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    var at = {};
    ['view', 'model', 'at', 'skin'].forEach(function (name) { at[name] = gl.getUniformLocation(program, name); });

    var corners = [], pieces = {};
    Object.keys(PARTS).forEach(function (name) {
      var p = PARTS[name], from = corners.length / 8;
      box(corners, p[0], p[1], p[4], p[5], p[6], p[10], p[11], p[12], 0);
      box(corners, p[2], p[3], p[4], p[5], p[6], p[10], p[11], p[12], name === 'head' ? 0.5 : 0.27);
      pieces[name] = [from, corners.length / 8 - from];
    });
    var start = corners.length / 8;
    box(corners, 0, 0, 10, 16, 1, 0, -8, 0.5, 0);
    pieces.cape = [start, corners.length / 8 - start];
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
    [['p', 3, 0], ['n', 3, 12], ['t', 2, 24]].forEach(function (each) {
      var place = gl.getAttribLocation(program, each[0]);
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, each[1], gl.FLOAT, false, 32, each[2]);
    });
    gl.enable(gl.DEPTH_TEST);

    var pictures = {};
    function picture(name, address, sharp) {
      var image = new Image();
      image.onload = function () {
        pictures[name] = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, pictures[name]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (wrap) { gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE); });
        [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (filter) { gl.texParameteri(gl.TEXTURE_2D, filter, sharp ? gl.NEAREST : gl.LINEAR); });
        wake();
      };
      image.src = address;
    }
    picture('skins', 'art/skins.png?v=2', true);
    picture('capes', 'art/capes.png?v=2', false);

    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var skin = 0, cape = 0, seen = true, running = false, last = 0, age = 0;
    var facing = -24, wanted = -24, lookX = 0, lookY = 0, eyesX = 0, eyesY = 0, held = null;

    function draw() {
      var ratio = Math.min(window.devicePixelRatio || 1, 2), wide = Math.round(canvas.clientWidth * ratio), high = Math.round(canvas.clientHeight * ratio);
      if (!wide || !high) return;
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.viewport(0, 0, wide, high);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // Far enough away that the whole player fits, also into a narrow picture.
      var far = Math.max(74, 50 / (wide / high) * 0.95);
      gl.uniformMatrix4fv(at.view, false, times(lens(0.46, wide / high, 10, 300), times(move(0, 0, -far), times(aboutX(0.1), move(0, -16.2, 0)))));
      var whole = aboutY((facing + eyesX * 14) * Math.PI / 180), turn = Math.PI / 180;
      // The way the game lets the arms of somebody who stands sway.
      var swing = Math.cos(age * 0.09) * 0.05 + 0.05, nod = Math.sin(age * 0.067) * 0.05;
      var bends = {
        head: times(aboutY(eyesX * 26 * turn), aboutX(eyesY * 18 * turn)), body: null,
        right: times(aboutZ(-swing), aboutX(nod)), left: times(aboutZ(swing), aboutX(-nod)), rightLeg: null, leftLeg: null
      };
      gl.uniform1i(at.skin, 0);
      gl.bindTexture(gl.TEXTURE_2D, pictures.skins);
      gl.uniform4f(at.at, 1 / (64 * SKINS), 1 / 64, skin / SKINS, 0);
      Object.keys(PARTS).forEach(function (name) {
        var p = PARTS[name], model = times(whole, move(p[7], p[8], p[9]));
        piece(name, bends[name] ? times(model, bends[name]) : model);
      });
      if (cape >= 0 && pictures.capes) {
        gl.bindTexture(gl.TEXTURE_2D, pictures.capes);
        gl.uniform4f(at.at, 1 / 22, 1 / (17 * CAPES), 0, cape / CAPES);
        piece('cape', times(times(whole, move(0, 24, -2.3)), times(aboutX((7 + Math.sin(age * 0.06) * 1.2) * turn), aboutY(Math.PI))));
      }
    }
    function piece(name, model) {
      gl.uniformMatrix4fv(at.model, false, model);
      gl.drawArrays(gl.TRIANGLES, pieces[name][0], pieces[name][1]);
    }

    function frame(now) {
      var passed = Math.min(0.1, (now - last) / 1000), ease = still ? 1 : 1 - Math.exp(-passed * 9);
      last = now;
      if (!still) age += passed * 20;
      facing += (wanted - facing) * ease;
      eyesX += (lookX - eyesX) * ease;
      eyesY += (lookY - eyesY) * ease;
      draw();
      running = seen && !document.hidden && (!still || Math.abs(wanted - facing) > 0.1);
      if (running) requestAnimationFrame(frame);
    }
    function wake() {
      if (!pictures.skins || running) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }

    new IntersectionObserver(function (entries) { seen = entries[entries.length - 1].isIntersecting; if (seen) wake(); }).observe(canvas);
    new ResizeObserver(wake).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    // It looks at the mouse, as it does in the client. A finger is only there while it turns the player.
    window.addEventListener('pointermove', function (event) {
      if (held !== null || event.pointerType === 'touch' || still) return;
      var place = canvas.getBoundingClientRect();
      lookX = Math.atan((event.clientX - place.left - place.width / 2) / 260) / 1.57;
      lookY = Math.atan((event.clientY - place.top - place.height * 0.24) / 260) / 1.57;
      // From behind, the other way round.
      if (Math.cos(wanted * Math.PI / 180) < 0) lookX = -lookX * 0.4;
    });
    canvas.addEventListener('pointerdown', function (event) { held = event.clientX; canvas.setPointerCapture(event.pointerId); });
    canvas.addEventListener('pointermove', function (event) {
      if (held === null) return;
      wanted += (event.clientX - held) * 0.7;
      held = event.clientX;
      wake();
    });
    ['pointerup', 'pointercancel'].forEach(function (name) { canvas.addEventListener(name, function () { held = null; }); });
    canvas.addEventListener('keydown', function (event) {
      var way = { ArrowLeft: -30, ArrowRight: 30 }[event.key];
      if (!way) return;
      wanted += way;
      event.preventDefault();
      wake();
    });

    return {
      wear: function (index) { skin = index; wake(); },
      cape: function (index) { cape = index; wake(); },
      /** Turns the shorter way round. */
      turn: function (degrees) { wanted += ((degrees - wanted) % 360 + 540) % 360 - 180; lookX = lookX * 0.4; wake(); }
    };
  };
})();
