// Full screen for the videos on the app page. The video fills the window at
// once, and goes truly full screen where the browser allows it: some, like
// the preview inside another app, never say yes or no. iPhones only have
// Safari's own player, so there it opens in that.
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from '@/components/icons';

type SafariVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

interface ViewerProps {
  /** The video on the page: the viewer carries on from where it is. */
  from: HTMLVideoElement;
  onClose: (viewer: HTMLVideoElement) => void;
}

/** The viewer's insides, apart from it because the dialog only puts them on the page a moment later. */
function ViewerVideo({ from, onClose, label }: ViewerProps & { label: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useLayoutEffect(() => {
    const video = videoRef.current;
    const box = video?.parentElement;
    if (!video || !box) return;
    video.muted = from.muted;
    video.currentTime = from.ended ? 0 : from.currentTime;
    void video.play()?.catch(() => {});

    let full = false;
    const onChange = () => {
      if (document.fullscreenElement === box) full = true;
      else if (full) onClose(video);
    };
    document.addEventListener('fullscreenchange', onChange);
    void box.requestFullscreen?.()?.catch(() => {});
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      if (document.fullscreenElement === box) void document.exitFullscreen().catch(() => {});
    };
    // Once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <video
      ref={videoRef}
      src={from.getAttribute('src') ?? undefined}
      poster={from.poster}
      aria-label={label}
      loop={from.loop}
      controls
      // It's already as big as it gets.
      controlsList="nofullscreen"
      playsInline
    />
  );
}

function Viewer({ from, onClose }: ViewerProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  // The button that opened it, to go back to for people using a keyboard.
  const [opener] = useState(() => document.activeElement);
  const label = from.getAttribute('aria-label') ?? 'Video';
  const close = () => {
    const video = boxRef.current?.querySelector('video');
    if (video) onClose(video);
  };
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) close(); }}>
      <Dialog.Portal>
        <Dialog.Content ref={boxRef} className="ap-viewer" aria-describedby={undefined} onCloseAutoFocus={() => { if (opener instanceof HTMLElement) opener.focus({ preventScroll: true }); }}>
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          <ViewerVideo from={from} onClose={onClose} label={label} />
          <Dialog.Close className="ap-onvideo ap-viewer__close" aria-label="Close the video">
            <X aria-hidden />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface FullScreen {
  open: () => void;
  /** True while the viewer has taken over from the video on the page. */
  watching: boolean;
  /** Goes anywhere in the component. */
  viewer: ReactNode;
}

/** `onClose` runs once the video on the page has caught up with the viewer; `playing` is whether the viewer was. */
export function useFullScreen(ref: RefObject<SafariVideo>, onClose: (playing: boolean) => void): FullScreen {
  const [from, setFrom] = useState<HTMLVideoElement | null>(null);

  const open = () => {
    const video = ref.current;
    if (!video) return;
    const canFill = 'requestFullscreen' in Element.prototype;
    if (!canFill && video.webkitEnterFullscreen) {
      openInSafari(video, onClose);
      return;
    }
    video.pause();
    setFrom(video);
  };

  const close = (viewer: HTMLVideoElement) => {
    if (from) {
      from.currentTime = viewer.currentTime;
      from.muted = viewer.muted;
    }
    setFrom(null);
    onClose(!viewer.paused);
  };

  return { open, watching: !!from, viewer: from && <Viewer from={from} onClose={close} /> };
}

function openInSafari(video: SafariVideo, onClose: (playing: boolean) => void) {
  const enter = () => {
    try {
      video.webkitEnterFullscreen?.();
    } catch {
      return;
    }
    // Safari pauses the video a moment after its player closes, so wait for that.
    video.addEventListener('webkitendfullscreen', () => window.setTimeout(() => onClose(true), 500), { once: true });
  };
  void video.play()?.catch(() => {});
  // Its player only opens once it knows the video's size.
  if (video.readyState >= 1) enter();
  else video.addEventListener('loadedmetadata', enter, { once: true });
}
