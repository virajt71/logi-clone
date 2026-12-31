import { useEffect, useRef } from 'react';
import { lensPlace, type SpotlightSettings } from '../../../shared/spotlight';

/** The whole display, live. Asked for only while the lens shows; the app gives it to these windows alone. */
async function watch(): Promise<MediaStream | null> {
  const id = await window.spotlightBridge?.source();
  if (!id) return null;
  // Chromium's own way of naming a screen; the standard call needs a click, which this window never gets.
  const video = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id } };
  return navigator.mediaDevices.getUserMedia({ audio: false, video } as unknown as MediaStreamConstraints);
}

/** The magnifying lens on Windows. Linux draws its own in the device helper. */
export function Lens({ pointer, settings }: { pointer: { x: number; y: number }; settings: SpotlightSettings }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { diameter, centre, source } = lensPlace(pointer, { width: window.innerWidth, height: window.innerHeight }, settings);
  const now = useRef(source);
  now.current = source;

  useEffect(() => {
    const video = document.createElement('video');
    video.muted = true;
    let stream: MediaStream | null = null;
    let gone = false;
    let next = 0;
    const paint = () => {
      next = requestAnimationFrame(paint);
      const lens = canvas.current;
      const context = lens?.getContext('2d');
      if (!lens || !context || !video.videoWidth) return;
      // The picture is in the screen's own pixels, the page in logical ones.
      const scale = video.videoWidth / window.innerWidth;
      const { x, y, side } = now.current;
      context.clearRect(0, 0, lens.width, lens.height);
      context.drawImage(video, x * scale, y * scale, side * scale, side * scale, 0, 0, lens.width, lens.height);
      lens.style.visibility = 'visible';
    };
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    void watch().then(async (found) => {
      stream = found;
      if (gone || !found) return stop();
      video.srcObject = found;
      await video.play();
      paint();
    }).catch((err) => console.error('[spotlight] the screen could not be read:', err));
    return () => {
      gone = true;
      cancelAnimationFrame(next);
      stop();
    };
  }, []);

  const pixels = Math.round(diameter * window.devicePixelRatio);
  return (
    <canvas ref={canvas} width={pixels} height={pixels} className="lens"
      style={{ left: centre.x - diameter / 2, top: centre.y - diameter / 2, width: diameter, height: diameter, visibility: 'hidden' }} />
  );
}
