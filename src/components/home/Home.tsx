'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { useLanguage } from '@/components/Language';
import { LAB, ROS_DEMOS } from './content';
import styles from './home.module.css';
import Playground, { type PlaygroundHandle } from './Playground';

export default function Home() {
  const { english, t } = useLanguage();
  const language = english ? 1 : 0;
  const playground = useRef<PlaygroundHandle>(null);

  return (
    <div className={styles.home}>
      <div className={styles.wrap}>
        <Playground ref={playground} />
      </div>

      <section id="demos">
        <div className={styles.wrap}>
          <h2>{t('데모 7개를 한 화면에 모았습니다', 'Seven demos, one screen')}</h2>
          <p className={styles.lead}>{t('누르면 위 화면에서 바로 열립니다.', 'Pick one to open it above.')}</p>
          <div className={styles.demoList}>
            {ROS_DEMOS.map(({ slug, target, name, about }) => (
              <button key={slug} type="button" onClick={() => playground.current?.open(target)}>
                <b>{name[language]}</b>
                <span>{about[language]}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="lab" className={styles.lab}>
        <div className={styles.wrap}>
          <h2>{t('실험실', 'Lab')}</h2>
          <p className={styles.lead}>
            {t('ROS를 쓰지 않는 웹 실험입니다.', 'Web experiments that do not use ROS.')}
          </p>
          <div className={styles.labGroups}>
            {LAB.map(({ title, category, demos }) => (
              <div key={category}>
                <h3>{title}</h3>
                {demos.map(({ slug, name }) => (
                  <Link key={slug} href={`/demos/${category}/${slug}`}>
                    {name[language]}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.rostore}>
        <div className={styles.wrap}>
          <div>
            <h2>{t('실제 로봇을 구성하고 있다면', 'Setting up a real robot?')}</h2>
            <p>
              {t(
                'Rostore는 로봇 부품과 ROS 2 패키지를 찾고, 화면에서 선으로 이어 launch 파일을 만듭니다. 지금은 초대받은 계정으로 쓸 수 있습니다.',
                'Rostore finds robot parts and ROS 2 packages, lets you wire them on screen and exports a launch file. It is invite-only for now.',
              )}
            </p>
          </div>
          <a href="https://m-pia.com/">{t('Rostore 보기', 'See Rostore')}</a>
        </div>
      </section>
    </div>
  );
}
