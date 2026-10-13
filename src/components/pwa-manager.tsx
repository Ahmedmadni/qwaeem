import { Download, RefreshCw, Share2, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function standaloneMode() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function PwaManager() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [online, setOnline] = useState(true);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    setInstalled(standaloneMode());
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setInstalled(true);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);

    let cancelled = false;
    let updateTimer: ReturnType<typeof setInterval> | undefined;
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((current) => {
          if (cancelled) return;
          setRegistration(current);
          setUpdateAvailable(Boolean(current.waiting));
          current.addEventListener("updatefound", () => {
            const worker = current.installing;
            worker?.addEventListener("statechange", () => {
              if (worker.state === "installed" && navigator.serviceWorker.controller)
                setUpdateAvailable(true);
            });
          });
          updateTimer = setInterval(() => void current.update(), 60 * 60 * 1000);
        })
        .catch(() => {
          // لا نعطل مساحة العمل إذا منع المتصفح تسجيل عامل الخدمة.
        });
    }

    const hadController = Boolean(navigator.serviceWorker?.controller);
    let refreshing = false;
    const handleControllerChange = () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker?.addEventListener("controllerchange", handleControllerChange);

    return () => {
      cancelled = true;
      if (updateTimer) clearInterval(updateTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      navigator.serviceWorker?.removeEventListener("controllerchange", handleControllerChange);
    };
  }, []);

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome !== "dismissed") setInstallPrompt(null);
  };

  const update = () => registration?.waiting?.postMessage({ type: "SKIP_WAITING" });
  const showIosHint = ios && !installed && !installPrompt;
  if (online && installed && !updateAvailable) return null;
  if (online && !installPrompt && !updateAvailable && !showIosHint) return null;

  return (
    <aside
      data-testid="pwa-status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[80] flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-2 rounded-2xl border border-white/80 bg-white/95 p-2.5 text-xs font-semibold text-slate-700 shadow-2xl shadow-slate-900/15 backdrop-blur-xl"
    >
      {!online && (
        <span className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
          <WifiOff className="size-4" aria-hidden />
          وضع دون اتصال — النسخة المحفوظة متاحة
        </span>
      )}
      {installPrompt && (
        <button
          type="button"
          data-testid="install-pwa"
          onClick={() => void install()}
          className="flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 font-bold text-white hover:bg-blue-800"
        >
          <Download className="size-4" aria-hidden />
          تثبيت تطبيق قوائم
        </button>
      )}
      {showIosHint && (
        <span className="flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-blue-900">
          <Share2 className="size-4" aria-hidden />
          للتثبيت: مشاركة ثم «إضافة إلى الشاشة الرئيسية»
        </span>
      )}
      {updateAvailable && (
        <button
          type="button"
          data-testid="update-pwa"
          onClick={update}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 font-bold text-white hover:bg-emerald-800"
        >
          <RefreshCw className="size-4" aria-hidden />
          تحديث التطبيق
        </button>
      )}
    </aside>
  );
}
