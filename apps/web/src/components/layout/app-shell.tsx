import { useSuspenseQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useCallback, useState } from "react";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Sheet } from "@/components/ui/overlay/sheet";
import { useT } from "@/lib/i18n";
import { readStorage, writeStorage } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { meQuery } from "@/modules/auth/api/session.api";
import { CommandDialog } from "@/modules/search/components/command-dialog";
import { SetupCelebrationDialog } from "@/modules/setup/components/setup-celebration-dialog";
import { IconRail } from "./icon-rail";
import { MobileTopBar } from "./mobile-top-bar";
import { RouteTransition } from "./route-transition";
import { SidePanel } from "./side-panel";

const PANEL_WIDTH = 248;
const COLLAPSED_GAP = 8;
const COLLAPSED_KEY = "runelay-panel-collapsed";

export function AppShell() {
  const t = useT();
  const { data: me } = useSuspenseQuery(meQuery);
  const [collapsed, setCollapsed] = useState(() => readStorage(COLLAPSED_KEY) === "true");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const changeCollapsed = (next: boolean) => {
    setCollapsed(next);
    writeStorage(COLLAPSED_KEY, next ? "true" : null);
  };

  const listenShortcut = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const open = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setSearching(true);
    };
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, []);

  return (
    <div
      ref={listenShortcut}
      className="flex min-h-dvh flex-col bg-panel lg:flex-row mac-window:lg:h-dvh mac-window:lg:overflow-hidden"
    >
      <IconRail
        user={me.user}
        collapsed={collapsed}
        onExpand={() => changeCollapsed(false)}
        onSearch={() => setSearching(true)}
      />

      <m.aside
        initial={false}
        animate={
          collapsed
            ? { width: COLLAPSED_GAP, opacity: 0, transitionEnd: { visibility: "hidden" } }
            : { width: PANEL_WIDTH, opacity: 1, visibility: "visible" }
        }
        transition={UI_SPRING}
        aria-hidden={collapsed || undefined}
        inert={collapsed || undefined}
        className="sticky top-0 hidden h-dvh shrink-0 overflow-hidden lg:block"
      >
        <div style={{ width: PANEL_WIDTH }} className="flex h-full flex-col">
          <div aria-hidden className="hidden h-9 shrink-0 [-webkit-app-region:drag] mac-window:block" />
          <div className="min-h-0 flex-1 mac-window:mb-2 mac-window:overflow-hidden mac-window:rounded-l-xl">
            <SidePanel scope="desktop" onCollapse={() => changeCollapsed(true)} />
          </div>
        </div>
      </m.aside>

      <div
        aria-hidden
        className="fixed inset-x-0 top-0 z-10 hidden h-9 [-webkit-app-region:drag] mac-window:lg:block"
      />

      <MobileTopBar onMenu={() => setDrawerOpen(true)} onSearch={() => setSearching(true)} />

      <main
        className={cn(
          "min-w-0 flex-1 bg-background shadow-sm max-lg:rounded-t-xl lg:my-2 lg:mr-2 lg:rounded-xl mac-window:lg:mt-9 mac-window:lg:overflow-y-auto mac-window:lg:shadow-none",
          !collapsed && "mac-window:lg:rounded-l-none",
        )}
      >
        <RouteTransition />
      </main>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen} title={t("layout.shell.menu")} side="left" hideHeader>
        <SidePanel scope="drawer" onNavigate={() => setDrawerOpen(false)} />
      </Sheet>

      <CommandDialog open={searching} onOpenChange={setSearching} />
      <SetupCelebrationDialog key={me.organization.id} organizationId={me.organization.id} />
    </div>
  );
}
