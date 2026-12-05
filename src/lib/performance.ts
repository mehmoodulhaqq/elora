
/* ==========================================
   ELORA — PERFORMANCE UTILITIES
   File #64
   ========================================== */

export type PerformanceMetricName =
  | "LCP"
  | "CLS"
  | "INP";

export interface PerformanceMetric {
  name: PerformanceMetricName;
  value: number;
  rating: "good" | "needs-improvement" | "poor";
  timestamp: number;
}

export interface NavigationMetrics {
  dnsLookup: number;
  connection: number;
  request: number;
  response: number;
  domProcessing: number;
  domContentLoaded: number;
  loadComplete: number;
}

export type PerformanceMetricCallback = (
  metric: PerformanceMetric,
) => void;

type LayoutShiftEntry = PerformanceEntry & {
  value: number;
  hadRecentInput: boolean;
};

type EventTimingEntry = PerformanceEntry & {
  duration: number;
  interactionId?: number;
};


// ==========================================
// 1. PERFORMANCE THRESHOLDS
// ==========================================

const PERFORMANCE_THRESHOLDS = {
  LCP: {
    good: 2500,
    poor: 4000,
  },
  CLS: {
    good: 0.1,
    poor: 0.25,
  },
  INP: {
    good: 200,
    poor: 500,
  },
} as const;


// ==========================================
// 2. METRIC RATING
// ==========================================

export function getMetricRating(
  name: PerformanceMetricName,
  value: number,
): PerformanceMetric["rating"] {
  const thresholds = PERFORMANCE_THRESHOLDS[name];

  if (!Number.isFinite(value) || value < 0) {
    return "poor";
  }

  if (value <= thresholds.good) {
    return "good";
  }

  if (value <= thresholds.poor) {
    return "needs-improvement";
  }

  return "poor";
}


// ==========================================
// 3. CREATE METRIC
// ==========================================

function createMetric(
  name: PerformanceMetricName,
  value: number,
): PerformanceMetric {
  return {
    name,
    value,
    rating: getMetricRating(name, value),
    timestamp: Date.now(),
  };
}


// ==========================================
// 4. OBSERVE WEB VITALS
// ==========================================

export function observeWebVitals(
  callback: PerformanceMetricCallback,
): () => void {
  if (
    typeof window === "undefined" ||
    typeof PerformanceObserver === "undefined"
  ) {
    return () => undefined;
  }

  const observers: PerformanceObserver[] = [];

  let stopped = false;
  let cumulativeLayoutShift = 0;
  let largestInteraction = 0;

  const interactionDurations = new Map<
    number,
    number
  >();

  const observe = (
    type: string,
    handler: (entries: PerformanceEntryList) => void,
    options?: PerformanceObserverInit,
  ) => {
    try {
      if (
        !PerformanceObserver.supportedEntryTypes.includes(
          type,
        )
      ) {
        return;
      }

      const observer = new PerformanceObserver(
        (list) => {
          if (!stopped) {
            handler(list.getEntries());
          }
        },
      );

      observer.observe({
        type,
        buffered: true,
        ...options,
      });

      observers.push(observer);
    } catch {
      // Unsupported entry types are safely ignored.
    }
  };


  // Largest Contentful Paint

  observe("largest-contentful-paint", (entries) => {
    const latestEntry = entries.at(-1);

    if (latestEntry) {
      callback(
        createMetric("LCP", latestEntry.startTime),
      );
    }
  });


  // Cumulative Layout Shift

  observe("layout-shift", (entries) => {
    for (const entry of entries) {
      const shift = entry as LayoutShiftEntry;

      if (!shift.hadRecentInput) {
        cumulativeLayoutShift += shift.value;
      }
    }

    callback(
      createMetric("CLS", cumulativeLayoutShift),
    );
  });


  // Interaction to Next Paint

  observe(
    "event",
    (entries) => {
      for (const entry of entries) {
        const event = entry as EventTimingEntry;

        if (
          typeof event.interactionId !== "number" ||
          event.interactionId === 0
        ) {
          continue;
        }

        const currentDuration =
          interactionDurations.get(
            event.interactionId,
          ) ?? 0;

        interactionDurations.set(
          event.interactionId,
          Math.max(currentDuration, event.duration),
        );
      }

      for (const duration of interactionDurations.values()) {
        largestInteraction = Math.max(
          largestInteraction,
          duration,
        );
      }

      if (largestInteraction > 0) {
        callback(
          createMetric("INP", largestInteraction),
        );
      }
    },
    {
      durationThreshold: 40,
    } as PerformanceObserverInit,
  );


  // Cleanup

  return () => {
    stopped = true;

    for (const observer of observers) {
      observer.disconnect();
    }

    interactionDurations.clear();
  };
}


// ==========================================
// 5. NAVIGATION TIMING
// ==========================================

export function getNavigationMetrics():
  NavigationMetrics | null {
  if (typeof performance === "undefined") {
    return null;
  }

  const navigation = performance
    .getEntriesByType("navigation")
    .at(0) as PerformanceNavigationTiming | undefined;

  if (!navigation) {
    return null;
  }

  return {
    dnsLookup: Math.max(
      0,
      navigation.domainLookupEnd -
        navigation.domainLookupStart,
    ),

    connection: Math.max(
      0,
      navigation.connectEnd -
        navigation.connectStart,
    ),

    request: Math.max(
      0,
      navigation.responseStart -
        navigation.requestStart,
    ),

    response: Math.max(
      0,
      navigation.responseEnd -
        navigation.responseStart,
    ),

    domProcessing: Math.max(
      0,
      navigation.domComplete -
        navigation.responseEnd,
    ),

    domContentLoaded: Math.max(
      0,
      navigation.domContentLoadedEventEnd -
        navigation.startTime,
    ),

    loadComplete: Math.max(
      0,
      navigation.loadEventEnd -
        navigation.startTime,
    ),
  };
}


// ==========================================
// 6. FORMAT PERFORMANCE VALUE
// ==========================================

export function formatPerformanceValue(
  value: number,
  unit = "ms",
): string {
  if (!Number.isFinite(value) || value < 0) {
    return "Unavailable";
  }

  if (unit === "score") {
    return value.toFixed(3);
  }

  return `${Math.round(value)} ${unit}`;
}


// ==========================================
// 7. DEBOUNCE
// ==========================================

export function debounce<T extends (...args: never[]) => void>(
  callback: T,
  delay = 250,
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  return (...args: Parameters<T>) => {
    if (timeout) {
      clearTimeout(timeout);
    }

    timeout = setTimeout(() => {
      callback(...args);
    }, Math.max(0, delay));
  };
}


// ==========================================
// 8. THROTTLE
// ==========================================

export function throttle<T extends (...args: never[]) => void>(
  callback: T,
  delay = 250,
): (...args: Parameters<T>) => void {
  let lastExecution = Number.NEGATIVE_INFINITY;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  return (...args: Parameters<T>) => {
    const now = Date.now();

    const remaining = Math.max(
      0,
      delay - (now - lastExecution),
    );

    if (remaining === 0) {
      if (timeout) {
        clearTimeout(timeout);
        timeout = undefined;
      }

      lastExecution = now;
      callback(...args);
      return;
    }

    if (!timeout) {
      timeout = setTimeout(() => {
        lastExecution = Date.now();
        timeout = undefined;
        callback(...args);
      }, remaining);
    }
  };
}
