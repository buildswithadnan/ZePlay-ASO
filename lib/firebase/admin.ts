import fs from 'fs';
import path from 'path';
import { getApp, getApps, initializeApp, cert, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

interface AppletConfigFile {
  projectId?: string;
}

function loadProjectId(): string {
  if (process.env.FIREBASE_ADMIN_PROJECT_ID) {
    return process.env.FIREBASE_ADMIN_PROJECT_ID;
  }
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as AppletConfigFile;
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      return parsed.projectId;
    }
  }
  throw new Error('Firebase projectId is not configured for Firebase Admin token verification.');
}

let cachedAdminApp: App | null = null;

export function getFirebaseAdminApp(): App {
  if (cachedAdminApp) return cachedAdminApp;
  if (getApps().length > 0) {
    cachedAdminApp = getApp();
    return cachedAdminApp;
  }

  const projectId = loadProjectId();
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (clientEmail && privateKey) {
    cachedAdminApp = initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    });
  } else {
    // Verifying ID tokens with verifyIdToken(token) needs only projectId (no IAM required).
    cachedAdminApp = initializeApp({ projectId });
  }
  return cachedAdminApp;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  const app = getFirebaseAdminApp();
  const auth = getAuth(app);
  return auth.verifyIdToken(idToken);
}
