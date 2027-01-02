// 가상 로봇 시뮬레이션. 화면(DOM)과 상관없이 돌아간다.

export type Text = readonly [ko: string, en: string];
export type Topic = '/odom' | '/scan' | '/cmd_vel';
export type DriveKey = 'f' | 'b' | 'l' | 'r';
export type ServiceName = '/reset_pose' | '/clear_path' | '/toggle_lidar';
export type ParamName = 'max' | 'turn' | 'safe' | 'range';
type Point = [x: number, y: number];

type Goal = {
  x: number;
  y: number;
  state: 'EXECUTING' | 'SUCCEEDED' | 'CANCELED' | 'ABORTED';
  total: number;
  percent: number;
};

/** 지도 크기(m) */
export const MAP_W = 12;
export const MAP_H = 8;
export const ROBOT_R = 0.24;
const WALL = 0.16;

/** 벽과 상자: [x, y, 너비, 높이, 상자인지] */
export const RECTS: ReadonlyArray<readonly [number, number, number, number, boolean]> = [
  [0, 0, MAP_W, WALL, false],
  [0, MAP_H - WALL, MAP_W, WALL, false],
  [0, 0, WALL, MAP_H, false],
  [MAP_W - WALL, 0, WALL, MAP_H, false],
  [4.3, 0, WALL, 4.5, false],
  [8, 3.3, WALL, MAP_H - 3.3, false],
  [1.3, 5.5, 1.7, 0.9, true],
  [5.7, 1.1, 1.3, 0.8, true],
  [9.7, 5.1, 1.1, 1.1, true],
  [1.1, 1.1, 0.8, 0.8, true],
];

export const PLACES: ReadonlyArray<{ name: Text; x: number; y: number }> = [
  { name: ['충전대', 'Dock'], x: 2.6, y: 3.9 },
  { name: ['작업대', 'Workbench'], x: 6.4, y: 2.7 },
  { name: ['창고', 'Storage'], x: 10.3, y: 7 },
  { name: ['입구', 'Entrance'], x: 10.6, y: 1.2 },
];

export const DEFAULT_PARAMS: Readonly<Record<ParamName, number>> = {
  max: 0.6,
  turn: 1.4,
  safe: 0.3,
  range: 4,
};

const START = { x: PLACES[0].x, y: PLACES[0].y, th: 0 };
const RAY_COUNT = 120;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const fmt = (v: number) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);

/** (x, y)에서 각도 a로 쏜 빛이 처음 닿는 거리 */
function castRay(x: number, y: number, a: number, max: number): number {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  let hit = max;
  for (const [rx, ry, w, h] of RECTS) {
    const tx1 = (rx - x) / dx;
    const tx2 = (rx + w - x) / dx;
    const ty1 = (ry - y) / dy;
    const ty2 = (ry + h - y) / dy;
    const enter = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2));
    const exit = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2));
    if (enter > 0 && exit >= enter && enter < hit) hit = enter;
  }
  return hit;
}

const collides = (x: number, y: number, r: number) =>
  RECTS.some(([rx, ry, w, h]) => Math.hypot(x - clamp(x, rx, rx + w), y - clamp(y, ry, ry + h)) < r);

// 경로 찾기(A*)에 쓰는 격자
const CELL = 0.2;
const COLS = Math.round(MAP_W / CELL);
const ROWS = Math.round(MAP_H / CELL);
const CLEARANCE = 0.44;
const center = (k: number): Point => [((k % COLS) + 0.5) * CELL, (Math.floor(k / COLS) + 0.5) * CELL];

/** 출발점에서 갈 수 있는 칸. 좁아서 못 들어가는 틈은 빠진다. */
const reachable: Set<number> = (() => {
  const seen = new Set<number>();
  const todo = [Math.floor(START.y / CELL) * COLS + Math.floor(START.x / CELL)];
  while (todo.length > 0) {
    const k = todo.pop() as number;
    if (k < 0 || k >= COLS * ROWS || seen.has(k)) continue;
    const [x, y] = center(k);
    if (collides(x, y, CLEARANCE)) continue;
    seen.add(k);
    // 바깥 벽이 지도를 둘러싸고 있어서 줄을 넘어가는 칸은 생기지 않는다.
    todo.push(k - 1, k + 1, k - COLS, k + COLS);
  }
  return seen;
})();

function nearestCell(x: number, y: number): number {
  let best = -1;
  let bestDistance = Infinity;
  for (const k of reachable) {
    const [cx, cy] = center(k);
    const d = Math.hypot(cx - x, cy - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = k;
    }
  }
  return best;
}

function findPath(x0: number, y0: number, x1: number, y1: number): Point[] {
  const from = nearestCell(x0, y0);
  const to = nearestCell(x1, y1);
  const cost = new Map<number, number>([[from, 0]]);
  const previous = new Map<number, number>();
  const open = new Set<number>([from]);
  const estimate = (k: number) =>
    Math.hypot((k % COLS) - (to % COLS), Math.floor(k / COLS) - Math.floor(to / COLS));

  while (open.size > 0) {
    let current = -1;
    let lowest = Infinity;
    for (const k of open) {
      const total = (cost.get(k) ?? Infinity) + estimate(k);
      if (total < lowest) {
        lowest = total;
        current = k;
      }
    }
    if (current === to) {
      const path: Point[] = [];
      for (let k: number | undefined = current; k !== undefined; k = previous.get(k)) path.unshift(center(k));
      return path;
    }
    open.delete(current);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const next = current + dy * COLS + dx;
        // 대각선으로 갈 때 모서리를 스치지 않게 양옆 칸도 본다.
        if (
          (dx === 0 && dy === 0) ||
          !reachable.has(next) ||
          !reachable.has(current + dx) ||
          !reachable.has(current + dy * COLS)
        ) {
          continue;
        }
        const total = (cost.get(current) ?? 0) + Math.hypot(dx, dy);
        if (total < (cost.get(next) ?? Infinity)) {
          cost.set(next, total);
          previous.set(next, current);
          open.add(next);
        }
      }
    }
  }
  return [];
}

export class Sim {
  bot = { ...START, v: 0, w: 0 };
  params: Record<ParamName, number> = { ...DEFAULT_PARAMS };
  trail: Point[] = [];
  /** 라이다: [각도, 거리] */
  rays: Point[] = [];
  path: Point[] = [];
  goal: Goal | null = null;
  lidar = true;
  messages: Partial<Record<Topic, string>> = {};
  hz: Record<Topic, number> = { '/odom': 0, '/scan': 0, '/cmd_vel': 0 };

  private command = { v: 0, w: 0 };
  private keys = new Set<DriveKey>();
  private publishLeft = 0;
  private stuckFor = 0;
  private blocked = false;
  private clock = 0;
  private tourWait = 0;
  private count: Record<Topic, number> = { '/odom': 0, '/scan': 0, '/cmd_vel': 0 };
  private since = { cmd: 0, odom: 0, scan: 0, hz: 0 };

  /**
   * @param auto 사용자가 조종하기 전까지 로봇이 혼자 돌아다닐지
   * @param onLog 로그 한 줄이 생길 때마다 불린다
   */
  constructor(
    private auto: boolean,
    private onLog: (line: Text) => void,
  ) {
    if (auto) this.begin(PLACES[1].x, PLACES[1].y);
  }

  get remaining(): number {
    let total = 0;
    let [x, y] = [this.bot.x, this.bot.y];
    for (const [nx, ny] of this.path) {
      total += Math.hypot(nx - x, ny - y);
      [x, y] = [nx, ny];
    }
    return total;
  }

  get moving(): boolean {
    return this.path.length > 0;
  }

  /** 지도에서 고른 곳이나 이름이 있는 장소로 목표를 보낸다 */
  sendGoal(x: number, y: number, name?: Text) {
    this.auto = false;
    this.begin(x, y);
    this.onLog(
      name
        ? [`${name[0]}(으)로 가는 목표를 보냈습니다`, `Goal sent: ${name[1]}`]
        : ['지도에서 고른 곳으로 목표를 보냈습니다', 'Goal sent from the map'],
    );
  }

  cancelGoal() {
    this.auto = false;
    this.finish('CANCELED', ['목표를 취소했습니다', 'Goal canceled']);
  }

  press(key: DriveKey) {
    if (this.keys.size === 0) {
      this.auto = false;
      this.finish('CANCELED', ['직접 조종해서 목표를 취소했습니다', 'Goal canceled by manual drive']);
    }
    this.keys.add(key);
  }

  release(key: DriveKey) {
    this.keys.delete(key);
    if (this.keys.size === 0) this.command = { v: 0, w: 0 };
  }

  stop() {
    this.halt();
    this.onLog(['정지했습니다', 'Stopped']);
  }

  /** /cmd_vel을 2초 동안 발행한다 */
  publish(linear: number, angular: number) {
    this.halt();
    // 화면 좌표는 y가 아래로 커져서 회전 방향이 ROS와 반대다.
    this.command = { v: clamp(linear, -1, 1), w: -clamp(angular, -2, 2) };
    this.publishLeft = 2;
    this.onLog(['/cmd_vel을 2초 동안 발행합니다', 'Publishing /cmd_vel for 2 s']);
  }

  callService(name: ServiceName): string {
    switch (name) {
      case '/reset_pose':
        this.halt();
        this.bot = { ...START, v: 0, w: 0 };
        this.trail = [];
        this.goal = null;
        this.onLog(['처음 자리로 돌아갔습니다', 'Pose reset']);
        return '{}';
      case '/clear_path':
        this.trail = [];
        this.onLog(['지나온 길을 지웠습니다', 'Trail cleared']);
        return '{}';
      case '/toggle_lidar':
        this.lidar = !this.lidar;
        this.onLog(this.lidar ? ['라이다를 켰습니다', 'Lidar on'] : ['라이다를 껐습니다', 'Lidar off']);
        return `success: true\nmessage: "lidar ${this.lidar ? 'on' : 'off'}"`;
    }
  }

  feedback(): string | null {
    if (!this.goal) return null;
    return [
      '/navigate_to_pose',
      'nav2_msgs/NavigateToPose',
      '',
      `goal:   {x: ${fmt(this.goal.x)}, y: ${fmt(MAP_H - this.goal.y)}}`,
      `status: ${this.goal.state}`,
      'feedback:',
      `  distance_remaining: ${fmt(this.remaining)}`,
      `  current_pose: {x: ${fmt(this.bot.x)}, y: ${fmt(MAP_H - this.bot.y)}}`,
    ].join('\n');
  }

  /** dt초만큼 시간을 보낸다. dt는 0.02 이하로 나눠서 부른다. */
  step(dt: number) {
    this.clock += dt;
    this.decide(dt);
    this.move(dt);
    this.scan();
    this.publishTopics(dt);
  }

  private begin(x: number, y: number) {
    this.path = findPath(this.bot.x, this.bot.y, x, y);
    this.stuckFor = 0;
    this.publishLeft = 0;
    const last = this.path.at(-1);
    this.goal = last
      ? { x: last[0], y: last[1], state: 'EXECUTING', total: Math.max(this.remaining, 0.01), percent: 0 }
      : null;
  }

  private finish(state: Goal['state'], line: Text) {
    if (!this.goal || !this.moving) return;
    this.goal = { ...this.goal, state, percent: state === 'SUCCEEDED' ? 100 : this.goal.percent };
    this.path = [];
    this.command = { v: 0, w: 0 };
    if (!this.auto) this.onLog(line);
  }

  private halt() {
    this.auto = false;
    this.keys.clear();
    this.publishLeft = 0;
    this.finish('CANCELED', ['목표를 취소했습니다', 'Goal canceled']);
    this.command = { v: 0, w: 0 };
  }

  /** 조종, 발행, 목표 가운데 하나로 속도 명령을 정한다 */
  private decide(dt: number) {
    if (this.keys.size > 0) {
      const axis = (plus: DriveKey, minus: DriveKey) =>
        Number(this.keys.has(plus)) - Number(this.keys.has(minus));
      this.command = { v: axis('f', 'b') * this.params.max, w: axis('r', 'l') * this.params.turn };
    } else if (this.publishLeft > 0) {
      this.publishLeft -= dt;
      if (this.publishLeft <= 0) this.command = { v: 0, w: 0 };
    } else if (this.moving) {
      this.followPath(dt);
    } else {
      this.command = { v: 0, w: 0 };
      if (this.auto) this.wander(dt);
    }
  }

  private followPath(dt: number) {
    const { bot, params, path } = this;
    while (path.length > 1 && Math.hypot(path[0][0] - bot.x, path[0][1] - bot.y) < 0.35) path.shift();
    const [x, y] = path[0];
    const distance = Math.hypot(x - bot.x, y - bot.y);
    if (path.length === 1 && distance < 0.12) {
      this.finish('SUCCEEDED', ['목표에 도착했습니다', 'Goal reached']);
      return;
    }
    const error = wrapAngle(Math.atan2(y - bot.y, x - bot.x) - bot.th);
    this.command = {
      v: Math.abs(error) > 0.8 ? 0 : Math.min(params.max, this.remaining + 0.1) * Math.cos(error),
      w: clamp(error * 3, -params.turn, params.turn),
    };
    if (this.goal) this.goal.percent = clamp((1 - this.remaining / this.goal.total) * 100, 0, 100);
    this.stuckFor = Math.abs(bot.v) < 0.02 && Math.abs(bot.w) < 0.1 ? this.stuckFor + dt : 0;
    if (this.stuckFor > 3) {
      this.finish('ABORTED', [
        '길이 막혀 목표를 중단했습니다. safety_distance를 줄여 보세요',
        'Goal aborted. Try a smaller safety_distance',
      ]);
    }
  }

  private wander(dt: number) {
    this.tourWait += dt;
    if (this.tourWait < 1.2) return;
    this.tourWait = 0;
    const place = PLACES[1 + (Math.floor(this.clock * 7) % (PLACES.length - 1))];
    this.begin(place.x, place.y);
  }

  private move(dt: number) {
    const { bot, command, params } = this;
    let near = Infinity;
    for (let i = -3; i <= 3; i++) near = Math.min(near, castRay(bot.x, bot.y, bot.th + i * 0.15, 9) - ROBOT_R);
    const blocked = command.v > 0 && near < params.safe;
    if (blocked && !this.blocked && !this.moving) {
      this.onLog(['앞이 가까워 멈췄습니다', 'Stopped: obstacle ahead']);
    }
    this.blocked = blocked;

    bot.v += clamp((blocked ? 0 : command.v) - bot.v, -2.5 * dt, 2.5 * dt);
    bot.w += clamp(command.w - bot.w, -9 * dt, 9 * dt);
    bot.th = wrapAngle(bot.th + bot.w * dt);
    const x = bot.x + Math.cos(bot.th) * bot.v * dt;
    const y = bot.y + Math.sin(bot.th) * bot.v * dt;
    if (collides(x, y, ROBOT_R)) {
      bot.v = 0;
    } else {
      bot.x = x;
      bot.y = y;
    }

    const last = this.trail.at(-1);
    if (!last || Math.hypot(last[0] - bot.x, last[1] - bot.y) > 0.06) {
      this.trail.push([bot.x, bot.y]);
      if (this.trail.length > 420) this.trail.shift();
    }
  }

  private scan() {
    this.rays = [];
    if (!this.lidar) return;
    for (let i = 0; i < RAY_COUNT; i++) {
      const a = this.bot.th + (i * 2 * Math.PI) / RAY_COUNT;
      this.rays.push([a, castRay(this.bot.x, this.bot.y, a, this.params.range)]);
    }
  }

  private send(topic: Topic, message: string) {
    this.count[topic]++;
    this.messages[topic] = message;
  }

  private publishTopics(dt: number) {
    const { bot, command, since, params } = this;
    since.cmd += dt;
    since.odom += dt;
    since.scan += dt;
    since.hz += dt;
    const stamp = `header:\n  stamp: ${this.clock.toFixed(2)}`;

    if (since.cmd >= 0.1) {
      since.cmd = 0;
      if (command.v !== 0 || command.w !== 0) {
        this.send(
          '/cmd_vel',
          `linear:\n  x: ${fmt(command.v)}\n  y: 0.00\n  z: 0.00\nangular:\n  x: 0.00\n  y: 0.00\n  z: ${fmt(-command.w)}`,
        );
      }
    }
    if (since.odom >= 0.05) {
      since.odom = 0;
      const half = -bot.th / 2;
      this.send(
        '/odom',
        [
          stamp,
          '  frame_id: odom',
          'child_frame_id: base_link',
          'pose:',
          `  position:  {x: ${fmt(bot.x)}, y: ${fmt(MAP_H - bot.y)}}`,
          `  orientation: {z: ${fmt(Math.sin(half))}, w: ${fmt(Math.cos(half))}}`,
          'twist:',
          `  linear.x:  ${fmt(bot.v)}`,
          `  angular.z: ${fmt(-bot.w)}`,
        ].join('\n'),
      );
    }
    if (since.scan >= 0.2) {
      since.scan = 0;
      if (this.lidar) {
        const values = this.rays
          .filter((_, i) => i % 4 === 0)
          .map(([, d]) => (d >= params.range - 0.001 ? ' inf' : fmt(d)));
        const rows: string[] = [];
        for (let i = 0; i < values.length; i += 6) rows.push(`  ${values.slice(i, i + 6).join(', ')}`);
        this.send(
          '/scan',
          `${stamp}\n  frame_id: laser\nangle_increment: 0.05\nrange_max: ${fmt(params.range)}\nranges (${RAY_COUNT}):\n${rows.join(',\n')} ...`,
        );
      }
    }
    if (since.hz >= 1) {
      for (const topic of Object.keys(this.count) as Topic[]) {
        this.hz[topic] = Math.round(this.count[topic] / since.hz);
        this.count[topic] = 0;
      }
      since.hz = 0;
    }
  }
}
