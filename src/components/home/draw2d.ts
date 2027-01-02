import { MAP_H, MAP_W, PLACES, RECTS, ROBOT_R, type Sim } from './sim';

/** 캔버스 해상도를 화면 크기에 맞춘다. 바뀌었으면 true. */
export function fitCanvas(canvas: HTMLCanvasElement): boolean {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (!width || !height || (canvas.width === width && canvas.height === height)) return false;
  canvas.width = width;
  canvas.height = height;
  return true;
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function line(ctx: CanvasRenderingContext2D, points: ReadonlyArray<readonly [number, number]>) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
}

/** 지도, 라이다, 경로, 로봇을 미터 단위로 그린다 */
export function draw2d(canvas: HTMLCanvasElement, sim: Sim, english: boolean) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  fitCanvas(canvas);
  const scale = canvas.width / MAP_W;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const { bot, rays, path, trail, goal } = sim;
  const rayEnd = (a: number, d: number) => [bot.x + Math.cos(a) * d, bot.y + Math.sin(a) * d] as const;

  ctx.fillStyle = '#ece8f5';
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.strokeStyle = '#dad3ea';
  ctx.lineWidth = 0.015;
  for (let x = 1; x < MAP_W; x++) {
    line(ctx, [[x, 0], [x, MAP_H]]);
    ctx.stroke();
  }
  for (let y = 1; y < MAP_H; y++) {
    line(ctx, [[0, y], [MAP_W, y]]);
    ctx.stroke();
  }

  if (rays.length > 0) {
    line(ctx, rays.map(([a, d]) => rayEnd(a, d)));
    ctx.closePath();
    ctx.fillStyle = '#40f5c838';
    ctx.fill();
  }

  for (const [x, y, w, h, box] of RECTS) {
    ctx.fillStyle = '#1c16291a';
    ctx.fillRect(x + 0.09, y + 0.11, w, h);
    ctx.fillStyle = box ? '#9d8fc0' : '#2b2340';
    ctx.fillRect(x, y, w, h);
    if (box) {
      ctx.fillStyle = '#b6aad3';
      ctx.fillRect(x, y, w, 0.1);
    }
  }

  ctx.font = `600 0.3px ${getComputedStyle(canvas).fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5d5278';
  for (const place of PLACES) ctx.fillText(place.name[english ? 1 : 0], place.x, place.y + 0.72);

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.06;
  ctx.strokeStyle = '#0b8f70';
  line(ctx, trail);
  ctx.stroke();

  if (path.length > 0 && goal) {
    ctx.strokeStyle = '#d9560f';
    ctx.fillStyle = '#d9560f';
    ctx.setLineDash([0.14, 0.14]);
    line(ctx, [[bot.x, bot.y], ...path]);
    ctx.stroke();
    ctx.setLineDash([]);
    circle(ctx, goal.x, goal.y, 0.1);
    ctx.fill();
    circle(ctx, goal.x, goal.y, 0.25);
    ctx.stroke();
  }

  ctx.fillStyle = '#d9560f';
  for (const [a, d] of rays) {
    if (d >= sim.params.range - 0.001) continue;
    const [x, y] = rayEnd(a, d);
    circle(ctx, x, y, 0.045);
    ctx.fill();
  }

  ctx.fillStyle = '#1c162933';
  circle(ctx, bot.x + 0.05, bot.y + 0.07, ROBOT_R + 0.04);
  ctx.fill();
  ctx.save();
  ctx.translate(bot.x, bot.y);
  ctx.rotate(bot.th);
  ctx.fillStyle = '#0c0914';
  ctx.fillRect(-0.14, -ROBOT_R - 0.07, 0.28, 0.12);
  ctx.fillRect(-0.14, ROBOT_R - 0.05, 0.28, 0.12);
  ctx.fillStyle = '#2b2340';
  circle(ctx, 0, 0, ROBOT_R);
  ctx.fill();
  ctx.fillStyle = '#40f5c8';
  line(ctx, [[0.2, 0], [-0.1, -0.13], [-0.04, 0], [-0.1, 0.13]]);
  ctx.fill();
  ctx.restore();
}
