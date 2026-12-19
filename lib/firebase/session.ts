import type { NextFunction, Request, Response } from 'express';
import { verifyFirebaseIdToken } from './admin';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  name: string;
  picture: string;
}

export interface AuthenticatedRequest extends Request {
  firebaseUser?: VerifiedFirebaseUser;
}

export async function requireFirebaseSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing Firebase ID token.' });
    return;
  }

  try {
    const decoded = await verifyFirebaseIdToken(token);
    req.firebaseUser = {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      name: typeof decoded.name === 'string' ? decoded.name : 'PlayKit Developer',
      picture: typeof decoded.picture === 'string' ? decoded.picture : '',
    };
    next();
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    res.status(401).json({ error: 'Invalid or expired Google session. Please sign in again.' });
  }
}
