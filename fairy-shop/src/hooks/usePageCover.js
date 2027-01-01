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
 *   replay(): plays the current page's transition without leaving it.
 *   coverChange(change): makes some other change behind the home page's transition, even
 *     while `enabled` is false. With `restart`, the page starts over like a new one.
 */
export const usePageCover = ({ enabled, loadPage }) => {
  const location = useLocation();
  const [shown, setShown] = useState(location);
  const [changes, setChanges] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [runs, setRuns] = useState(0);
  const busyRef = useRef(false);
  const latestRef = useRef(null);
  const readyRef = useRef(null);

  if (shown !== location && (!enabled || shown.pathname === location.pathname)) setShown(location);

  useEffect(() => {
    latestRef.current = { path: location.pathname, location, shown: shown.pathname };
  });

  // change(startOver) runs while the page is hidden. startOver() gives the page a new key,
  // and resolves once it's on the screen.
  const playCover = useCallback((effect, change) => {
    busyRef.current = true;
    loadPage(latestRef.current.path).catch(() => {}); // Starts the download while the page is being covered.

    playPageCover(effect, async () => {
      // The visitor may have gone somewhere else in the meantime, such as back.
      const tooLong = new Promise((resolve) => { setTimeout(resolve, LONGEST_WAIT); });
      const loading = loadPage(latestRef.current.path).then(() => true, () => false);
      if (await Promise.race([loading, tooLong]) === false) {
        // The address is already the new page's. Loading it fresh also picks up a new
        // version of the site, whose files have different names.
        window.location.reload();
        await new Promise(() => {}); // Stays covered until the browser leaves.
      }
      await change(() => {
        const ready = new Promise((resolve) => { readyRef.current = resolve; });
        setChanges((n) => n + 1);
        return Promise.race([ready, tooLong]);
      });
      window.scrollTo({ top: 0, behavior: 'instant' });
      await nextFrame();
      await nextFrame();
      await Promise.race([document.fonts.ready, tooLong]); // The page may be the first to use its fonts.
    }).then(() => {
      busyRef.current = false;
      setReplaying(false);
      setRuns((n) => n + 1); // Checks for a page change that came in during this one.
    });
  }, [loadPage]);

  useEffect(() => {
    const target = location.pathname;
    if (!enabled || busyRef.current || (target === shown.pathname && !replaying)) return;
    playCover(target === '/' ? 'stardust' : 'heart', async (startOver) => {
      const latest = latestRef.current;
      if (latest.path === latest.shown) return;
      setShown(latest.location);
      await startOver();
    });
  }, [enabled, location, shown, replaying, runs, playCover]);

  const coverChange = useCallback((change, { restart }) => {
    if (busyRef.current) {
      change();
      return;
    }
    playCover('stardust', async (startOver) => {
      change();
      if (restart) await startOver();
    });
  }, [playCover]);

  const onPageReady = useCallback(() => readyRef.current?.(), []);
  const replay = useCallback(() => {
    if (enabled) setReplaying(true);
  }, [enabled]);

  return { shown, changes, onPageReady, replay, coverChange };
};
