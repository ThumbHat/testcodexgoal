const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('startBtn');

const TILE = 56;
const MAP_W = 35;
const MAP_H = 22;
const keys = new Set();

const player = {
  x: TILE * 1.5,
  y: TILE * 1.5,
  speed: 180,
  radius: 13,
};

const stalker = {
  x: TILE * 3.5,
  y: TILE * 3.5,
  speed: 130,
  radius: 12,
};

let gameRunning = false;
let won = false;
let lost = false;
let map = [];
let exitTile = { x: MAP_W - 2, y: MAP_H - 2 };
let lastTime = 0;

function makeMap() {
  map = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(1));

  // randomized maze-ish corridors
  for (let y = 1; y < MAP_H - 1; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      map[y][x] = Math.random() > 0.32 ? 0 : 1;
    }
  }

  // ensure borders are closed walls
  for (let x = 0; x < MAP_W; x++) {
    map[0][x] = 1;
    map[MAP_H - 1][x] = 1;
  }

  for (let y = 0; y < MAP_H; y++) {
    map[y][0] = 1;
    map[y][MAP_W - 1] = 1;
  }

  // carve guaranteed path from start to end
  let x = 1;
  let y = 1;
  while (x < MAP_W - 2 || y < MAP_H - 2) {
    map[y][x] = 0;
    if (x < MAP_W - 2 && (Math.random() > 0.45 || y >= MAP_H - 2)) x++;
    else if (y < MAP_H - 2) y++;
  }
  map[MAP_H - 2][MAP_W - 2] = 0;

  // open spawn region
  map[1][1] = 0;
  map[1][2] = 0;
  map[2][1] = 0;
}

function tileAt(px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 1;
  return map[ty][tx];
}

function moveEntity(entity, dx, dy) {
  const nextX = entity.x + dx;
  const nextY = entity.y + dy;

  if (tileAt(nextX + entity.radius, entity.y) === 0 && tileAt(nextX - entity.radius, entity.y) === 0) {
    entity.x = nextX;
  }
  if (tileAt(entity.x, nextY + entity.radius) === 0 && tileAt(entity.x, nextY - entity.radius) === 0) {
    entity.y = nextY;
  }
}

function update(dt) {
  if (!gameRunning || won || lost) return;

  let ix = 0;
  let iy = 0;
  if (keys.has('w') || keys.has('arrowup')) iy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) iy += 1;
  if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
  if (keys.has('d') || keys.has('arrowright')) ix += 1;

  if (ix !== 0 || iy !== 0) {
    const mag = Math.hypot(ix, iy);
    ix /= mag;
    iy /= mag;
    moveEntity(player, ix * player.speed * dt, iy * player.speed * dt);
  }

  const vx = player.x - stalker.x;
  const vy = player.y - stalker.y;
  const dist = Math.hypot(vx, vy);

  if (dist > 2) {
    moveEntity(stalker, (vx / dist) * stalker.speed * dt, (vy / dist) * stalker.speed * dt);
  }

  const playerTileX = Math.floor(player.x / TILE);
  const playerTileY = Math.floor(player.y / TILE);

  if (playerTileX === exitTile.x && playerTileY === exitTile.y) {
    won = true;
    statusEl.textContent = 'You escaped Level 0... for now.';
    startBtn.textContent = 'Play Again';
  }

  if (dist < player.radius + stalker.radius + 2) {
    lost = true;
    statusEl.textContent = 'The Stalker found you in the hum of the lights.';
    startBtn.textContent = 'Try Again';
  }
}

function render() {
  // base
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // camera centered on player
  const camX = player.x - canvas.width / 2;
  const camY = player.y - canvas.height / 2;

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const sx = x * TILE - camX;
      const sy = y * TILE - camY;
      if (sx < -TILE || sy < -TILE || sx > canvas.width + TILE || sy > canvas.height + TILE) continue;

      if (map[y][x] === 1) {
        ctx.fillStyle = '#c2ba83';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.fillRect(sx, sy, TILE, 8);
      } else {
        ctx.fillStyle = '#8f8958';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.04)';
        ctx.fillRect(sx, sy, TILE, 1);
      }
    }
  }

  // exit tile
  const ex = exitTile.x * TILE - camX;
  const ey = exitTile.y * TILE - camY;
  ctx.fillStyle = '#9f1d1d';
  ctx.fillRect(ex + 8, ey + 8, TILE - 16, TILE - 16);

  // stalker
  ctx.fillStyle = '#2f0000';
  ctx.beginPath();
  ctx.arc(stalker.x - camX, stalker.y - camY, stalker.radius, 0, Math.PI * 2);
  ctx.fill();

  // player
  ctx.fillStyle = '#ecf5ff';
  ctx.beginPath();
  ctx.arc(player.x - camX, player.y - camY, player.radius, 0, Math.PI * 2);
  ctx.fill();

  // flashlight effect
  const lightX = player.x - camX;
  const lightY = player.y - camY;
  const grad = ctx.createRadialGradient(lightX, lightY, 45, lightX, lightY, 265);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.92)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // CRT-ish scanlines
  ctx.fillStyle = 'rgba(255,255,180,0.035)';
  for (let y = 0; y < canvas.height; y += 4) {
    ctx.fillRect(0, y, canvas.width, 1);
  }
}

function loop(timestamp) {
  const dt = Math.min(0.033, (timestamp - lastTime) / 1000);
  lastTime = timestamp;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

function startGame() {
  makeMap();
  player.x = TILE * 1.5;
  player.y = TILE * 1.5;
  stalker.x = TILE * 3.5;
  stalker.y = TILE * 3.5;
  won = false;
  lost = false;
  gameRunning = true;
  statusEl.textContent = 'Stay in the light. Keep moving.';
  startBtn.textContent = 'Restart';
}

document.addEventListener('keydown', (e) => {
  keys.add(e.key.toLowerCase());
});

document.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
});

startBtn.addEventListener('click', startGame);
makeMap();
requestAnimationFrame((t) => {
  lastTime = t;
  loop(t);
});
