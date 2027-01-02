'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
} from 'react';
import { useLanguage } from '@/components/Language';
import { ROS_DEMOS } from './content';
import { draw2d } from './draw2d';
import styles from './home.module.css';
import type { Scene3d } from './scene3d';
import {
  DEFAULT_PARAMS,
  MAP_H,
  MAP_W,
  PLACES,
  Sim,
  type DriveKey,
  type ParamName,
  type ServiceName,
  type Text,
  type Topic,
} from './sim';

export type Tab = 'topic' | 'service' | 'param' | 'action';
type View = '2d' | '3d';
export type PlaygroundHandle = { open: (target: Tab | View) => void };

const TABS: ReadonlyArray<{ id: Tab; name: Text }> = [
  { id: 'topic', name: ['토픽', 'Topics'] },
  { id: 'service', name: ['서비스', 'Services'] },
  { id: 'param', name: ['파라미터', 'Parameters'] },
  { id: 'action', name: ['액션', 'Actions'] },
];

const TOPICS: ReadonlyArray<{ name: Topic; type: string }> = [
  { name: '/odom', type: 'nav_msgs/Odometry' },
  { name: '/scan', type: 'sensor_msgs/LaserScan' },
  { name: '/cmd_vel', type: 'geometry_msgs/Twist' },
];

const SERVICES: ReadonlyArray<{ name: ServiceName; type: string }> = [
  { name: '/reset_pose', type: 'std_srvs/srv/Empty' },
  { name: '/clear_path', type: 'std_srvs/srv/Empty' },
  { name: '/toggle_lidar', type: 'std_srvs/srv/Trigger' },
];

const PARAMS: ReadonlyArray<{
  id: ParamName;
  name: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}> = [
  { id: 'max', name: 'max_speed', unit: 'm/s', min: 0.1, max: 1, step: 0.05 },
  { id: 'turn', name: 'turn_speed', unit: 'rad/s', min: 0.3, max: 2.5, step: 0.1 },
  { id: 'safe', name: 'safety_distance', unit: 'm', min: 0.1, max: 1.5, step: 0.05 },
  { id: 'range', name: 'lidar_range', unit: 'm', min: 1, max: 8, step: 0.5 },
];

const DRIVE: ReadonlyArray<{ key: DriveKey; arrow: string; name: Text; shape: string }> = [
  { key: 'l', arrow: 'ArrowLeft', name: ['왼쪽으로 돌기', 'Turn left'], shape: 'M15 4v16L4 12z' },
  { key: 'f', arrow: 'ArrowUp', name: ['앞으로', 'Forward'], shape: 'M4 15h16L12 4z' },
  { key: 'b', arrow: 'ArrowDown', name: ['뒤로', 'Backward'], shape: 'M4 9h16l-8 11z' },
  { key: 'r', arrow: 'ArrowRight', name: ['오른쪽으로 돌기', 'Turn right'], shape: 'M9 4v16l11-8z' },
];

const LOG_LINES = 3;
const MAX_STEP = 0.02;

/** 화면에 글자로 보여 주는 값. 그림보다 천천히 갱신한다. */
type Snapshot = {
  messages: Partial<Record<Topic, string>>;
  hz: Record<Topic, number>;
  feedback: string | null;
  percent: number;
  moving: boolean;
};

const takeSnapshot = (sim: Sim): Snapshot => ({
  messages: { ...sim.messages },
  hz: { ...sim.hz },
  feedback: sim.feedback(),
  percent: Math.round(sim.goal?.percent ?? 0),
  moving: sim.moving,
});

export default function Playground({ ref }: { ref?: Ref<PlaygroundHandle> }) {
  const { english, t } = useLanguage();
  const pick = (text: Text) => text[english ? 1 : 0];

  const simRef = useRef<Sim | null>(null);
  const sceneRef = useRef<Scene3d | null>(null);
  const benchRef = useRef<HTMLDivElement>(null);
  const driveRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const threeRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  // 그리기 루프가 다시 시작하지 않게 최신 값만 넘긴다.
  const drawRef = useRef({ english: false, view: '2d' as View });

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [log, setLog] = useState<Text[]>([]);
  const [tab, setTab] = useState<Tab>('topic');
  const [source, setSource] = useState<'sample' | 'robot'>('sample');
  const [topic, setTopic] = useState<Topic>('/odom');
  const [frozen, setFrozen] = useState<string | null>(null);
  const [linear, setLinear] = useState('0.3');
  const [angular, setAngular] = useState('0.5');
  const [response, setResponse] = useState<{ service: number; body: string } | null>(null);
  const [params, setParams] = useState<Record<ParamName, number>>({ ...DEFAULT_PARAMS });
  const [view, setView] = useState<View>('2d');
  const [loading3d, setLoading3d] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [held, setHeld] = useState<DriveKey[]>([]);

  const refresh = useCallback(() => {
    if (simRef.current) setSnapshot(takeSnapshot(simRef.current));
  }, []);

  const press = useCallback((key: DriveKey) => {
    simRef.current?.press(key);
    setHeld((keys) => (keys.includes(key) ? keys : [...keys, key]));
  }, []);

  const release = useCallback((key: DriveKey) => {
    simRef.current?.release(key);
    setHeld((keys) => keys.filter((other) => other !== key));
  }, []);

  useEffect(() => {
    drawRef.current = { english, view };
  }, [english, view]);

  // 시뮬레이션과 그리기
  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sim = new Sim(!calm, (line) => setLog((lines) => [...lines, line].slice(-LOG_LINES)));
    simRef.current = sim;
    setLog([['가상 로봇을 켰습니다', 'Virtual robot started']]);
    // 처음부터 지나온 길과 메시지가 보이게 조금 앞서 돌려 둔다.
    for (let i = 0; i < (calm ? 1 : 260); i++) sim.step(MAX_STEP);
    setSnapshot(takeSnapshot(sim));

    let frame = 0;
    let previous = performance.now();
    let sinceText = 0;
    const loop = (now: number) => {
      const dt = Math.min((now - previous) / 1000, 0.1);
      previous = now;
      const box = benchRef.current?.getBoundingClientRect();
      if (box && box.bottom > 0 && box.top < window.innerHeight) {
        for (let left = dt; left > 0; left -= MAX_STEP) sim.step(Math.min(left, MAX_STEP));
        if (drawRef.current.view === '3d' && sceneRef.current) {
          sceneRef.current.render(sim);
        } else if (mapRef.current) {
          draw2d(mapRef.current, sim, drawRef.current.english);
        }
        sinceText += dt;
        if (sinceText > 0.15) {
          sinceText = 0;
          setSnapshot(takeSnapshot(sim));
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      sceneRef.current?.dispose();
      sceneRef.current = null;
      simRef.current = null;
    };
  }, []);

  // 키보드 화살표로 조종하기. 조종 버튼이 화면에 보일 때만 받는다.
  useEffect(() => {
    const keyOf = (event: globalThis.KeyboardEvent) => DRIVE.find(({ arrow }) => arrow === event.key)?.key;
    const down = new Set<DriveKey>();
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const key = keyOf(event);
      const target = event.target as HTMLElement;
      const box = driveRef.current?.getBoundingClientRect();
      if (!key || !box || box.bottom < 0 || box.top > window.innerHeight) return;
      if (event.altKey || event.ctrlKey || event.metaKey || target.closest?.('input, pre, [role=tab]')) return;
      event.preventDefault();
      if (down.has(key)) return;
      down.add(key);
      press(key);
    };
    const onKeyUp = (event: globalThis.KeyboardEvent) => {
      const key = keyOf(event);
      if (key && down.delete(key)) release(key);
    };
    const onBlur = () => {
      down.forEach(release);
      down.clear();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [press, release]);

  const show3d = async () => {
    if (!sceneRef.current) {
      setLoading3d('loading');
      try {
        const { Scene3d } = await import('./scene3d');
        if (!threeRef.current || !simRef.current) return;
        sceneRef.current ??= new Scene3d(threeRef.current);
      } catch {
        setLoading3d('failed');
        return;
      }
    }
    setLoading3d('idle');
    setView('3d');
  };

  const show2d = () => {
    setLoading3d('idle');
    setView('2d');
  };

  const openTab = (next: Tab) => {
    setSource('sample');
    setTab(next);
  };

  useImperativeHandle(ref, () => ({
    open: (target) => {
      if (target === '2d') show2d();
      else if (target === '3d') void show3d();
      else openTab(target);
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      benchRef.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    },
  }));

  const onMapClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    simRef.current?.sendGoal(
      ((event.clientX - box.left) / box.width) * MAP_W,
      ((event.clientY - box.top) / box.height) * MAP_H,
    );
    if (source === 'sample') setTab('action');
    refresh();
  };

  const onOrbitStart = (event: PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onOrbitMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const last = dragRef.current;
    if (!last) return;
    sceneRef.current?.orbit(event.clientX - last.x, event.clientY - last.y);
    dragRef.current = { x: event.clientX, y: event.clientY };
  };

  const onOrbitEnd = () => {
    dragRef.current = null;
  };

  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (move === 0) return;
    const index = TABS.findIndex(({ id }) => id === tab);
    const next = TABS[(index + move + TABS.length) % TABS.length].id;
    openTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const publish = () => {
    simRef.current?.publish(Number(linear) || 0, Number(angular) || 0);
    setTopic('/cmd_vel');
    setFrozen(null);
  };

  const setParam = (id: ParamName, value: number) => {
    setParams((values) => ({ ...values, [id]: value }));
    if (simRef.current) simRef.current.params[id] = value;
  };

  const resetParams = () => {
    setParams({ ...DEFAULT_PARAMS });
    if (simRef.current) simRef.current.params = { ...DEFAULT_PARAMS };
  };

  const noMessage = t('아직 메시지가 없습니다. 로봇을 움직여 보세요.', 'No messages yet. Drive the robot.');
  const message = frozen ?? snapshot?.messages[topic] ?? noMessage;
  const hint =
    loading3d === 'loading'
      ? t('3D 화면을 불러오는 중입니다', 'Loading the 3D view')
      : loading3d === 'failed'
        ? t('이 브라우저에서는 3D를 열 수 없습니다', '3D is not available in this browser')
        : view === '3d'
          ? t('끌어서 돌려 보세요', 'Drag to look around')
          : t('지도를 누르면 그곳으로 갑니다', 'Tap the map to send the robot there');

  const panel = (id: Tab) => ({
    className: styles.pane,
    role: 'tabpanel',
    id: `panel-${id}`,
    'aria-labelledby': `tab-${id}`,
    hidden: source === 'robot' || tab !== id,
  });

  return (
    <>
      <div className={styles.top}>
        <div>
          <h1>{t('로봇 없이 만져 보는 ROS 2', 'Try ROS 2 without a robot')}</h1>
          <p>
            {t(
              '가상 로봇을 움직이면서 오가는 메시지를 바로 옆에서 보세요.',
              'Drive the virtual robot and watch the messages it sends and receives.',
            )}
          </p>
        </div>
        <div className={styles.segment}>
          <button type="button" aria-pressed={source === 'sample'} onClick={() => setSource('sample')}>
            {t('예제 데이터', 'Sample data')}
          </button>
          <button type="button" aria-pressed={source === 'robot'} onClick={() => setSource('robot')}>
            {t('내 로봇', 'My robot')}
          </button>
        </div>
      </div>

      <div className={styles.bench} ref={benchRef}>
        <div className={styles.stage}>
          <div className={styles.view}>
            <canvas
              ref={mapRef}
              className={styles.map}
              role="img"
              aria-label={t('가상 로봇이 있는 2D 지도', '2D map with the virtual robot')}
              hidden={view !== '2d'}
              onClick={onMapClick}
            />
            <canvas
              ref={threeRef}
              className={styles.three}
              role="img"
              aria-label={t('가상 로봇이 있는 3D 뷰', '3D view with the virtual robot')}
              hidden={view !== '3d'}
              onPointerDown={onOrbitStart}
              onPointerMove={onOrbitMove}
              onPointerUp={onOrbitEnd}
              onPointerCancel={onOrbitEnd}
            />
            <div className={styles.hint}>{hint}</div>
          </div>
          <div className={styles.drive} ref={driveRef}>
            {DRIVE.map(({ key, name, shape }) => (
              <button
                key={key}
                type="button"
                className={styles.driveKey}
                aria-label={pick(name)}
                data-held={held.includes(key)}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  press(key);
                }}
                onPointerUp={() => release(key)}
                onPointerCancel={() => release(key)}
                onLostPointerCapture={() => release(key)}
                onClick={(event) => {
                  // detail이 0이면 키보드나 보조 기기로 누른 것이라 잠깐만 움직인다.
                  if (event.detail !== 0) return;
                  press(key);
                  setTimeout(() => release(key), 450);
                }}
                onContextMenu={(event) => event.preventDefault()}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={shape} />
                </svg>
              </button>
            ))}
            <button
              type="button"
              className={styles.stop}
              onClick={() => {
                simRef.current?.stop();
                setHeld([]);
                refresh();
              }}
            >
              {t('정지', 'Stop')}
            </button>
            <div className={styles.segment}>
              <button type="button" aria-pressed={view === '2d'} onClick={show2d}>
                {t('2D 지도', '2D map')}
              </button>
              <button type="button" aria-pressed={view === '3d'} onClick={() => void show3d()}>
                {t('3D 뷰', '3D view')}
              </button>
            </div>
          </div>
        </div>

        <div className={styles.side}>
          <div className={styles.tabs} role="tablist" onKeyDown={onTabKey}>
            {TABS.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-controls={`panel-${id}`}
                aria-selected={tab === id}
                tabIndex={tab === id ? 0 : -1}
                onClick={() => openTab(id)}
              >
                {pick(name)}
              </button>
            ))}
          </div>

          <div {...panel('topic')}>
            <div className={styles.rows}>
              {TOPICS.map(({ name, type }) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={topic === name}
                  onClick={() => {
                    setTopic(name);
                    if (frozen !== null) setFrozen(snapshot?.messages[name] ?? noMessage);
                  }}
                >
                  <span>{name}</span>
                  <small>
                    {type} · {snapshot?.hz[name] ?? 0} Hz
                  </small>
                </button>
              ))}
            </div>
            <pre tabIndex={0} aria-label={t('최근 메시지', 'Latest message')}>
              {message}
            </pre>
            <div className={styles.row}>
              <label className={styles.number}>
                linear.x
                <input
                  type="number"
                  step="0.1"
                  min="-1"
                  max="1"
                  value={linear}
                  onChange={(event) => setLinear(event.target.value)}
                />
              </label>
              <label className={styles.number}>
                angular.z
                <input
                  type="number"
                  step="0.1"
                  min="-2"
                  max="2"
                  value={angular}
                  onChange={(event) => setAngular(event.target.value)}
                />
              </label>
              <button type="button" className={styles.primary} onClick={publish}>
                {t('2초 발행', 'Publish 2 s')}
              </button>
              <button
                type="button"
                aria-pressed={frozen !== null}
                onClick={() => setFrozen(frozen === null ? message : null)}
              >
                {frozen === null ? t('멈춰 보기', 'Pause') : t('다시 보기', 'Resume')}
              </button>
            </div>
          </div>

          <div {...panel('service')}>
            <p>
              {t(
                '서비스를 누르면 바로 호출하고, 아래에 응답이 나옵니다.',
                'Pick a service to call it. The response appears below.',
              )}
            </p>
            <div className={styles.rows}>
              {SERVICES.map(({ name, type }, index) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setResponse({ service: index, body: simRef.current?.callService(name) ?? '' });
                    refresh();
                  }}
                >
                  <span>{name}</span>
                  <small>{type}</small>
                </button>
              ))}
            </div>
            <pre tabIndex={0} aria-label={t('서비스 응답', 'Service response')}>
              {response &&
                `$ ros2 service call ${SERVICES[response.service].name} ${SERVICES[response.service].type}\n\n${t('응답', 'response')}:\n${response.body}`}
            </pre>
          </div>

          <div {...panel('param')}>
            <p>{t('움직이는 중에 바꿔도 바로 적용됩니다.', 'Changes apply while the robot is moving.')}</p>
            {PARAMS.map(({ id, name, unit, min, max, step }) => (
              <label key={id} className={styles.param}>
                <span>{name}</span>
                <output>
                  {params[id].toFixed(2)} {unit}
                </output>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={params[id]}
                  onChange={(event) => setParam(id, Number(event.target.value))}
                />
              </label>
            ))}
            <div>
              <button type="button" onClick={resetParams}>
                {t('처음 값으로', 'Reset to defaults')}
              </button>
            </div>
          </div>

          <div {...panel('action')}>
            <p>
              {t(
                '2D 지도를 눌러 목표를 보내거나, 아래에서 고르세요.',
                'Tap the 2D map to send a goal, or pick a place.',
              )}
            </p>
            <div className={styles.row}>
              {PLACES.map(({ name, x, y }) => (
                <button
                  key={name[1]}
                  type="button"
                  onClick={() => {
                    simRef.current?.sendGoal(x, y, name);
                    refresh();
                  }}
                >
                  {pick(name)}
                </button>
              ))}
            </div>
            <div
              className={styles.progress}
              role="progressbar"
              aria-label={t('진행', 'Progress')}
              aria-valuenow={snapshot?.percent ?? 0}
            >
              <div style={{ width: `${snapshot?.percent ?? 0}%` }} />
            </div>
            <pre tabIndex={0} aria-label={t('액션 피드백', 'Action feedback')}>
              {snapshot?.feedback ?? t('아직 보낸 목표가 없습니다.', 'No goal yet.')}
            </pre>
            <div>
              <button
                type="button"
                disabled={!snapshot?.moving}
                onClick={() => {
                  simRef.current?.cancelGoal();
                  refresh();
                }}
              >
                {t('목표 취소', 'Cancel goal')}
              </button>
            </div>
          </div>

          {source === 'robot' && (
            <div className={styles.pane}>
              <p>
                {t(
                  '로봇에서 rosbridge를 켠 뒤, 쓸 데모를 여세요. 이 화면의 가상 로봇과는 따로 움직입니다.',
                  'Start rosbridge on the robot, then open a demo. They run separately from the virtual robot here.',
                )}
              </p>
              <pre className={styles.command}>ros2 launch rosbridge_server rosbridge_websocket_launch.xml</pre>
              <div className={styles.rows}>
                {ROS_DEMOS.map(({ slug, name }) => (
                  <Link key={slug} href={`/demos/ros/${slug}`}>
                    {pick(name)}
                  </Link>
                ))}
              </div>
              <p>
                {t(
                  '토픽 뷰어에서는 접속 주소를 바꿀 수 있습니다. 나머지는 이 컴퓨터의 ws://localhost:9090에 연결합니다.',
                  'You can change the address in the topic viewer. The others connect to ws://localhost:9090 on this computer.',
                )}
              </p>
            </div>
          )}

          <ul className={styles.log} aria-label={t('로그', 'Log')}>
            {log.map((line, index) => (
              <li key={index}>[INFO] {pick(line)}</li>
            ))}
          </ul>
        </div>
      </div>
      <p className={styles.note}>
        {t(
          '로봇, 지도, 메시지는 브라우저 안에서 만든 예제입니다.',
          'The robot, map and messages are samples made in your browser.',
        )}
      </p>
    </>
  );
}
