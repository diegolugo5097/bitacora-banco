import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';

/** Una sola app de Firebase para todos los repositorios. */
export function getDb(options: FirebaseOptions): Firestore {
  return getFirestore(getApps().length ? getApp() : initializeApp(options));
}
