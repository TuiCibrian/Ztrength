jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
jest.mock('@/utils/personalPhotoFiles', () => {
  const files = new Map<string, string>();
  let count = 0;

  return {
    files,
    personalPhotoUri: (_kind: string, stored: string) => (stored ? `file:///${stored}` : null),
    deletePersonalPhoto: jest.fn(async (_kind: string, stored: string) => {
      files.delete(stored);
    }),
    readPersonalPhotoBase64: jest.fn(async (_kind: string, stored: string) => {
      return files.get(stored) ?? null;
    }),
    writePersonalPhotoBase64: jest.fn(async (kind: string, base64: string) => {
      count += 1;
      const name = `${kind}-restored-${count}.jpg`;
      files.set(name, base64);

      return name;
    }),
  };
});
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import type ProgressPhoto from '@/database/models/ProgressPhoto';
import type User from '@/database/models/User';
import { createPreRestoreBackup } from '@/database/preMigrationBackup';
import { ProgressPhotoService } from '@/database/services/ProgressPhotoService';
import { localDayStartMs } from '@/utils/calendarDate';
import * as photoFiles from '@/utils/personalPhotoFiles';

const { UserService } = jest.requireActual<typeof import('@/database/services/UserService')>(
  '@/database/services/UserService'
);
const files = (photoFiles as unknown as { files: Map<string, string> }).files;
const FACE = '/9j/face';
const BODY = '/9j/body';
const DAY = new Date(2026, 4, 3, 18, 30);

const users = () => database.get<User>('users').query().fetch();
const photos = () => database.get<ProgressPhoto>('progress_photos').query().fetch();
const wipe = () => database.write(() => database.unsafeResetDatabase());

async function seed() {
  await UserService.initializeUser({
    fullName: 'Ana',
    gender: 'female',
    fitnessGoal: 'general',
    activityLevel: 3,
    liftingExperience: 'beginner',
  });
  files.set('face.jpg', FACE);
  files.set('body.jpg', BODY);
  await UserService.setAvatarPhoto('face.jpg');

  return ProgressPhotoService.add({ date: DAY, photo: 'body.jpg' });
}

async function exported(embedPhotos = true) {
  return JSON.parse(await dumpDatabase(undefined, { embedPhotos }));
}

beforeEach(async () => {
  await wipe();
  files.clear();
  jest.clearAllMocks();
});

describe('personal photos', () => {
  it('stores a progress photo on its local day and leaves nothing behind when removed', async () => {
    const photo = await seed();
    expect(photo.date).toBe(localDayStartMs(DAY));

    await ProgressPhotoService.remove(photo.id);

    expect(await ProgressPhotoService.photosQuery().fetchCount()).toBe(0);
    expect(files.has('body.jpg')).toBe(false);
    const dump = await exported(false);
    expect(dump.progress_photos.every((row: { photo: string }) => row.photo === '')).toBe(true);
  });

  it('deletes the previous avatar file when the avatar changes or is cleared', async () => {
    await seed();
    files.set('next.jpg', FACE);

    await UserService.setAvatarPhoto('next.jpg');
    expect(files.has('face.jpg')).toBe(false);

    await UserService.setAvatarPhoto(null);
    expect(files.has('next.jpg')).toBe(false);
    expect((await users())[0].avatarPhoto).toBeFalsy();
  });
});

describe('personal photos in the backup', () => {
  it('keeps only the stored names unless photos are asked for', async () => {
    await seed();

    const dump = await exported(false);

    expect(dump.users[0].avatar_photo).toBe('face.jpg');
    expect(dump.users[0]._photo_base64).toBeUndefined();
    expect(dump.progress_photos[0].photo).toBe('body.jpg');
    expect(dump.progress_photos[0]._photo_base64).toBeUndefined();
  });

  it('embeds the photos in place of the names and restores them as new files', async () => {
    await seed();
    const dump = await exported();
    expect(dump.users[0]).toMatchObject({ avatar_photo: null, _photo_base64: FACE });
    expect(dump.progress_photos[0]).toMatchObject({ photo: '', _photo_base64: BODY });

    await wipe();
    files.clear();
    await restoreDatabase(JSON.stringify(dump));

    const [user] = await users();
    const [photo] = await photos();
    expect(files.get(user.avatarPhoto!)).toBe(FACE);
    expect(files.get(photo.photo)).toBe(BODY);
  });

  it('exports and restores when a file is missing', async () => {
    await seed();
    files.clear();
    const dump = await exported();
    expect(dump.users[0]._photo_base64).toBeUndefined();

    await restoreDatabase(JSON.stringify(dump));

    expect((await users())[0].avatarPhoto).toBeFalsy();
    expect(await photos()).toHaveLength(0);
  });

  it('keeps a name whose file is here and converts a data URI from the web', async () => {
    await seed();
    const dump = await exported(false);
    dump.progress_photos[0].photo = `data:image/jpeg;base64,${BODY}`;

    await restoreDatabase(JSON.stringify(dump));

    expect((await users())[0].avatarPhoto).toBe('face.jpg');
    expect(files.get((await photos())[0].photo)).toBe(BODY);
  });

  it('drops content that is not a picture without failing the restore', async () => {
    await seed();
    const dump = await exported();
    dump.users[0]._photo_base64 = 'PHNjcmlwdD4=';
    dump.progress_photos[0]._photo_base64 = 'not base64 !';

    await restoreDatabase(JSON.stringify(dump));

    expect((await users())[0].avatarPhoto).toBeFalsy();
    expect(await photos()).toHaveLength(0);
    expect(photoFiles.writePersonalPhotoBase64).not.toHaveBeenCalled();
  });

  it('restores when a photo cannot be written', async () => {
    await seed();
    const dump = await exported();
    jest.mocked(photoFiles.writePersonalPhotoBase64).mockRejectedValue(new Error('disk full'));

    await restoreDatabase(JSON.stringify(dump));

    expect(await users()).toHaveLength(1);
    expect((await users())[0].avatarPhoto).toBeFalsy();
    expect(await photos()).toHaveLength(0);
  });

  it('removes the files it wrote when the restore fails before the wipe', async () => {
    await seed();
    const dump = await exported();
    files.clear();
    jest.mocked(createPreRestoreBackup).mockRejectedValueOnce(new Error('no safety copy'));

    await expect(restoreDatabase(JSON.stringify(dump))).rejects.toThrow('no safety copy');

    expect(files.size).toBe(0);
    expect((await users())[0].avatarPhoto).toBe('face.jpg');
  });

  it('restores a backup made before photos existed', async () => {
    await seed();
    const dump = await exported(false);
    delete dump.progress_photos;
    delete dump.users[0].avatar_photo;
    dump._exportVersion = 50;

    await restoreDatabase(JSON.stringify(dump));

    expect(await users()).toHaveLength(1);
    expect(await photos()).toHaveLength(0);
  });
});
