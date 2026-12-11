import { SoundChoice } from "./SoundChoice";
import { musicTracks, type MusicTrack } from "../lib/practicePreferences";

export function MusicPicker({
  track,
  playing,
  onChoose,
}: {
  track: MusicTrack;
  playing: MusicTrack | null;
  onChoose: (track: MusicTrack) => void;
}) {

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
            action={playing === option.id ? "停止" : undefined}
            onClick={() => onChoose(option.id)}
          />
        ))}
      </div>
    </section>
  );
}
