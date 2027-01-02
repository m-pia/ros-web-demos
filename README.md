# ros-web-demos

브라우저에서 ROS 2 토픽, 서비스, 액션을 다뤄 보는 웹 데모 모음입니다.
첫 화면에서는 로봇이나 ROS 없이 가상 로봇으로 만져 볼 수 있습니다.
TensorFlow.js, React 19, Tailwind CSS v4 데모도 함께 있습니다.

[test.m-pia.com](https://test.m-pia.com)에서 바로 볼 수 있습니다.

![토픽 뷰어 화면. 연결 주소, 토픽 구독과 발행, 로그 칸이 있습니다.](docs/topic-viewer.png)

## 첫 화면

지도 위의 가상 로봇을 버튼, 키보드 화살표, 지도 클릭으로 움직입니다.
토픽, 서비스, 파라미터, 액션 탭에서 오가는 메시지를 봅니다.
로봇과 메시지는 브라우저 안에서 만든 예제이고, 코드는 `src/components/home`에 있습니다.

## 내 로봇에 연결하는 데모

`roslibjs`로 WebSocket 서버에 연결합니다.
기본 주소는 `ws://localhost:9090`이라 ROS 쪽 서버를 먼저 켜야 합니다.

| 데모 | 하는 일 | 경로 |
| --- | --- | --- |
| 토픽 뷰어 | 토픽을 구독하고 메시지를 발행합니다. | `/demos/ros/topic-viewer` |
| 서비스 콜러 | 서비스를 호출하고 응답을 봅니다. | `/demos/ros/service-caller` |
| 파라미터 뷰어 | 파라미터를 보고 바꿉니다. | `/demos/ros/parameter-viewer` |
| 액션 콜러 | 액션을 호출하고 피드백과 결과를 봅니다. | `/demos/ros/action-caller` |
| 동적 재설정 | 노드의 파라미터를 실행 중에 바꿉니다. | `/demos/ros/dynamic-reconfiguration` |
| 2D 뷰 | `ros2djs`로 2D 지도를 그립니다. | `/demos/ros/2d-view` |
| 3D 뷰 | `ros3djs`로 로봇 모델을 그립니다. | `/demos/ros/3d-view` |

## 그 밖의 데모

| 분류 | 데모 | 경로 |
| --- | --- | --- |
| TensorFlow.js | 선형 회귀, 이미지 분류, 객체 탐지, 질의응답 | `/demos/tensorflow` |
| React 19 | `useOptimistic`, `useActionState`, `useFormStatus`, `use` | `/demos/react` |
| Tailwind CSS v4 | JIT 엔진, 임의의 값, 컨테이너 쿼리, 애니메이션 | `/demos/tailwind` |

## 실행하기

```bash
npm install
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 엽니다.
