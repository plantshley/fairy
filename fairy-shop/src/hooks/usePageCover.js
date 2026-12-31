import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { playPageCover } from '../components/pixel/pageCover';

const LONGEST_WAIT = 6000; // The cover opens by then, even if the page is still loading.
const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(resolve); });

/**
 * Changes pages behind the pixel theme's transitions. While `enabled` is false, pages
 * change right away.
 *   shown: the location to render. It lags behind the real one until the cover closes.
 *   changes: goes up by one for each page that changed behind a cover.
 *   onPageReady: call it when the new page has mounted.
 *   playNext(effect): plays that effect, even if the page doesn't change.
 */
export const usePageCover = ({ enabled, loadPage }) => {
  const location = useLocation();
  const [shown, setShown] = useState(location);
  const [changes, setChanges] = useState(0);
  const [wanted, setWanted] = useState(null);
  const [runs, setRuns] = useState(0);
  const busyRef = useRef(false);
  const latestRef = useRef(null);
  const readyRef = useRef(null);
  const clickRef = useRef({ time: -Infinity });

  if (shown !== location && (!enabled || shown.pathname === location.pathname)) setShown(location);

  useEffect(() => {
    latestRef.current = { path: location.pathname, location, shown: shown.pathname };
  });

  // Where the last click was, or the middle of the button if a key pressed it.
  useEffect(() => {
    const onClick = (e) => {
      const box = e.detail ? null : e.target.getBoundingClientRect?.();
      clickRef.current = {
        time: performance.now(),
        at: box ? [box.x + box.width / 2, box.y + box.height / 2] : [e.clientX, e.clientY],
      };
    };
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    const target = location.pathname;
    if (!enabled || busyRef.current || (target === shown.pathname && !wanted)) return;
    busyRef.current = true;
    loadPage(target).catch(() => {}); // Starts the download while the page is being covered.

    const { time, at } = clickRef.current;
    const from = performance.now() - time < 500 ? at : [window.innerWidth / 2, window.innerHeight / 2];
    playPageCover(wanted ?? (target === '/build' ? 'heart' : 'blocks'), from, async () => {
      // The visitor may have gone somewhere else in the meantime, such as back.
      const tooLong = new Promise((resolve) => { setTimeout(resolve, LONGEST_WAIT); });
      const loading = loadPage(latestRef.current.path).then(() => true, () => false);
      if (await Promise.race([loading, tooLong]) === false) {
        // The address is already the new page's. Loading it fresh also picks up a new
        // version of the site, whose files have different names.
        window.location.reload();
        await new Promise(() => {}); // Stays covered until the browser leaves.
      }
      const latest = latestRef.current;
      if (latest.path !== latest.shown) {
        const ready = new Promise((resolve) => { readyRef.current = resolve; });
        setShown(latest.location);
        setChanges((n) => n + 1);
        await Promise.race([ready, tooLong]);
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
      await nextFrame();
      await nextFrame();
    }).then(() => {
      busyRef.current = false;
      setWanted((now) => (now === wanted ? null : now));
      setRuns((n) => n + 1); // Checks for a page change that came in during this one.
    });
  }, [enabled, location, shown, wanted, runs, loadPage]);

  const onPageReady = useCallback(() => readyRef.current?.(), []);
  const playNext = useCallback((effect) => {
    if (enabled) setWanted(effect);
  }, [enabled]);

  return { shown, changes, onPageReady, playNext };
};
