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
  const progressRef = useRef<SVGSVGElement>(null);
  const seekRef = useRef<HTMLInputElement>(null);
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

  // Paint the slider at display refresh rate while the text clock updates in whole seconds.
  const syncProgress = useCallback(() => {
    const video = videoRef.current;
    const seek = seekRef.current;
    if (!video || !seek || !duration) return;
    seek.valueAsNumber = video.currentTime;
    progressRef.current?.style.setProperty("--progress", `calc(3.5px + (100% - 7px) * ${video.currentTime / duration})`);
  }, [duration]);

  useEffect(() => {
    syncProgress();
    if (!playing) return;
    let frame: number;
    function tick() {
      syncProgress();
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, syncProgress]);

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
            onTimeUpdate={(e) => setTime(Math.floor(e.currentTarget.currentTime))}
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
        <button type="button" onClick={toggle} data-width-label="Pause" disabled={!ready} aria-label={playing ? "Pause video" : "Play video"}>
          <LetterSwap text={playing ? "Pause" : "Play"} />
        </button>
        <button
          type="button"
          onClick={toggleMute}
          data-width-label="Sound off"
          disabled={!ready}
          aria-pressed={!muted}
          aria-label={muted ? "Turn sound on" : "Turn sound off"}
        >
          <LetterSwap text={muted ? "Sound off" : "Sound on"} />
        </button>
        <div className={styles.timeline}>
          <input
            className={styles.seek}
            type="range"
            min={0}
            max={duration || 0}
            step="any"
            ref={seekRef}
            disabled={!ready || !duration}
            aria-label="Seek"
            aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
            onChange={(e) => {
              const v = videoRef.current;
              if (v) v.currentTime = Number(e.target.value);
              syncProgress();
              setTime(Math.floor(e.target.valueAsNumber));
            }}
          />
          <svg width="100%" height="16" aria-hidden="true" ref={progressRef}>
            <rect y="8" width="100%" height="1" opacity="0.25" />
            <rect y="8" height="1" style={{ width: "var(--progress, 0%)" }} />
            {!!duration && (
              <rect y="5" width="7" height="7" style={{ x: "var(--progress, 0%)", transform: "translateX(-3.5px)" }} />
            )}
          </svg>
        </div>
        <span className={styles.time} aria-hidden="true">
          {fmt(time)} / {fmt(duration)}
        </span>
        <button type="button" onClick={toggleFull} data-width-label="Full screen" disabled={!ready} aria-label={full ? "Exit full screen" : "Full screen"}>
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
