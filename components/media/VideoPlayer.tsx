"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stillAt, type MediaAsset } from "@/content/portfolio";
import { LetterSwap } from "@/components/LetterSwap";
import styles from "./VideoPlayer.module.css";

/**
 * Reusable video player with the site's own minimal controls:
 * play/pause, sound on/off, a thin seek line, time, and full screen.
 *
 * - Fills its parent's box; the parent decides the size (true aspect ratio).
 * - Nothing downloads until the player is mounted (it lives inside the viewer, which only
 *   opens on request), then only metadata until it plays.
 * - Plays inline on phones (no forced full screen); full screen is a button.
 * - Keyboard: Space or K play/pause, M sound, F full screen; the seek line takes arrow keys.
 * - Empty `src`: a labelled placeholder with the controls switched off.
 */
export function VideoPlayer({
  asset,
  placeholderBackground,
  autoPlay = true,
  startMuted = false,
  className,
}: {
  asset: MediaAsset;
  placeholderBackground?: string;
  autoPlay?: boolean;
  startMuted?: boolean;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(startMuted);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [full, setFull] = useState(false);
  const ready = !!asset.src;

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !ready || !autoPlay) return;
    v.muted = startMuted;
    v.play().catch(() => {
      // Browser refused sound without a gesture: fall back to a muted start.
      v.muted = true;
      setMuted(true);
      v.play().catch(() => {});
    });
  }, [asset.src, ready, autoPlay, startMuted]);

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === wrapRef.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggle = useCallback(() => {
    const v = videoRef.current;
    if (!v || !ready) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }, [ready]);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v || !ready) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  }, [ready]);

  const toggleFull = useCallback(() => {
    const wrap = wrapRef.current;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!wrap || !v || !ready) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
    else v.webkitEnterFullscreen?.(); // iPhone
  }, [ready]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.tagName === "INPUT") return;
    const k = e.key.toLowerCase();
    if ((k === " " && t.tagName !== "BUTTON") || k === "k") {
      e.preventDefault();
      toggle();
    } else if (k === "m") toggleMute();
    else if (k === "f") toggleFull();
  };

  const pct = duration ? (time / duration) * 100 : 0;

  return (
    <div
      ref={wrapRef}
      className={`${styles.player} ${className ?? ""}`}
      data-full={full || undefined}
      onKeyDown={onKeyDown}
    >
      <div
        className={styles.screen}
        style={!ready && placeholderBackground ? { background: placeholderBackground } : undefined}
      >
        {ready ? (
          <video
            ref={videoRef}
            className={styles.video}
            src={asset.src}
            poster={stillAt(asset, 1600) || undefined}
            aria-label={asset.alt}
            playsInline
            loop
            preload="metadata"
            muted={muted}
            onClick={toggle}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          />
        ) : (
          <div className={styles.placeholder} role="img" aria-label={asset.alt}>
            <span>{asset.label ?? "Placeholder"}</span>
            <span className={styles.muted}>Video not added yet</span>
          </div>
        )}
      </div>

      <div className={styles.bar}>
        <button type="button" onClick={toggle} disabled={!ready} aria-label={playing ? "Pause video" : "Play video"}>
          <LetterSwap text={playing ? "Pause" : "Play"} />
        </button>
        <button
          type="button"
          onClick={toggleMute}
          disabled={!ready}
          aria-pressed={!muted}
          aria-label={muted ? "Turn sound on" : "Turn sound off"}
        >
          <LetterSwap text={muted ? "Sound off" : "Sound on"} />
        </button>
        <input
          className={styles.seek}
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(time, duration || 0)}
          disabled={!ready || !duration}
          aria-label="Seek"
          aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
          style={{ backgroundSize: `${pct}% 1px, 100% 1px` }}
          onChange={(e) => {
            const v = videoRef.current;
            if (v) v.currentTime = Number(e.target.value);
            setTime(Number(e.target.value));
          }}
        />
        <span className={styles.time} aria-hidden="true">
          {fmt(time)} / {fmt(duration)}
        </span>
        <button type="button" onClick={toggleFull} disabled={!ready} aria-label={full ? "Exit full screen" : "Full screen"}>
          <LetterSwap text={full ? "Exit" : "Full screen"} />
        </button>
      </div>
    </div>
  );
}

function fmt(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}
