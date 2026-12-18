import { driveFileId, drivePreviewUrl } from "@/lib/video";

/**
 * A project's demo video, wherever it is kept: Drive's player in a frame for
 * the ones in the club's Drive, a plain <video> for the older ones on Blob.
 */
export function DemoVideo({ url, title, className = "" }: { url: string; title: string; className?: string }) {
  const id = driveFileId(url);
  if (id) {
    return (
      <iframe
        src={drivePreviewUrl(id)}
        title={`${title}: demo video`}
        allow="autoplay; fullscreen"
        allowFullScreen
        loading="lazy"
        className={`bg-ink ${className}`}
      />
    );
  }
  return <video src={url} controls playsInline preload="metadata" className={`bg-ink object-contain ${className}`} />;
}
