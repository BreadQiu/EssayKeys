import { playKeySound, unlockKeySounds } from "../lib/audio";
import { paceSpeeds, type PaceSpeed } from "../lib/practicePreferences";

export type PracticeControlProps = {
  paceEnabled: boolean;
  paceSpeed: PaceSpeed;
  onPaceEnabledChange: (enabled: boolean) => void;
  onPaceSpeedChange: (speed: PaceSpeed) => void;
  soundEnabled: boolean;
  soundPackId: string;
  musicEnabled: boolean;
  onMusicEnabledChange: (enabled: boolean) => void;
  onSoundEnabledChange: (enabled: boolean) => void;
  effectsEnabled: boolean;
  onEffectsEnabledChange: (enabled: boolean) => void;
  onOpenSettings?: () => void;
};

function PreferenceSwitch({
  label, enabled, onChange, title, onSwitch, soundPackId, playOnEnable,
}: {
  label: string;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  title?: string;
  onSwitch?: () => void;
  soundPackId: string;
  playOnEnable: boolean;
}) {
  const isPace = label === "奶娃";
  return (
    <button
      type="button"
      className={isPace ? "pace-switch" : "audio-switch"}
      role="switch"
      aria-checked={enabled}
      aria-label={label === "特效" ? label : undefined}
      title={title}
      onMouseDown={onSwitch ? (event) => event.preventDefault() : undefined}
      onClick={() => {
        if (!enabled && playOnEnable) {
          void unlockKeySounds(soundPackId);
          playKeySound("type", true, soundPackId);
        }
        onChange(!enabled);
        onSwitch?.();
      }}
    >
      <span className="pace-switch-mark" aria-hidden="true" />
      {isPace ? label : label + (enabled ? "开" : "关")}
    </button>
  );
}

export function PaceSwitch({ paceEnabled, onPaceEnabledChange, soundEnabled, soundPackId, onSwitch }:
  Pick<PracticeControlProps, "paceEnabled" | "onPaceEnabledChange" | "soundEnabled" | "soundPackId">
  & { onSwitch?: () => void }
) {
  return (
    <PreferenceSwitch
      label="奶娃"
      enabled={paceEnabled}
      onChange={onPaceEnabledChange}
      soundPackId={soundPackId}
      playOnEnable={soundEnabled}
      onSwitch={onSwitch}
    />
  );
}

export function PracticeControls(props: PracticeControlProps & { onSwitch?: () => void }) {
  const switches = [
    { label: "音效", enabled: props.soundEnabled, onChange: props.onSoundEnabledChange },
    { label: "音乐", enabled: props.musicEnabled, onChange: props.onMusicEnabledChange },
    {
      label: "特效", enabled: props.effectsEnabled, onChange: props.onEffectsEnabledChange,
      title: "连击字幕与音效、变色、火焰和配乐变速",
    },
  ];

  return (
    <div className="practice-controls">
      <PaceSwitch {...props} />
      {switches.map((option) => (
        <PreferenceSwitch
          key={option.label}
          {...option}
          soundPackId={props.soundPackId}
          playOnEnable={option.label === "音效" || props.soundEnabled}
          onSwitch={props.onSwitch}
        />
      ))}
      <label className="pace-speed">
        <span className="pace-speed-label">奶娃速度</span>
        <input
          type="range"
          min={10}
          max={50}
          step={10}
          value={props.paceSpeed}
          aria-valuetext={props.paceSpeed + " WPM"}
          onChange={(event) => {
            const speed = paceSpeeds.find((option) => option === event.currentTarget.valueAsNumber);
            if (speed !== undefined) props.onPaceSpeedChange(speed);
          }}
        />
        <span aria-hidden="true">{props.paceSpeed} WPM</span>
      </label>
      {props.onOpenSettings && (
        <button type="button" className="settings-link" onClick={props.onOpenSettings}>
          <span aria-hidden="true">⚙</span> 设置
        </button>
      )}
    </div>
  );
}
