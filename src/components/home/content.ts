import type { Text } from './sim';

/** 첫 화면에서 열리는 곳(target)과 실제 로봇에 연결하는 페이지(slug) */
export const ROS_DEMOS = [
  { slug: 'topic-viewer', target: 'topic', name: ['토픽 뷰어', 'Topic viewer'], about: ['메시지를 보고 발행하기', 'Read and publish messages'] },
  { slug: 'service-caller', target: 'service', name: ['서비스 콜러', 'Service caller'], about: ['호출하고 응답 보기', 'Call and see the response'] },
  { slug: 'parameter-viewer', target: 'param', name: ['파라미터 뷰어', 'Parameter viewer'], about: ['값을 보고 바꾸기', 'See and change values'] },
  { slug: 'dynamic-reconfiguration', target: 'param', name: ['동적 재설정', 'Live tuning'], about: ['움직이는 중에 값 바꾸기', 'Change values while moving'] },
  { slug: 'action-caller', target: 'action', name: ['액션 콜러', 'Action caller'], about: ['목표를 보내고 진행 보기', 'Send a goal and follow it'] },
  { slug: '2d-view', target: '2d', name: ['2D 뷰', '2D view'], about: ['지도, 라이다, 지나온 길', 'Map, lidar and trail'] },
  { slug: '3d-view', target: '3d', name: ['3D 뷰', '3D view'], about: ['로봇과 방을 돌려 보기', 'Look around the room'] },
] as const;

type LabGroup = { title: string; category: string; demos: ReadonlyArray<{ slug: string; name: Text }> };

export const LAB: readonly LabGroup[] = [
  {
    title: 'TensorFlow.js',
    category: 'tensorflow',
    demos: [
      { slug: 'simple-model', name: ['선형 회귀', 'Linear regression'] },
      { slug: 'image-classification', name: ['이미지 분류', 'Image classification'] },
      { slug: 'object-detection', name: ['객체 탐지', 'Object detection'] },
      { slug: 'question-and-answer', name: ['질의응답', 'Question answering'] },
    ],
  },
  {
    title: 'React 19',
    category: 'react',
    demos: [
      { slug: 'use-optimistic', name: ['useOptimistic', 'useOptimistic'] },
      { slug: 'use-action-state', name: ['useActionState', 'useActionState'] },
      { slug: 'use-form-status', name: ['useFormStatus', 'useFormStatus'] },
      { slug: 'use-api', name: ['use', 'use'] },
    ],
  },
  {
    title: 'Tailwind CSS v4',
    category: 'tailwind',
    demos: [
      { slug: 'jit-engine', name: ['JIT 엔진', 'JIT engine'] },
      { slug: 'arbitrary-values', name: ['임의의 값', 'Arbitrary values'] },
      { slug: 'container-queries', name: ['컨테이너 쿼리', 'Container queries'] },
      { slug: 'advanced-animations', name: ['애니메이션', 'Animations'] },
    ],
  },
];
