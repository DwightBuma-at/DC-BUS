import { BusFront, CloudOff, FastForward, Pause, Play, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { RoutePlate } from "@/components/transit/RoutePlate";
import type { Direction, LiveBus, LiveRoute } from "@/types/live";
import { directionEnd } from "@/utils/routeName";
import { computeBusRouteProgress, measurePattern, progressAt } from "@/utils/routeProgress";
import { useMediaQuery } from "@/utils/useMediaQuery";
import { Dashboard } from "./Dashboard";
import { RideScene, type RideStop, type RideView } from "./rideScene";
import { TourDrive } from "./tourDrive";

/** Bus reports come every 2 s. */
const GLIDE_MS = 2200;
const PACES = [1, 2, 4];

interface BusRideProps {
  route: LiveRoute;
  direction: Direction;
  /** Set to ride along with a running bus. Without one, the ride plays the route from its first stop. */
  bus: LiveBus | null;
  busNumber: string | null;
  onRideRoute: () => void;
  onClose: () => void;
}

function SteeringWheel({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M3.5 10.5 9.8 12M20.5 10.5 14.2 12M12 14.2V21" />
    </svg>
  );
}

export function BusRide({ route, direction, bus, busNumber, onRideRoute, onClose }: BusRideProps) {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const pattern = useMemo(() => measurePattern(route, direction), [route, direction]);
  const touring = busNumber === null;

  const dialogRef = useRef<HTMLDialogElement>(null);
  const sceneBox = useRef<HTMLDivElement>(null);
  const wheel = useRef<SVGGElement>(null);
  const scene = useRef<RideScene | null>(null);
  const glide = useRef<{ from: number; to: number; startedAt: number } | null>(null);
  const kmNow = useRef(0);
  const dragX = useRef<number | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<RideView>("outside");
  const [playing, setPlaying] = useState(!reducedMotion);
  const [pace, setPace] = useState(1);
  const [hud, setHud] = useState({ km: 0, speed: 0 });

  const controls = useRef({ playing, pace, busSpeed: 0 });
  useEffect(() => {
    controls.current = { playing, pace, busSpeed: bus?.speed_kph ?? 0 };
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  // Each report moves the target; the frame loop glides towards it.
  useEffect(() => {
    if (!bus) return;
    const to = computeBusRouteProgress(bus, route).km;
    const from = glide.current ? kmNow.current : to;
    // Small steps back are GPS noise. Buses do not reverse down the highway.
    glide.current = { from, to: to < from && from - to < 0.05 ? from : to, startedAt: performance.now() };
  }, [bus, route]);

  useEffect(() => {
    if (!sceneBox.current || !pattern) return;
    setStatus("loading");
    const { line, stopKm } = pattern;
    const drive = new TourDrive(line, stopKm.filter((km) => km !== null), kmNow.current);
    const created = new RideScene(
      sceneBox.current,
      line,
      { number: route.code.replace(/^R/, ""), destination: directionEnd(route, direction), color: route.corridor === "South" ? "#1257e0" : "#0a86d1" },
      glide.current?.to ?? kmNow.current,
      reducedMotion,
      () => setStatus("ready"),
      () => setStatus("failed")
    );
    scene.current = created;

    let last = performance.now();
    let hudAt = 0;
    let steer = 0;
    let frame = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { playing, pace, busSpeed } = controls.current;
      let speed = busSpeed;
      if (touring) {
        if (playing) drive.advance(dt * pace);
        kmNow.current = drive.km;
        speed = playing ? drive.speedKph : 0;
        if (playing && drive.finished) setPlaying(false);
      } else if (glide.current) {
        const { from, to, startedAt } = glide.current;
        kmNow.current = Math.abs(to - from) > 0.5 ? to : from + (to - from) * Math.min(1, (now - startedAt) / GLIDE_MS);
      }
      const turning = created.frame(kmNow.current, dt);
      steer += (Math.max(-110, Math.min(110, turning * 4)) - steer) * Math.min(1, dt * 5);
      if (wheel.current) wheel.current.style.transform = `rotate(${steer.toFixed(1)}deg)`;
      if (now - hudAt > 250) {
        hudAt = now;
        setHud({ km: kmNow.current, speed });
      }
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      created.destroy();
      scene.current = null;
    };
  }, [pattern, route, direction, touring, reducedMotion, attempt]);

  useEffect(() => scene.current?.setView(view), [view, attempt, pattern]);

  const progress = useMemo(() => progressAt(route, direction, hud.km, { marginKm: 0.012 }), [route, direction, hud.km]);
  useEffect(() => {
    if (!pattern) return;
    scene.current?.setStops(
      progress.timeline.flatMap(({ stop, etaMin, state }, i): RideStop[] => {
        const km = pattern.stopKm[i];
        return km === null ? [] : [{ name: stop.name, km, eta: state === "passed" || etaMin === null ? "" : `${etaMin} min` }];
      })
    );
  }, [progress, pattern]);

  const missing = !touring && !bus;
  const finished = touring && pattern !== null && hud.km >= pattern.line.total - 0.002;
  const { next } = progress;

  const onPointerDown = (e: PointerEvent) => {
    dragX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (dragX.current === null) return;
    scene.current?.look((dragX.current - e.clientX) * 0.25);
    dragX.current = e.clientX;
  };
  const onPointerUp = () => {
    dragX.current = null;
    scene.current?.stopLooking();
  };

  const play = () => {
    if (finished) {
      kmNow.current = 0;
      setAttempt((n) => n + 1);
      setPlaying(true);
    } else setPlaying((p) => !p);
  };

  const round = "flex size-12 shrink-0 items-center justify-center rounded-full transition-colors";

  return (
    <dialog
      ref={dialogRef}
      aria-label={`3D ride, route ${route.code.replace(/^R/, "")}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-[#cfe6ff] text-ink"
    >
      <div
        className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div ref={sceneBox} className="h-full w-full" />
      </div>
      <Dashboard wheelRef={wheel} visible={view === "driver" && status === "ready"} />

      {status !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-linear-to-b from-[#0d4fd6] to-[#5ea6fb] px-6 text-center text-white">
          {status === "loading" ? (
            <div role="status" className="flex flex-col items-center gap-3">
              <img src="/images/bus.webp" alt="" width={640} height={527} className="h-auto w-48 animate-pulse" />
              <p className="text-lg font-bold">Starting your ride…</p>
            </div>
          ) : (
            <div role="alert" className="flex flex-col items-center gap-4">
              <CloudOff className="size-12" aria-hidden="true" />
              <p className="text-lg font-bold">The 3D view didn’t load</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="h-12 rounded-full bg-white px-6 font-bold text-brand hover:bg-sky">
                Try again
              </button>
            </div>
          )}
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-white p-2 pr-4 shadow-float">
          <RoutePlate route={route} />
          <p className="min-w-0 truncate font-bold">{directionEnd(route, direction)}</p>
          {touring && <span className="shrink-0 rounded-full bg-sky px-2.5 py-1 text-sm font-bold text-brand">Preview</span>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close 3D ride" title="Close" className={`${round} pointer-events-auto bg-white shadow-float hover:bg-sky`}>
          <X className="size-6" aria-hidden="true" />
        </button>
      </div>

      <div className="absolute inset-x-3 bottom-3 rounded-3xl bg-white p-4 shadow-float sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-92">
        {missing ? (
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold">This bus isn’t running</p>
            <button type="button" onClick={onRideRoute} className="h-11 shrink-0 rounded-full bg-brand px-5 font-bold text-white hover:bg-brand-deep">
              Ride route
            </button>
          </div>
        ) : (
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-soft">{next ? "Next stop" : "Last stop"}</p>
              <p className="line-clamp-2 text-lg font-extrabold leading-6">{next?.stop.name ?? progress.destination}</p>
            </div>
            <div className="flex shrink-0 gap-4 text-right leading-none tabular-nums">
              {next?.etaMin != null && (
                <p>
                  <span className="block text-3xl font-extrabold tracking-[-0.02em] text-brand">{next.etaMin}</span>
                  <span className="text-sm font-semibold text-ink-soft">min</span>
                </p>
              )}
              <p>
                <span className="block text-3xl font-extrabold tracking-[-0.02em]">{Math.round(hud.speed)}</span>
                <span className="text-sm font-semibold text-ink-soft">km/h</span>
              </p>
            </div>
          </div>
        )}

        <div className="mt-3 flex items-center gap-2">
          <div className="grid h-12 flex-1 grid-cols-2 gap-1 rounded-full bg-sky p-1" role="group" aria-label="Camera">
            {([["outside", "Outside", BusFront], ["driver", "Driver", SteeringWheel]] as const).map(([option, label, Icon]) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={`flex items-center justify-center gap-1.5 rounded-full font-bold transition-colors ${
                  view === option ? "bg-white text-brand shadow-card" : "text-ink-soft hover:text-ink"
                }`}
              >
                <Icon className="size-4.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          {touring && (
            <>
              <button
                type="button"
                onClick={() => setPace((p) => PACES[(PACES.indexOf(p) + 1) % PACES.length])}
                aria-label={`Speed ${pace} times. Change speed`}
                title="Speed"
                className={`${round} gap-0.5 bg-sky text-sm font-extrabold text-brand hover:bg-rule`}
              >
                <FastForward className="size-3.5" aria-hidden="true" />
                {pace}×
              </button>
              <button
                type="button"
                onClick={play}
                aria-label={finished ? "Ride again" : playing ? "Pause" : "Play"}
                className={`${round} bg-brand text-white hover:bg-brand-deep`}
              >
                {finished ? <RotateCcw className="size-5" /> : playing ? <Pause className="size-5" /> : <Play className="size-5" />}
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
