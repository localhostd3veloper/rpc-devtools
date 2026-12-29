import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const END_TOLERANCE_PX = 40;

export function useFollow(count: number, isOpen: boolean) {
  const endRef = useRef<HTMLDivElement>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const isActive = isFollowing && isOpen;

  useLayoutEffect(() => {
    if (isFollowing) endRef.current?.scrollIntoView({ block: 'end' });
  }, [count, isFollowing]);

  useEffect(() => {
    const scroller = endRef.current?.closest('.detail-pane');
    if (!isActive || !scroller) return;
    let lastTop = scroller.scrollTop;
    const stopWhenScrolledUp = () => {
      const hasMovedUp = scroller.scrollTop < lastTop;
      lastTop = scroller.scrollTop;
      const remainingPx = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      if (hasMovedUp && remainingPx > END_TOLERANCE_PX) setIsFollowing(false);
    };
    scroller.addEventListener('scroll', stopWhenScrolledUp, { passive: true });
    const resizing = new ResizeObserver(() => endRef.current?.scrollIntoView({ block: 'end' }));
    resizing.observe(scroller);
    return () => {
      scroller.removeEventListener('scroll', stopWhenScrolledUp);
      resizing.disconnect();
    };
  }, [isActive]);

  return { endRef, isFollowing: isActive, toggleFollow: () => setIsFollowing(!isFollowing) };
}
