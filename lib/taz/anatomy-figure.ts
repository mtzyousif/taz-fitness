/* Vendored from the anatomy library delivery (taz-anatomy-v6/figure.js).
   Plain SVG strings, no libraries: the front and back figure with 22 named muscle
   layers. State is a class on each layer (is-primary / is-secondary), never inline fill.
   Kept as vendored artwork code, so type checking is off for this file only. */
// @ts-nocheck

  'use strict';
  var MUSCLES = ['neck','traps','chest','anterior-deltoid','lateral-deltoid',
    'posterior-deltoid','biceps','triceps','forearms','serratus','abs',
    'obliques','lats','rhomboids','lower-back','hip-flexors','glutes',
    'quads','adductors','hamstrings','calves','shins'];
  function layer(id, inner, o) {
    var cls = 'muscle';
    if (o.primary.indexOf(id) >= 0) cls += ' is-primary';
    else if (o.secondary.indexOf(id) >= 0) cls += ' is-secondary';
    else if (o.dimRest && (o.primary.length || o.secondary.length)) cls += ' is-dim';
    return '<g id="' + o.prefix + '-' + id + '" class="' + cls +
      '" data-muscle="' + id + '">' + inner + '</g>';
  }
  function pair(d) {
    return '<path d="' + d + '"/><path d="' + d +
      '" transform="translate(320 0) scale(-1 1)"/>';
  }
  function opts(o) {
    o = o || {};
    return { prefix: o.prefix || 'fig', primary: o.primary || [],
      secondary: o.secondary || [], dimRest: !!o.dimRest, title: o.title || '' };
  }
  function defs(p) {
    return '<defs><linearGradient id="' + p + '-skin" x1="0" y1="0" x2="1" y2="0.35">' +
      '<stop offset="0" stop-color="#e6e6e6"/><stop offset="0.45" stop-color="#c9c9c9"/>' +
      '<stop offset="1" stop-color="#8f8f8f"/></linearGradient></defs>';
  }
  function base(p) {
    var skin = 'class="figure-skin" style="fill:url(#' + p + '-skin)"';
    return '<g>' +
      '<path ' + skin + ' d="M102 104 C84 128 74 158 76 190 L96 196 C96 166 102 136 114 116 Z"/>' +
      '<path ' + skin + ' d="M218 104 C236 128 246 158 244 190 L224 196 C224 166 218 136 206 116 Z"/>' +
      '<path ' + skin + ' d="M76 190 C68 218 66 244 70 268 L88 266 C86 240 88 216 96 196 Z"/>' +
      '<path ' + skin + ' d="M244 190 C252 218 254 244 250 268 L232 266 C234 240 232 216 224 196 Z"/>' +
      '<path ' + skin + ' d="M70 268 C64 282 66 296 74 300 C82 302 88 292 88 266 Z"/>' +
      '<path ' + skin + ' d="M250 268 C256 282 254 296 246 300 C238 302 232 292 232 266 Z"/>' +
      '<path ' + skin + ' d="M116 258 C106 292 108 326 120 354 L148 352 C146 320 146 288 150 262 Z"/>' +
      '<path ' + skin + ' d="M204 258 C214 292 212 326 200 354 L172 352 C174 320 174 288 170 262 Z"/>' +
      '<path ' + skin + ' d="M120 354 C114 388 116 420 122 448 L142 448 C144 416 146 384 148 352 Z"/>' +
      '<path ' + skin + ' d="M200 354 C206 388 204 420 198 448 L178 448 C176 416 174 384 172 352 Z"/>' +
      '<path ' + skin + ' d="M118 448 h26 v13 h-36 q-3-13 10-13Z"/>' +
      '<path ' + skin + ' d="M176 448 h26 q13 0 10 13 h-36Z"/>' +
      /* torso: ribcage wide, waist narrow, pelvis */
      '<path ' + skin + ' d="M104 100 C122 88 142 84 160 84 C178 84 198 88 216 100' +
      ' C212 134 206 162 198 186 C192 206 192 224 198 242 C206 258 208 268 202 276' +
      ' C186 286 134 286 118 276 C112 268 114 258 122 242 C128 224 128 206 122 186' +
      ' C114 162 108 134 104 100 Z"/>' +
      '<path class="shade-light" d="M116 104 C134 94 160 92 186 98 C160 100 134 106 120 118 Z"/>' +
      '<path class="shade-dark" d="M198 186 C192 210 194 232 202 252 L190 258 C184 234 184 208 190 188 Z"/>' +
      /* neck into traps, head with jaw */
      '<path ' + skin + ' d="M146 62 h28 l6 30 C170 100 150 100 140 92 Z"/>' +
      '<path ' + skin + ' d="M138 16 C152 8 170 12 178 26 C184 38 182 52 176 62' +
      ' L172 74 C164 82 150 82 143 74 L138 60 C132 46 132 26 138 16 Z"/>' +
      '<path class="shade-light" d="M142 22 C152 15 166 16 174 25 C162 20 150 22 143 30 Z"/>' +
      '<path d="M136 34 C140 18 156 10 170 16 C158 20 148 30 145 46 C142 58 144 68 148 76' +
      ' C140 66 134 50 136 34 Z" fill="#333"/>' +
      '<path class="groove-line" d="M146 74 C154 80 166 80 173 73 M150 52 q5 3 10 0 M168 52 q5 3 10 0"/>' +
      '</g>';
  }
  function front(o) {
    o = opts(o);
    var s = '<svg viewBox="0 0 320 480" role="img" aria-label="' +
      (o.title || 'Human figure, front view') + '" xmlns="http://www.w3.org/2000/svg">' +
      defs(o.prefix) + base(o.prefix);
    s += layer('neck', '<path d="M147 64 h26 l5 26 q-18 8-36 0 Z"/>', o);
    s += layer('traps', pair('M146 80 L106 100 L120 118 L150 98 Z') +
      '<path class="shade-light" d="M146 82 L118 98 L128 108 L148 94 Z"/>', o);
    s += layer('chest', pair(
      'M158 104 C140 95 116 99 106 115 C99 130 106 148 124 155 C138 160 152 158 158 152 Z') +
      '<path class="shade-light" d="M152 106 C138 100 120 103 112 114 C126 108 142 108 154 114 Z"/>' +
      '<path class="groove-line" d="M160 102 V154 M106 146 C122 160 144 163 158 155' +
      ' M214 146 C198 160 176 163 162 155"/>', o);
    s += layer('anterior-deltoid', pair(
      'M106 96 C90 100 80 114 82 130 C84 145 97 152 109 146 C119 134 119 106 106 96 Z') +
      '<path class="shade-light" d="M104 100 C94 104 88 114 89 126 C94 114 101 106 110 102 Z"/>', o);
    s += layer('lateral-deltoid', pair(
      'M86 102 C75 110 71 126 76 141 L89 136 C84 124 83 112 86 102 Z'), o);
    s += layer('biceps', pair(
      'M98 142 C87 158 82 178 85 194 C92 200 101 195 104 182 C107 165 105 149 98 142 Z') +
      '<path class="shade-light" d="M96 148 C90 160 87 176 89 188 C92 174 95 160 100 150 Z"/>', o);
    s += layer('triceps', pair(
      'M83 140 C74 157 70 178 75 194 L86 192 C82 174 81 155 83 140 Z'), o);
    s += layer('forearms', pair(
      'M78 196 C69 216 66 240 70 264 L84 263 C83 238 86 215 92 200 Z') +
      '<path class="groove-line" d="M80 204 C75 224 74 244 76 260"/>', o);
    s += layer('serratus', pair(
      'M108 156 l14 6 -13 7 Z M107 172 l14 6 -13 7 Z M109 188 l13 6 -12 6 Z'), o);
    s += layer('obliques', pair(
      'M116 160 C112 188 116 216 127 236 L141 228 C134 204 132 180 136 162 Z') +
      '<path class="shade-dark" d="M118 168 C115 192 118 214 126 230 L133 225 C127 206 125 186 127 168 Z"/>', o);
    s += layer('abs',
      '<path d="M140 160 C150 155 170 155 180 160 L178 232 C168 240 152 240 142 232 Z"/>' +
      '<path class="groove-line" d="M160 158 V236 M142 182 H178 M142 206 H178"/>' +
      '<path class="shade-light" d="M146 164 C154 160 166 160 174 164 L173 176 C164 172 154 172 147 176 Z"/>', o);
    s += layer('hip-flexors', pair('M124 240 L156 240 L150 270 L132 264 Z'), o);
    s += layer('quads', pair(
      'M112 262 C104 296 107 330 121 354 C135 360 148 348 150 322 C152 296 147 272 138 258 Z') +
      '<path class="shade-light" d="M120 272 C114 298 116 326 126 346 C120 322 120 296 126 274 Z"/>' +
      '<path class="groove-line" d="M132 268 C128 296 129 324 136 348"/>', o);
    s += layer('adductors', pair(
      'M150 268 C156 296 156 328 149 350 L138 343 C142 318 142 292 138 272 Z'), o);
    s += layer('calves', pair(
      'M108 362 C104 390 106 418 114 440 L122 435 C116 412 114 386 116 364 Z'), o);
    s += layer('shins', pair(
      'M118 356 C114 388 116 422 122 446 L136 446 C138 416 136 384 132 358 Z') +
      '<path class="groove-line" d="M126 364 C123 392 124 420 128 442"/>', o);
    return s + '</svg>';
  }
  function back(o) {
    o = opts(o);
    var s = '<svg viewBox="0 0 320 480" role="img" aria-label="' +
      (o.title || 'Human figure, back view') + '" xmlns="http://www.w3.org/2000/svg">' +
      defs(o.prefix) + base(o.prefix);
    s += layer('neck', '<path d="M147 64 h26 l5 26 q-18 8-36 0 Z"/>', o);
    s += layer('traps',
      '<path d="M160 78 L112 101 L128 152 L160 172 L192 152 L208 101 Z"/>' +
      '<path class="shade-light" d="M160 84 L128 102 L138 138 L160 152 L182 138 L192 102 Z"/>' +
      '<path class="groove-line" d="M160 84 V168"/>', o);
    s += layer('posterior-deltoid', pair(
      'M106 96 C90 100 80 114 82 130 C84 145 97 152 109 146 C119 134 119 106 106 96 Z'), o);
    s += layer('lateral-deltoid', pair(
      'M86 102 C75 110 71 126 76 141 L89 136 C84 124 83 112 86 102 Z'), o);
    s += layer('triceps', pair(
      'M99 140 C86 157 80 179 84 196 C93 203 104 197 107 182 C110 163 108 147 99 140 Z') +
      '<path class="groove-line" d="M95 148 C89 164 87 180 90 192"/>', o);
    s += layer('biceps', pair(
      'M83 140 C74 157 70 178 75 194 L86 192 C82 174 81 155 83 140 Z'), o);
    s += layer('forearms', pair(
      'M78 196 C69 216 66 240 70 264 L84 263 C83 238 86 215 92 200 Z') +
      '<path class="groove-line" d="M80 204 C75 224 74 244 76 260"/>', o);
    s += layer('rhomboids', '<path d="M138 150 h44 l-8 38 h-28 Z"/>', o);
    s += layer('lats', pair(
      'M128 140 C112 170 114 212 134 242 L154 228 C142 198 140 166 146 142 Z') +
      '<path class="shade-light" d="M130 150 C120 176 122 206 136 230 C126 204 124 176 132 152 Z"/>', o);
    s += layer('obliques', pair(
      'M116 198 C114 218 118 234 126 244 L137 237 C131 222 129 208 130 196 Z'), o);
    s += layer('lower-back', '<path d="M142 216 h36 l6 40 h-48 Z"/>' +
      '<path class="groove-line" d="M160 220 V252"/>', o);
    s += layer('glutes', pair(
      'M110 250 C101 276 110 302 132 309 C149 313 159 299 158 278 C157 259 146 246 129 244 Z') +
      '<path class="shade-light" d="M118 258 C112 276 116 294 128 302 C120 288 118 272 122 258 Z"/>' +
      '<path class="groove-line" d="M112 298 C126 310 146 312 158 302"/>', o);
    s += layer('hamstrings', pair(
      'M111 308 C105 330 109 350 122 360 C136 362 147 349 148 328 C149 314 142 304 130 302 Z') +
      '<path class="groove-line" d="M129 310 C126 328 127 344 132 356"/>', o);
    s += layer('adductors', pair(
      'M150 304 C155 324 155 344 149 357 L140 351 C143 335 143 319 141 307 Z'), o);
    s += layer('calves', pair(
      'M112 362 C104 390 109 420 124 439 C137 441 146 423 144 396 C142 374 130 358 112 362 Z') +
      '<path class="groove-line" d="M128 366 C126 390 127 414 131 434"/>', o);
    s += layer('shins', pair('M126 418 h9 l2 28 h-13 Z'), o);
    return s + '</svg>';
  }
  function setState(root, primary, secondary) {
    primary = primary || []; secondary = secondary || [];
    root.querySelectorAll('.muscle').forEach(function (el) {
      var id = el.getAttribute('data-muscle');
      el.classList.toggle('is-primary', primary.indexOf(id) >= 0);
      el.classList.toggle('is-secondary', secondary.indexOf(id) >= 0);
    });
  }
  export const TazFigure = { muscles: MUSCLES, front, back, setState };
