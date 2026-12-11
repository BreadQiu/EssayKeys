export function SoundChoice({
  name, description, selected, onClick, action,
}: {
  name: string;
  description: string;
  selected: boolean;
  onClick: () => void;
  action?: string;
}) {
  return (
    <button
      className={selected ? "sound-pack-card selected" : "sound-pack-card"}
      type="button"
      aria-pressed={selected}
      onClick={onClick}
    >
      <span className="sound-select-indicator" aria-hidden="true">{selected ? "●" : "○"}</span>
      <span className="sound-pack-copy">
        <strong>{name}</strong>
        <span className="sound-pack-description">{description}</span>
      </span>
      <span className="sound-pack-action">{action ?? (selected ? "已选" : "选择")}</span>
    </button>
  );
}
