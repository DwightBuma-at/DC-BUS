import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

interface PanelHeaderProps {
  backLabel: string;
  onBack: () => void;
  title: ReactNode;
  children?: ReactNode;
}

export function PanelHeader({ backLabel, onBack, title, children }: PanelHeaderProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The row that was clicked is gone, so hand keyboard and screen-reader users the new panel.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="shrink-0 px-4 pb-4 lg:pt-4 compact:pt-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          title={backLabel}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sky text-brand transition-colors hover:bg-rule"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </button>
        <h1 ref={headingRef} tabIndex={-1} className="min-w-0 flex-1 outline-none">
          {title}
        </h1>
      </div>
      {children}
    </div>
  );
}
