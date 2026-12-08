import { initializeApp, getApps } from "firebase/app";
import { deleteToken, getMessaging, getToken, isSupported, onMessage, type MessagePayload } from "firebase/messaging";
import { supabase } from "@/integrations/supabase/client";

const appId = import.meta.env.VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID as string | undefined;
const vapidKey = import.meta.env.VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY as string | undefined;
const firebaseConfig = {
  apiKey: (import.meta.env.VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY as string | undefined) ?? "",
  projectId: (import.meta.env.VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID as string | undefined) ?? "",
  appId: appId ?? "",
  messagingSenderId: appId?.split(":")[1] ?? "",
};

export type PushResult =
  | { status: "registered"; token: string }
  | { status: "not-configured" | "unsupported" | "open-in-new-tab" | "denied" | "ios-install" };

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}
function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

/** Call from a click handler (or silently when permission is already granted). */
export async function enablePush(): Promise<PushResult> {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !appId || !vapidKey || !firebaseConfig.messagingSenderId) {
    return { status: "not-configured" };
  }
  if (window.top !== window.self) return { status: "open-in-new-tab" };
  if (isIos() && !isStandalone()) return { status: "ios-install" };
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !(await isSupported())) {
    return { status: "unsupported" };
  }
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return { status: "denied" };
  const query = new URLSearchParams(firebaseConfig).toString();
  const serviceWorkerRegistration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${query}`, {
    scope: "/firebase-cloud-messaging-push-scope",
  });
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration });
  return token ? { status: "registered", token } : { status: "denied" };
}

export async function disablePush(userId: string): Promise<void> {
  if (localStorage.getItem(`push-active:${userId}`) !== "yes") return;
  if (!(await isSupported())) return;
  const registration = await navigator.serviceWorker.getRegistration("/firebase-cloud-messaging-push-scope");
  if (!registration || !vapidKey) return;
  const messaging = getMessaging(getApps()[0] ?? initializeApp(firebaseConfig));
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration });
  const { error } = await supabase.from("push_tokens").delete().eq("token", token).eq("user_id", userId);
  if (error) throw new Error("Could not remove device");
  await deleteToken(messaging);
  localStorage.removeItem(`push-active:${userId}`);
}

export async function listenToForegroundPush(handler: (payload: MessagePayload) => void) {
  if (!(await isSupported()) || !firebaseConfig.apiKey || !appId) return () => {};
  return onMessage(getMessaging(getApps()[0] ?? initializeApp(firebaseConfig)), handler);
}
