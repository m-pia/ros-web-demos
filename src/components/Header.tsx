'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import HamburgerIcon from './icons/HamburgerIcon';
import CloseIcon from './icons/CloseIcon';
import { useLanguage } from './Language';

const menuItems = [
  { href: '/#demos', ko: '데모', en: 'Demos' },
  { href: '/#lab', ko: '실험실', en: 'Lab' },
  { href: 'https://github.com/m-pia/ros-web-demos', ko: 'GitHub', en: 'GitHub' },
  { href: 'https://m-pia.com/', ko: 'Rostore', en: 'Rostore' },
];

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isHome = usePathname() === '/';
  const { english, toggle, t } = useLanguage();

  // 영어 글은 첫 화면에만 있다.
  const languageButton = isHome && (
    <button
      type="button"
      lang={english ? 'ko' : 'en'}
      onClick={toggle}
      className="min-h-11 rounded-lg border border-[#3a3250] px-3.5 hover:border-[#40f5c8] cursor-pointer"
    >
      {english ? '한국어' : 'English'}
    </button>
  );

  return (
    <header className="relative bg-[#14111c] text-[#f3f0fa]">
      <div className="mx-auto flex min-h-16 max-w-[1240px] items-center justify-between px-[max(16px,3vw)]">
        <Link href="/" className="text-lg font-bold">
          ROS Web Demos
          <span className="ml-2 text-sm font-normal text-[#b9b0cd]">{t('엠피아', 'by MPIA')}</span>
        </Link>

        {/* Desktop Menu */}
        <nav className="hidden items-center gap-5 md:flex">
          {menuItems.map((item) => (
            <Link key={item.href} href={item.href} className="transition-colors hover:text-[#40f5c8]">
              {t(item.ko, item.en)}
            </Link>
          ))}
          {languageButton}
        </nav>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setIsMenuOpen(true)}
          aria-label={t('메뉴 열기', 'Open menu')}
          className="grid size-11 place-items-center md:hidden"
        >
          <HamburgerIcon />
        </button>
      </div>

      {/* Mobile Menu (Overlay) */}
      <div
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity md:hidden ${isMenuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={() => setIsMenuOpen(false)}
      />

      {/* Mobile Menu (Content) */}
      <div
        className={`fixed right-0 top-0 z-50 h-full w-64 bg-[#1f1a2b] transition md:hidden ${isMenuOpen ? 'visible translate-x-0' : 'invisible translate-x-full'}`}
      >
        <div className="flex justify-end p-4">
          <button
            type="button"
            onClick={() => setIsMenuOpen(false)}
            aria-label={t('메뉴 닫기', 'Close menu')}
            className="grid size-11 place-items-center"
          >
            <CloseIcon />
          </button>
        </div>
        <nav className="flex flex-col items-start gap-4 px-6">
          {menuItems.map((item) => (
            <Link key={item.href} href={item.href} className="py-1.5 text-lg" onClick={() => setIsMenuOpen(false)}>
              {t(item.ko, item.en)}
            </Link>
          ))}
          {languageButton}
        </nav>
      </div>
    </header>
  );
}
