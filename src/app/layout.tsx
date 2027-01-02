import type { Metadata } from 'next';
import { Geist, Geist_Mono, IBM_Plex_Mono, IBM_Plex_Sans_KR } from 'next/font/google';
import './globals.css';
import Header from '@/components/Header';
import { LanguageProvider } from '@/components/Language';
import Script from 'next/script';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const plexSansKr = IBM_Plex_Sans_KR({
  variable: '--font-plex-sans-kr',
  weight: ['400', '600', '700'],
  subsets: ['latin'],
});

const plexMono = IBM_Plex_Mono({
  variable: '--font-plex-mono',
  weight: '400',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'ROS Web Demos',
  description: '가상 로봇으로 ROS 2 토픽, 서비스, 파라미터, 액션을 브라우저에서 만져 보는 웹 데모입니다.',
  icons: {
    icon: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${plexSansKr.variable} ${plexMono.variable} antialiased min-h-screen flex flex-col bg-gray-900 text-white`}
      >
        <LanguageProvider>
          <Header />
          <main className="flex-grow">{children}</main>
        </LanguageProvider>
        <footer className="bg-[#14111c] py-6 text-[15px] text-[#b9b0cd]">
          <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-x-6 gap-y-2 px-[max(16px,3vw)]">
            <span>© MPIA</span>
            <a href="https://github.com/m-pia/ros-web-demos" className="hover:text-[#40f5c8]">
              github.com/m-pia/ros-web-demos
            </a>
          </div>
        </footer>
        <Script src="https://static.robotwebtools.org/EventEmitter2/current/eventemitter2.min.js" />
        <Script src="https://static.robotwebtools.org/roslibjs/current/roslib.min.js" />
        <Script src="https://static.robotwebtools.org/ros2djs/current/ros2d.min.js" />
        <Script src="https://static.robotwebtools.org/ros3djs/current/ros3d.min.js" />
      </body>
    </html>
  );
}
