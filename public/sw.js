
/* ==========================================
   ELORA — SERVICE WORKER
   File #59
   ========================================== */

"use strict";


// ==========================================
// 1. INSTALL
// ==========================================

self.addEventListener("install", (event) => {
  // Activate the new service worker without waiting
  // for every existing browser tab to close.
  self.skipWaiting();
});


// ==========================================
// 2. ACTIVATE
// ==========================================

self.addEventListener("activate", (event) => {
  event.waitUntil(
    self.clients.claim(),
  );
});


// ==========================================
// 3. SAFE TEXT
// ==========================================

function safeText(
  value,
  fallback,
  maxLength,
) {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalized = value
    .replace(
      /[\u0000-\u001F\u007F]/g,
      "",
    )
    .trim()
    .slice(0, maxLength);

  return normalized || fallback;
}


// ==========================================
// 4. SAFE INTERNAL URL
// ==========================================

function getSafeNotificationUrl(value) {
  const fallback = "/";

  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(value)
  ) {
    return fallback;
  }

  try {
    const url = new URL(
      value,
      self.location.origin,
    );

    if (url.origin !== self.location.origin) {
      return fallback;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}


// ==========================================
// 5. PARSE PUSH PAYLOAD
// ==========================================

async function readPushPayload(event) {
  if (!event.data) {
    return {};
  }

  try {
    return event.data.json();
  } catch {
    try {
      return {
        body: event.data.text(),
      };
    } catch {
      return {};
    }
  }
}


// ==========================================
// 6. PUSH EVENT
// ==========================================

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      const payload = await readPushPayload(event);

      const title = safeText(
        payload.title,
        "Elora",
        120,
      );

      const body = safeText(
        payload.body,
        "You have a new notification.",
        240,
      );

      const tag = safeText(
        payload.tag,
        "elora-notification",
        100,
      );

      const targetUrl = getSafeNotificationUrl(
        payload.href,
      );

      await self.registration.showNotification(
        title,
        {
          body,
          tag,
          renotify: false,
          data: {
            url: targetUrl,
          },
        },
      );
    })(),
  );
});


// ==========================================
// 7. NOTIFICATION CLICK
// ==========================================

self.addEventListener(
  "notificationclick",
  (event) => {
    event.notification.close();

    const targetUrl = getSafeNotificationUrl(
      event.notification.data?.url,
    );

    const absoluteTarget = new URL(
      targetUrl,
      self.location.origin,
    ).href;

    event.waitUntil(
      (async () => {
        const windowClients = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });

        // Prefer reusing an existing Elora window.
        for (const client of windowClients) {
          if (
            new URL(client.url).origin ===
            self.location.origin
          ) {
            if ("navigate" in client) {
              await client.navigate(absoluteTarget);
            }

            await client.focus();
            return;
          }
        }

        // Open Elora if no existing window is available.
        if (self.clients.openWindow) {
          await self.clients.openWindow(
            absoluteTarget,
          );
        }
      })(),
    );
  },
);


// ==========================================
// 8. NOTIFICATION CLOSE
// ==========================================

self.addEventListener(
  "notificationclose",
  () => {
    // Reserved for future notification analytics.
  },
);
