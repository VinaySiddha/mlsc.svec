'use client';

import dynamic from 'next/dynamic';

const CelebrationPopup = dynamic(
  () => import('@/components/celebration-popup').then((m) => m.CelebrationPopup),
  { ssr: false }
);

const KiriBot = dynamic(
  () => import('@/components/kiri-bot').then((m) => m.KiriBot),
  { ssr: false }
);

const TicketFloatingButton = dynamic(
  () => import('@/components/ticket-floating-button').then((m) => m.TicketFloatingButton),
  { ssr: false }
);

export function DeferredCelebrationPopup() {
  return <CelebrationPopup />;
}

export function DeferredFloatingWidgets() {
  return (
    <>
      <KiriBot />
      <TicketFloatingButton />
    </>
  );
}
