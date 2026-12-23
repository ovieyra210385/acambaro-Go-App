import {
  getApp,
  getApps,
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { doc, getDocFromServer, getFirestore, type Firestore } from "firebase/firestore";
import firebaseAppletConfig from "../../firebase-applet-config.json";

type AppFirebaseConfig = FirebaseOptions & {
  firestoreDatabaseId?: string;
};

const env = import.meta.env;

const fallbackConfig = firebaseAppletConfig as AppFirebaseConfig;

const firebaseConfig: AppFirebaseConfig = {
  apiKey: env["VITE_FIREBASE_API_KEY"] || fallbackConfig.apiKey,
  authDomain: env["VITE_FIREBASE_AUTH_DOMAIN"] || fallbackConfig.authDomain,
  projectId: env["VITE_FIREBASE_PROJECT_ID"] || fallbackConfig.projectId,
  storageBucket: env["VITE_FIREBASE_STORAGE_BUCKET"] || fallbackConfig.storageBucket,
  messagingSenderId: env["VITE_FIREBASE_MESSAGING_SENDER_ID"] || fallbackConfig.messagingSenderId,
  appId: env["VITE_FIREBASE_APP_ID"] || fallbackConfig.appId,
  ...(env["VITE_FIREBASE_MEASUREMENT_ID"] || fallbackConfig.measurementId
    ? { measurementId: env["VITE_FIREBASE_MEASUREMENT_ID"] || fallbackConfig.measurementId }
    : {}),
  ...(env["VITE_FIREBASE_FIRESTORE_DATABASE_ID"] || fallbackConfig.firestoreDatabaseId
    ? {
        firestoreDatabaseId:
          env["VITE_FIREBASE_FIRESTORE_DATABASE_ID"] || fallbackConfig.firestoreDatabaseId,
      }
    : {}),
};

export const hasFirebaseConfig = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!hasFirebaseConfig) return null;
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  if (typeof window === "undefined") return null;
  if (cachedAuth) return cachedAuth;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function getFirebaseDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const app = getFirebaseApp();
  if (!app) return null;
  const databaseId = firebaseConfig.firestoreDatabaseId;
  cachedDb = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  return cachedDb;
}

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const currentUser = getFirebaseAuth()?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error:", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (typeof window === "undefined" || connectionTested) return;
  connectionTested = true;
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
