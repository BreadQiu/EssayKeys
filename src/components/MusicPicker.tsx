import { useEffect, useRef, useState } from "react";
import { musicSource, practiceMusicVolume } from "../lib/practiceAudio";
import { musicTracks, type MusicTrack } from "../lib/practicePreferences";
import { SoundChoice } from "./SoundChoice";

type ActivePreview = { track: MusicTrack; audio: HTMLAudioElement };

export function MusicPicker({
  track,
  enabled,
  onChoose,
}: {
  track: MusicTrack;
  enabled: boolean;
  onChoose: (track: MusicTrack) => void;
}) {
  const players = useRef<Partial<Record<MusicTrack, HTMLAudioElement>>>({});
  const active = useRef<ActivePreview | null>(null);
  const [preview, setPreview] = useState<{ track: MusicTrack; loading: boolean } | null>(null);
  const [failed, setFailed] = useState(false);

  function stopPreview() {
    const current = active.current;
    active.current = null;
    current?.audio.pause();
    setPreview(null);
  }

  function reportFailure(player: ActivePreview) {
    if (active.current !== player) return;
    stopPreview();
    setFailed(true);
  }

  function playPreview(player: ActivePreview) {
    void player.audio.play().then(() => {
      if (active.current === player) setPreview({ track: player.track, loading: false });
    }).catch(() => {
      if (!document.hidden) reportFailure(player);
    });
  }

  function chooseMusic(next: MusicTrack) {
    onChoose(next);
    const wasPlaying = active.current?.track === next;
    if (active.current) stopPreview();
    setFailed(false);
    const audio = players.current[next];
    if (!enabled || wasPlaying || !audio) return;

    const player = { track: next, audio };
    active.current = player;
    setPreview({ track: next, loading: true });
    if (audio.error) audio.load();
    audio.currentTime = 0;
    audio.volume = practiceMusicVolume;
    playPreview(player);
  }

  useEffect(() => {
    if (!enabled) stopPreview();
  }, [enabled]);

  useEffect(() => {
    function syncVisibility() {
      const player = active.current;
      if (!player) return;
      if (document.hidden) player.audio.pause();
      else playPreview(player);
    }
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      const current = active.current;
      active.current = null;
      current?.audio.pause();
    };
  }, []);

  return (
    <section className="music-picker" aria-labelledby="music-picker-heading">
      <h2 id="music-picker-heading">配乐</h2>
      <div className="sound-pack-grid">
        {musicTracks.map((option) => (
          <SoundChoice
            key={option.id}
            name={option.name}
            description={option.description}
            selected={track === option.id}
            action={preview?.track === option.id ? (preview.loading ? "加载中…" : "停止") : undefined}
            onClick={() => chooseMusic(option.id)}
          />
        ))}
      </div>
      {failed && <p role="status">配乐加载失败，点曲目可以重试。</p>}
      {!enabled && <p>开启音乐后可以试听。</p>}
      {musicTracks.map(({ id }) => (
        <audio
          key={id}
          ref={(audio) => { if (audio) players.current[id] = audio; }}
          src={musicSource(id)}
          preload="auto"
          loop
        />
      ))}
    </section>
  );
}
