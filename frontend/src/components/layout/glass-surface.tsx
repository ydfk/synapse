import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
const LiquidGlass = lazy(() => import("liquid-glass-react"));
const key = "synapse-glass";
export function setGlassMotion(enabled: boolean) {
  localStorage.setItem(key, enabled ? "on" : "off");
  window.dispatchEvent(new Event(key));
}
export function motionEnabled() {
  return localStorage.getItem(key) !== "off";
}
class GlassBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
const corners = {
  sidebar: 24,
  toolbar: 20,
  drawer: 22,
  dialog: 24,
  review: 16,
  search: 24,
  account: 24,
  summary: 20,
  collection: 24,
  login: 28,
  action: 14,
  filters: 20,
};
type Variant = keyof typeof corners;
export function GlassSurface({ variant, active = true }: { variant: Variant; active?: boolean }) {
  const pointerHost = useRef<HTMLElement | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const el = layer.current;
    if (
      !active ||
      !el ||
      typeof ResizeObserver === "undefined" ||
      typeof IntersectionObserver === "undefined" ||
      !window.CSS?.supports("backdrop-filter", "blur(2px)")
    )
      return;
    pointerHost.current = el.parentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
    let visible = false;
    const refresh = () => setEnabled(visible && !reduced.matches && motionEnabled());
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.round(width), height: Math.round(height) });
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    resize.observe(el);
    observer.observe(el);
    reduced.addEventListener("change", refresh);
    window.addEventListener(key, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      resize.disconnect();
      observer.disconnect();
      reduced.removeEventListener("change", refresh);
      window.removeEventListener(key, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [active]);
  return (
    <div aria-hidden="true" data-glass={variant} ref={layer}>
      {active && enabled && size.width > 0 && size.height > 0 && (
        <GlassBoundary>
          <Suspense fallback={null}>
            <LiquidGlass
              key={size.width + "x" + size.height}
              mode={variant === "action" || variant === "search" ? "polar" : "standard"}
              displacementScale={variant === "sidebar" ? 46 : 32}
              blurAmount={0.14}
              saturation={135}
              aberrationIntensity={0.5}
              elasticity={variant === "action" ? 0.12 : 0}
              cornerRadius={corners[variant]}
              padding="0px"
              mouseContainer={pointerHost}
              style={{ position: "absolute", top: "50%", left: "50%" }}
            >
              <span className="block" style={size} />
            </LiquidGlass>
          </Suspense>
        </GlassBoundary>
      )}
    </div>
  );
}
