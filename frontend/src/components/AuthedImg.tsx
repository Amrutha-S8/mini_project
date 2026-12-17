/**
 * <img> for backend images (snapshots, member photos). On another device every request needs the admin token,
 * which an <img src> cannot send, so with a stored token the image is fetched with it and shown from a blob URL.
 */
import { useEffect, useState } from "preact/hooks";
import { authedImageUrl } from "../api/client";
import { getAdminToken } from "../api/admin";

export function AuthedImg({ src, ...rest }: { src: string; alt: string; class?: string; style?: Record<string, string>; onError?: () => void }) {
  const [url, setUrl] = useState<string | null>(getAdminToken() ? null : src);
  useEffect(() => {
    if (!getAdminToken()) {
      setUrl(src);
      return;
    }
    const ctl = new AbortController();
    let made: string | null = null;
    authedImageUrl(src, ctl.signal).then((u) => { made = u; setUrl(u); }, () => setUrl(src)); // failure: plain URL -> onError fallback
    return () => {
      ctl.abort();
      if (made?.startsWith("blob:")) URL.revokeObjectURL(made);
    };
  }, [src]);
  return url ? <img src={url} {...rest} /> : null;
}
