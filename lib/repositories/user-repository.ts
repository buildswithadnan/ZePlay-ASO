import { getPlayKitDB } from '@/lib/storage/indexeddb';
import type { UserProfile } from '@/lib/types/playkit';

export class UserRepository {
  async upsert(profile: UserProfile): Promise<UserProfile> {
    const db = await getPlayKitDB();
    await db.put('users', profile);
    return profile;
  }

  async getByUid(uid: string): Promise<UserProfile | undefined> {
    const db = await getPlayKitDB();
    return db.get('users', uid);
  }
}

export const userRepository = new UserRepository();
