import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

type Direction = "left" | "right";
type Point = { x: number; y: number };
type Limits = { min: Point; max: Point };
type Gesture = {
  id: number;
  start: Point;
  lastX: number;
  startOffset: Point;
  limits: Limits;
  dragging: boolean;
  listeners: AbortController;
};

const edgePadding = 8;

function getLimits(button: HTMLButtonElement, offset: Point): Limits {
  const { left, right, top, bottom } = button.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  return {
    min: { x: offset.x + edgePadding - left, y: offset.y + edgePadding - top },
    max: {
      x: offset.x + clientWidth - edgePadding - right,
      y: offset.y + clientHeight - edgePadding - bottom,
    },
  };
}

function limitOffset(value: Point, { min, max }: Limits): Point {
  return {
    x: Math.max(min.x, Math.min(max.x, value.x)),
    y: Math.max(min.y, Math.min(max.y, value.y)),
  };
}

const keyboardSteps = new Map<string, Point>([
  ["ArrowLeft", { x: -20, y: 0 }],
  ["ArrowRight", { x: 20, y: 0 }],
  ["ArrowUp", { x: 0, y: -20 }],
  ["ArrowDown", { x: 0, y: 20 }],
]);

export function ResultDragon({ visible }: { visible: boolean }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const hold = useRef<number | undefined>(undefined);
  const [hovered, setHovered] = useState(false);
  const [motion, setMotion] = useState<Direction | "pose" | null>(null);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });

  useEffect(() => {
    if (!visible) {
      setHovered(false);
      setMotion(null);
      return;
    }
    const button = buttonRef.current!;
    function containAfterResize() {
      const drawnOffset = {
        x: Number.parseFloat(button.style.getPropertyValue("--dragon-x")),
        y: Number.parseFloat(button.style.getPropertyValue("--dragon-y")),
      };
      setOffset(limitOffset(drawnOffset, getLimits(button, drawnOffset)));
    }
    containAfterResize();
    window.addEventListener("resize", containAfterResize);
    return () => {
      window.removeEventListener("resize", containAfterResize);
      window.clearTimeout(hold.current);
      gesture.current?.listeners.abort();
      gesture.current = null;
    };
  }, [visible]);

  function start(event: ReactPointerEvent<HTMLButtonElement>) {
    if (gesture.current || event.button !== 0) return;
    const button = event.currentTarget;
    const listeners = new AbortController();
    gesture.current = {
      id: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      lastX: event.clientX,
      startOffset: offset,
      limits: getLimits(button, offset),
      dragging: false,
      listeners,
    };
    const options = { capture: true, signal: listeners.signal };
    window.addEventListener("pointermove", move, options);
    window.addEventListener("pointerup", end, options);
    window.addEventListener("pointercancel", end, options);
    button.setPointerCapture(event.pointerId);
    hold.current = window.setTimeout(() => setMotion("pose"), 350);
  }

  function move(event: PointerEvent) {
    const press = gesture.current;
    if (!press || press.id !== event.pointerId) return;
    const dx = event.clientX - press.start.x;
    const dy = event.clientY - press.start.y;
    if (!press.dragging) {
      if (Math.hypot(dx, dy) < 6) return;
      window.clearTimeout(hold.current);
      press.dragging = true;
      setMotion("pose");
    }
    setOffset(limitOffset({ x: press.startOffset.x + dx, y: press.startOffset.y + dy }, press.limits));
    const step = event.clientX - press.lastX;
    if (Math.abs(step) >= 2) {
      press.lastX = event.clientX;
      setMotion(step < 0 ? "left" : "right");
    }
  }

  function end(event: PointerEvent) {
    const press = gesture.current;
    if (press?.id !== event.pointerId) return;
    window.clearTimeout(hold.current);
    press.listeners.abort();
    gesture.current = null;
    setMotion(null);
    if (event.pointerType === "mouse") {
      const hoveredElement = document.elementFromPoint(event.clientX, event.clientY);
      setHovered(event.type === "pointerup" && !!buttonRef.current?.contains(hoveredElement));
    }
  }

  return (
    <button
      ref={buttonRef}
      hidden={!visible}
      className="result-dragon"
      type="button"
      aria-label="奶娃，悬浮或长按摆姿势，可拖动或按方向键移动"
      data-motion={motion ?? (hovered ? "pose" : "laugh")}
      style={{ "--dragon-x": offset.x + "px", "--dragon-y": offset.y + "px" } as CSSProperties}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={start}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        const step = keyboardSteps.get(event.key);
        if (step) {
          event.preventDefault();
          setMotion(step.x === 0 ? "pose" : step.x < 0 ? "left" : "right");
          setOffset(limitOffset({ x: offset.x + step.x, y: offset.y + step.y }, getLimits(event.currentTarget, offset)));
        }
        if (event.key === "Enter" || event.key === " ") setMotion("pose");
      }}
      onKeyUp={() => setMotion(null)}
      onBlur={() => { if (!gesture.current) setMotion(null); }}
    />
  );
}
