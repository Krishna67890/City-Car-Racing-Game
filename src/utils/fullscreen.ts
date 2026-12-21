interface VendorFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozFullScreenElement?: Element | null;
  mozCancelFullScreen?: () => Promise<void> | void;
  msFullscreenElement?: Element | null;
  msExitFullscreen?: () => Promise<void> | void;
}

interface VendorFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

export function getNativeFullscreenElement(): Element | null {
  const doc = document as VendorFullscreenDocument;
  return (
    document.fullscreenElement ??
    doc.webkitFullscreenElement ??
    doc.mozFullScreenElement ??
    doc.msFullscreenElement ??
    null
  );
}

export function isNativeFullscreenSupported(): boolean {
  const doc = document as VendorFullscreenDocument;
  const el = document.documentElement as VendorFullscreenElement;
  const hasApi = Boolean(
    el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen,
  );
  if (!hasApi) return false;
  if (typeof document.fullscreenEnabled === 'boolean' && !document.fullscreenEnabled) {
    return false;
  }
  if (typeof doc.webkitFullscreenEnabled === 'boolean' && !doc.webkitFullscreenEnabled) {
    return false;
  }
  return true;
}

export async function requestAppFullscreen(target?: HTMLElement | null): Promise<boolean> {
  const el = (target || document.documentElement) as VendorFullscreenElement;
  try {
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' }).catch(() => el.requestFullscreen());
      return true;
    }
    if (el.webkitRequestFullscreen) {
      await Promise.resolve(el.webkitRequestFullscreen());
      return true;
    }
    if (el.mozRequestFullScreen) {
      await Promise.resolve(el.mozRequestFullScreen());
      return true;
    }
    if (el.msRequestFullscreen) {
      await Promise.resolve(el.msRequestFullscreen());
      return true;
    }
  } catch {
    return false;
  }
  return Boolean(getNativeFullscreenElement());
}

export async function exitAppFullscreen(): Promise<boolean> {
  const doc = document as VendorFullscreenDocument;
  try {
    if (document.exitFullscreen && document.fullscreenElement) {
      await document.exitFullscreen();
      return true;
    }
    if (doc.webkitExitFullscreen && doc.webkitFullscreenElement) {
      await Promise.resolve(doc.webkitExitFullscreen());
      return true;
    }
    if (doc.mozCancelFullScreen && doc.mozFullScreenElement) {
      await Promise.resolve(doc.mozCancelFullScreen());
      return true;
    }
    if (doc.msExitFullscreen && doc.msFullscreenElement) {
      await Promise.resolve(doc.msExitFullscreen());
      return true;
    }
  } catch {
    return false;
  }
  return !getNativeFullscreenElement();
}
