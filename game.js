// ── CONFIG ────────────────────────────────────────────────────────────────────
var GRID = 20, COLS = 24, ROWS = 24;
var BASE_SPEED = 150, MIN_SPEED = 60, SPEED_STEP = 15, SCORE_PER_LVL = 5;
var BONUS_POINTS = 3, BONUS_CHANCE = 2, BONUS_MS = 4000;

// ── STATE ─────────────────────────────────────────────────────────────────────
var snake, dir, nextDir, food, bonus, portals;
var score, best, level, gameLoop, paused, dead;
var bonusTimer, frameCount, portalPulse;

// ── CANVAS ────────────────────────────────────────────────────────────────────
var canvas  = document.getElementById('gameCanvas');
var ctx     = canvas.getContext('2d');

// ── UTILS ─────────────────────────────────────────────────────────────────────
function rnd(n)    { return Math.floor(Math.random() * n); }
function eq(a, b)  { return a.x === b.x && a.y === b.y; }
function getSpeed(){ return Math.max(MIN_SPEED, BASE_SPEED - (level - 1) * SPEED_STEP); }

function randomCell(exclude) {
  var cell;
  do { cell = { x: rnd(COLS), y: rnd(ROWS) }; }
  while (exclude.some(function(e){ return eq(e, cell); }));
  return cell;
}

// ── INIT ──────────────────────────────────────────────────────────────────────
function initGame() {
  snake       = [{ x:10, y:10 }, { x:9, y:10 }, { x:8, y:10 }];
  dir         = { x:1, y:0 };
  nextDir     = { x:1, y:0 };
  score       = 0;
  level       = 1;
  paused      = false;
  dead        = false;
  frameCount  = 0;
  bonus       = null;
  best        = parseInt(localStorage.getItem('snakeBest') || '0');
  if (bonusTimer) clearTimeout(bonusTimer);
  food    = randomCell(snake);
  portals = makePortals();
  updateHUD();
}

function makePortals() {
  var ex = snake.concat([food]).filter(Boolean);
  var a  = randomCell(ex);
  var b  = randomCell(ex.concat([a]));
  return [a, b];
}

// ── GAME LOOP ─────────────────────────────────────────────────────────────────
function startGame() {
  hideOverlay();
  initGame();
  if (gameLoop) clearInterval(gameLoop);
  gameLoop = setInterval(tick, getSpeed());
}

function tick() {
  if (paused || dead) return;
  frameCount++;
  moveSnake();
  draw();
  if (!bonus && score > 0 && rnd(100) < BONUS_CHANCE) spawnBonus();
}

// ── MOVEMENT ──────────────────────────────────────────────────────────────────
function moveSnake() {
  dir = { x: nextDir.x, y: nextDir.y };

  var head = {
    x: (snake[0].x + dir.x + COLS) % COLS,
    y: (snake[0].y + dir.y + ROWS) % ROWS
  };

  // Portal check
  var portal = portals.filter(function(p){ return eq(p, head); })[0];
  if (portal) {
    var other = portals.filter(function(p){ return p !== portal; })[0];
    head.x = (other.x + dir.x + COLS) % COLS;
    head.y = (other.y + dir.y + ROWS) % ROWS;
    burst(other.x * GRID + GRID/2, other.y * GRID + GRID/2, '#b400ff', 12);
    portals = makePortals();
  }

  // Self-collision
  if (snake.some(function(s){ return eq(s, head); })) { die(); return; }

  snake.unshift(head);

  if (eq(head, food)) {
    score++;
    burst(food.x * GRID + GRID/2, food.y * GRID + GRID/2, '#ff006e', 8);
    food = randomCell(snake.concat(portals));
    levelUp();
  } else if (bonus && eq(head, bonus)) {
    score += BONUS_POINTS;
    burst(bonus.x * GRID + GRID/2, bonus.y * GRID + GRID/2, '#ffd700', 16);
    bonus = null;
    if (bonusTimer) clearTimeout(bonusTimer);
    levelUp();
  } else {
    snake.pop();
  }

  updateHUD();
}

function levelUp() {
  var newLevel = Math.floor(score / SCORE_PER_LVL) + 1;
  if (newLevel > level) {
    level = newLevel;
    clearInterval(gameLoop);
    gameLoop = setInterval(tick, getSpeed());
    var badge = document.getElementById('levelBadge');
    badge.textContent = 'LVL ' + level;
    badge.classList.add('flash');
    setTimeout(function(){ badge.classList.remove('flash'); }, 800);
  }
}

function die() {
  dead = true;
  clearInterval(gameLoop);
  if (score > best) {
    best = score;
    localStorage.setItem('snakeBest', best);
  }
  snake.forEach(function(s){
    for (var i = 0; i < 2; i++)
      burst(s.x * GRID + GRID/2, s.y * GRID + GRID/2, '#ff006e', 3 + rnd(4));
  });
  setTimeout(showGameOver, 400);
}

// ── BONUS ─────────────────────────────────────────────────────────────────────
function spawnBonus() {
  var ex = snake.concat([food]).concat(portals);
  bonus = randomCell(ex);
  bonus.born     = frameCount;
  bonus.lifetime = Math.round(BONUS_MS / getSpeed());
  bonusTimer = setTimeout(function(){ bonus = null; }, BONUS_MS);
}

// ── DRAW ──────────────────────────────────────────────────────────────────────
portalPulse = 0;

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawPortals();
  drawFood();
  if (bonus) drawBonus();
  drawSnake();
  portalPulse += 0.08;
}

function drawGrid() {
  ctx.strokeStyle = 'rgba(0,255,136,0.04)';
  ctx.lineWidth = 0.5;
  for (var x = 0; x <= COLS; x++) {
    ctx.beginPath(); ctx.moveTo(x*GRID,0); ctx.lineTo(x*GRID,canvas.height); ctx.stroke();
  }
  for (var y = 0; y <= ROWS; y++) {
    ctx.beginPath(); ctx.moveTo(0,y*GRID); ctx.lineTo(canvas.width,y*GRID); ctx.stroke();
  }
}

function drawSnake() {
  snake.forEach(function(seg, i) {
    var t   = i / snake.length;
    var pad = i === 0 ? 1 : 2;

    if (i === 0) {
      ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 18; ctx.fillStyle = '#00ff88';
    } else {
      var g = Math.floor(200 + 55*(1-t)), b = Math.floor(100 + 50*(1-t));
      ctx.shadowColor = '#00ff88'; ctx.shadowBlur = 8;
      ctx.fillStyle = 'rgba(0,'+g+','+b+','+(1-t*0.5)+')';
    }
    rrect(seg.x*GRID+pad, seg.y*GRID+pad, GRID-pad*2, GRID-pad*2, 3);
    ctx.fill();

    if (i > 0) {
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(3,3,16,0.6)'; ctx.lineWidth = 1;
      rrect(seg.x*GRID+pad, seg.y*GRID+pad, GRID-pad*2, GRID-pad*2, 3); ctx.stroke();
    }
  });

  // Eyes
  if (snake.length) {
    ctx.shadowBlur = 0;
    var h = snake[0];
    var cx = h.x*GRID+GRID/2, cy = h.y*GRID+GRID/2;
    var ex1=cx+dir.y*3-dir.x*3, ey1=cy-dir.x*3-dir.y*3;
    var ex2=cx-dir.y*3-dir.x*3, ey2=cy+dir.x*3-dir.y*3;
    ctx.fillStyle='#030310';
    ctx.beginPath(); ctx.arc(ex1,ey1,2,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex2,ey2,2,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#00ff88';
    ctx.beginPath(); ctx.arc(ex1,ey1,1,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex2,ey2,1,0,Math.PI*2); ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function drawFood() {
  var cx=food.x*GRID+GRID/2, cy=food.y*GRID+GRID/2;
  var p = Math.sin(frameCount*0.15)*2;
  ctx.shadowColor='#ff006e'; ctx.shadowBlur=15+p; ctx.fillStyle='#ff006e';
  ctx.beginPath(); ctx.arc(cx,cy,4+p*0.3,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#ffaacc'; ctx.shadowBlur=4;
  ctx.beginPath(); ctx.arc(cx-1,cy-1,1.5,0,Math.PI*2); ctx.fill();
  ctx.shadowBlur=0;
}

function drawBonus() {
  var age  = frameCount - bonus.born;
  var rem  = bonus.lifetime - age;
  var fade = rem < 40 ? rem/40 : 1;
  var urg  = rem < 60 ? Math.sin(frameCount*0.4)*0.5+0.5 : 1;
  var cx=bonus.x*GRID+GRID/2, cy=bonus.y*GRID+GRID/2;
  var r = 5 + Math.sin(frameCount*0.2)*1.5;

  ctx.globalAlpha = fade;
  ctx.shadowColor='#ffd700'; ctx.shadowBlur=(20+urg*10)*fade; ctx.fillStyle='#ffd700';
  star(cx,cy,5,r,r*0.5);
  ctx.shadowBlur=0; ctx.fillStyle='rgba(255,215,0,'+fade*0.8+')';
  ctx.font='bold 7px Orbitron,monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('+3',cx,cy);
  ctx.globalAlpha=1; ctx.shadowBlur=0;
}

function drawPortals() {
  portals.forEach(function(p, idx) {
    var cx=p.x*GRID+GRID/2, cy=p.y*GRID+GRID/2;
    var r = 6 + Math.sin(portalPulse + idx*Math.PI)*2;

    for (var ring=3; ring>=1; ring--) {
      ctx.beginPath(); ctx.arc(cx,cy,r+ring*2,0,Math.PI*2);
      ctx.strokeStyle='rgba(180,0,255,'+(0.08*ring)+')';
      ctx.lineWidth=ring*2; ctx.shadowBlur=0; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.strokeStyle='#b400ff'; ctx.lineWidth=2; ctx.shadowColor='#b400ff'; ctx.shadowBlur=12; ctx.stroke();

    var g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0,'rgba(180,0,255,0.5)'); g.addColorStop(1,'rgba(180,0,255,0.05)');
    ctx.fillStyle=g; ctx.fill();

    ctx.shadowBlur=6; ctx.fillStyle='#d966ff';
    ctx.font='bold 8px Orbitron,monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(idx===0?'A':'B',cx,cy); ctx.shadowBlur=0;
  });
}

// ── SHAPE HELPERS ─────────────────────────────────────────────────────────────
function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}

function star(cx, cy, spikes, R, r) {
  var rot = -Math.PI/2, step = Math.PI/spikes;
  ctx.beginPath();
  for (var i=0; i<spikes*2; i++) {
    var rad = i%2===0 ? R : r;
    ctx.lineTo(cx+Math.cos(rot)*rad, cy+Math.sin(rot)*rad);
    rot += step;
  }
  ctx.closePath(); ctx.fill();
}

// ── PARTICLES ─────────────────────────────────────────────────────────────────
function burst(x, y, color, count) {
  var rect = canvas.getBoundingClientRect();
  for (var i=0; i<count; i++) {
    var el   = document.createElement('div');
    el.className = 'particle';
    var sz = 2+Math.random()*4;
    var dx = (Math.random()-0.5)*80+'px';
    el.style.cssText =
      'width:'+sz+'px;height:'+sz+'px;'+
      'background:'+color+';box-shadow:0 0 6px '+color+';'+
      'left:'+(x+rect.left-sz/2)+'px;top:'+(y+rect.top-sz/2)+'px;'+
      '--dx:'+dx+';'+
      'animation-duration:'+(0.5+Math.random()*0.8)+'s;'+
      'animation-delay:'+(Math.random()*0.2)+'s;';
    document.body.appendChild(el);
    setTimeout(function(){ el.remove(); }, 1400);
  }
}

// ── HUD ───────────────────────────────────────────────────────────────────────
function updateHUD() {
  document.getElementById('scoreDisplay').textContent = score;
  document.getElementById('bestDisplay').textContent  = best;
}

// ── OVERLAY ───────────────────────────────────────────────────────────────────
function hideOverlay() {
  document.getElementById('overlay').classList.add('hidden');
}

function showGameOver() {
  var ov = document.getElementById('overlay');
  ov.classList.remove('hidden');
  document.getElementById('overlayTitle').textContent   = 'GAME OVER';
  document.getElementById('overlayTitle').className     = 'overlay-title dead';
  document.getElementById('overlaySubtitle').textContent = score >= best ? '🏆 Новый рекорд!' : 'Не сдавайся';
  document.getElementById('finalScore').textContent     = score;
  document.getElementById('startBtn').textContent       = '↺ ЗАНОВО';
  document.getElementById('bestDisplay').textContent    = best;
}

// ── INPUT ─────────────────────────────────────────────────────────────────────
var KEYS = {
  ArrowUp:{x:0,y:-1}, ArrowDown:{x:0,y:1}, ArrowLeft:{x:-1,y:0}, ArrowRight:{x:1,y:0},
  w:{x:0,y:-1}, W:{x:0,y:-1}, s:{x:0,y:1}, S:{x:0,y:1},
  a:{x:-1,y:0}, A:{x:-1,y:0}, d:{x:1,y:0}, D:{x:1,y:0}
};

document.addEventListener('keydown', function(e) {
  if (e.key==='p'||e.key==='P') { if(!dead) paused=!paused; return; }
  if (e.key==='r'||e.key==='R') { startGame(); return; }
  var d = KEYS[e.key];
  if (d && (d.x !== -dir.x || d.y !== -dir.y)) nextDir = d;
  if (e.key.startsWith('Arrow')) e.preventDefault();
});

var touchStart = null;
canvas.addEventListener('touchstart', function(e){ touchStart=e.touches[0]; e.preventDefault(); }, {passive:false});
canvas.addEventListener('touchend', function(e) {
  if (!touchStart) return;
  var dx=e.changedTouches[0].clientX-touchStart.clientX;
  var dy=e.changedTouches[0].clientY-touchStart.clientY;
  var d;
  if (Math.abs(dx)>Math.abs(dy)) d = dx>0?{x:1,y:0}:{x:-1,y:0};
  else                            d = dy>0?{x:0,y:1}:{x:0,y:-1};
  if (d.x!==(-dir.x)||d.y!==(-dir.y)) nextDir=d;
  touchStart=null;
}, {passive:false});

document.getElementById('startBtn').addEventListener('click', startGame);

// ── AMBIENT IDLE ANIMATION (before first game) ─────────────────────────────────
best       = parseInt(localStorage.getItem('snakeBest')||'0');
frameCount = 0; portalPulse = 0;
document.getElementById('bestDisplay').textContent = best;

// Minimal state for idle draw
snake=[]; dir={x:1,y:0}; food={x:-1,y:-1}; bonus=null;
portals=[{x:6,y:6},{x:17,y:17}];

(function idle() {
  if (snake.length) return; // game started
  portalPulse += 0.04;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawGrid(); drawPortals();
  requestAnimationFrame(idle);
})();
