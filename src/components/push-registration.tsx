"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, LoaderCircle, X } from "lucide-react";

type PushStatus =
  | "checking"
  | "enabled"
  | "disabled"
  | "denied"
  | "unsupported"
  | "working"
  | "error";

interface PushRegistrationProps {
  userId: string;
}

function decodeVapidKey(value: string): ArrayBuffer {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");

  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "=",
  );

  const raw = window.atob(padded);
  const output = new Uint8Array(raw.length);

  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }

  return output.buffer;
}

async function saveSubscription(
  subscription: PushSubscription,
): Promise<void> {
  const subscriptionData = subscription.toJSON();

  if (
    !subscriptionData.endpoint ||
    !subscriptionData.keys?.p256dh ||
    !subscriptionData.keys?.auth
  ) {
    throw new Error("The browser returned an incomplete push subscription.");
  }

  const response = await fetch("/api/push", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(subscriptionData),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.error ?? "Could not save the browser subscription.",
    );
  }
}

export default function PushRegistration({
  userId,
}: PushRegistrationProps) {
  const [status, setStatus] = useState<PushStatus>("checking");
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const isSupported =
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  const registerServiceWorker = useCallback(async () => {
    const registration = await navigator.serviceWorker.register("/sw.js");

    await navigator.serviceWorker.ready;

    return registration;
  }, []);

  const synchronizeSubscription = useCallback(async () => {
    const registration = await registerServiceWorker();

    const subscription =
      await registration.pushManager.getSubscription();

    if (!subscription) {
      throw new Error("No browser push subscription exists.");
    }

    await saveSubscription(subscription);

    return subscription;
  }, [registerServiceWorker]);

  // ----------------------------------------
  // INITIALIZE PUSH REGISTRATION
  // ----------------------------------------

  useEffect(() => {
    let active = true;

    async function initialize() {
      if (!isSupported) {
        if (active) setStatus("unsupported");
        return;
      }

      if (Notification.permission === "denied") {
        if (active) setStatus("denied");
        return;
      }

      if (Notification.permission !== "granted") {
        if (active) setStatus("disabled");
        return;
      }

      try {
        await synchronizeSubscription();

        if (active) setStatus("enabled");
      } catch (initializationError) {
        console.error(
          "Push notification initialization failed:",
          initializationError,
        );

        if (active) {
          setError(
            initializationError instanceof Error
              ? initializationError.message
              : "Could not initialize notifications.",
          );

          setStatus("error");
        }
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [isSupported, synchronizeSubscription, userId]);

  // ----------------------------------------
  // ENABLE NOTIFICATIONS
  // ----------------------------------------

  async function enableNotifications() {
    if (status === "working") return;

    setStatus("working");
    setError(null);

    try {
      if (!isSupported) {
        throw new Error(
          "Browser push notifications are not supported here.",
        );
      }

      if (Notification.permission === "denied") {
        setStatus("denied");
        return;
      }

      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "disabled");
        return;
      }

      const registration = await registerServiceWorker();

      const keyResponse = await fetch("/api/push", {
        method: "GET",
        cache: "no-store",
      });

      const keyResult = await keyResponse.json();

      if (!keyResponse.ok || !keyResult.success) {
        throw new Error(
          keyResult.error ?? "Could not retrieve the push public key.",
        );
      }

      if (typeof keyResult.publicKey !== "string") {
        throw new Error("The push public key is invalid.");
      }

      let subscription =
        await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(keyResult.publicKey),
        });
      }

      await saveSubscription(subscription);

      setStatus("enabled");
      setDismissed(false);
    } catch (enableError) {
      console.error(
        "Push notification registration failed:",
        enableError,
      );

      setError(
        enableError instanceof Error
          ? enableError.message
          : "Could not enable notifications.",
      );

      setStatus("error");
    }
  }

  // ----------------------------------------
  // DISABLE NOTIFICATIONS
  // ----------------------------------------

  async function disableNotifications() {
    if (status === "working") return;

    setStatus("working");
    setError(null);

    try {
      const registration =
        await navigator.serviceWorker.getRegistration("/");

      const subscription =
        await registration?.pushManager.getSubscription();

      if (!subscription) {
        setStatus("disabled");
        return;
      }

      const response = await fetch("/api/push", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ?? "Could not remove the subscription.",
        );
      }

      await subscription.unsubscribe();

      setStatus("disabled");
      setDismissed(false);
    } catch (disableError) {
      console.error(
        "Push notification removal failed:",
        disableError,
      );

      setError(
        disableError instanceof Error
          ? disableError.message
          : "Could not disable notifications.",
      );

      setStatus("error");
    }
  }

  // ----------------------------------------
  // HIDDEN STATES
  // ----------------------------------------

  if (
    status === "checking" ||
    status === "unsupported" ||
    dismissed
  ) {
    return null;
  }

  const isWorking = status === "working";

  return (
    <div className="fixed bottom-5 right-5 z-[60] w-[calc(100%-2.5rem)] max-w-sm">
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {status === "denied" ? (
              <BellOff size={19} />
            ) : (
              <Bell size={19} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold">
                {status === "denied"
                  ? "Notifications blocked"
                  : status === "error"
                    ? "Notification setup failed"
                    : status === "enabled"
                      ? "Notifications enabled"
                      : "Stay connected"}
              </p>

              <button
                type="button"
                onClick={() => setDismissed(true)}
                aria-label="Dismiss notification prompt"
                className="rounded-lg p-1 text-muted-foreground transition hover:bg-surface-muted hover:text-foreground"
              >
                <X size={16} />
              </button>
            </div>

            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {status === "denied"
                ? "Allow notifications in your browser settings to receive alerts."
                : status === "error"
                  ? error
                  : status === "enabled"
                    ? "Your browser is registered to receive Elora notifications."
                    : "Enable browser notifications to receive alerts when Elora isn't open in your active tab."}
            </p>

            {(status === "disabled" || status === "error") && (
              <button
                type="button"
                onClick={() => void enableNotifications()}
                disabled={isWorking}
                className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:opacity-85 disabled:opacity-50"
              >
                {isWorking ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <Bell size={15} />
                )}

                {isWorking ? "Please wait..." : "Enable notifications"}
              </button>
            )}

            {status === "enabled" && (
              <button
                type="button"
                onClick={() => void disableNotifications()}
                disabled={isWorking}
                className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-input bg-surface-muted text-xs font-semibold transition hover:bg-surface-muted/70 disabled:opacity-50"
              >
                {isWorking ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <BellOff size={15} />
                )}

                {isWorking ? "Please wait..." : "Disable notifications"}
              </button>
            )}

            {status === "denied" && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                You may need to change the notification permission in your
                browser&apos;s site settings.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
