import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import type { Classroom, EduDatabaseState, StreamTrack, Subject, UserRole } from '../types/edu';
import { createInitialSeedData } from '../data/seedData';
import {
  db,
  handleFirestoreError,
  OperationType,
  requireAuthenticatedCloudUser,
  withAuthenticatedCloudRetry,
} from './firebase';

const LOCAL_STORAGE_KEY = 'edu_organize_state_v1';
const STREAM_MARKER_ROOM = '__STREAM__';
const SUBJECT_MARKER_ROOM = '__SUBJECT__';

export function loadLocalState(): EduDatabaseState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createInitialSeedData();
    const parsed = JSON.parse(raw) as Partial<EduDatabaseState>;
    const seed = createInitialSeedData();
    const streams = Array.isArray(parsed.streams) && parsed.streams.length > 0 ? parsed.streams : seed.streams;
    const seedClassroomMap = new Map(seed.classrooms.map((c) => [c.id, c]));
    const classrooms = Array.isArray(parsed.classrooms)
      ? parsed.classrooms.map((c) => {
          const fallback = seedClassroomMap.get(c.id);
          return {
            ...c,
            streamId: c.streamId ?? fallback?.streamId,
            streamName: c.streamName ?? fallback?.streamName,
          };
        })
      : seed.classrooms;

    return {
      ...seed,
      ...parsed,
      streams,
      classrooms,
      institution: parsed.institution ?? seed.institution,
    };
  } catch {
    return createInitialSeedData();
  }
}

export function saveLocalState(state: EduDatabaseState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function resetLocalState(): EduDatabaseState {
  const seed = createInitialSeedData();
  saveLocalState(seed);
  return seed;
}

function safeId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-');
  return cleaned.slice(0, 128) || `item-${Date.now()}`;
}

function clampString(value: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  const base = trimmed.length >= minLen ? trimmed : fallback;
  return base.slice(0, maxLen);
}

/**
 * Syncs a user's workspace snapshot document with Firestore when authenticated via Firebase.
 * Strict size guard ensures compliance with Firestore blueprint constraints.
 */
export async function loadCloudWorkspace(uid: string): Promise<Partial<EduDatabaseState> | null> {
  const authed = await requireAuthenticatedCloudUser(uid);
  if (!db || !authed) return null;
  const path = `workspaces/${uid}`;
  try {
    return await withAuthenticatedCloudRetry(async () => {
      const ref = doc(db!, 'workspaces', uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const data = snap.data() as DocumentData;
      return {
        institution: data.institution,
      };
    }, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudInstitution(
  uid: string,
  institution: EduDatabaseState['institution']
): Promise<void> {
  const authed = await requireAuthenticatedCloudUser(uid);
  if (!db || !authed) return;
  const path = `workspaces/${uid}`;
  try {
    await withAuthenticatedCloudRetry(async () => {
      const ref = doc(db!, 'workspaces', uid);
      await setDoc(
        ref,
        {
          ownerId: safeId(uid),
          institutionName: clampString(institution.name, 2, 120, 'مؤسسة تعليمية'),
          academicYear: clampString(institution.academicYear, 4, 32, '2026 / 2027'),
          city: clampString(institution.city, 2, 80, 'الجزائر'),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function ensureCloudWorkspaceExists(
  uid: string,
  institution: EduDatabaseState['institution']
): Promise<void> {
  const authed = await requireAuthenticatedCloudUser(uid);
  if (!db || !authed) return;
  await withAuthenticatedCloudRetry(async () => {
    const ref = doc(db!, 'workspaces', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await saveCloudInstitution(uid, institution);
    }
  }, uid);
}

async function upsertClassroomDoc(
  uid: string,
  docId: string,
  payload: { name: string; level: string; room: string; capacity: number },
  institution: EduDatabaseState['institution']
): Promise<void> {
  const authed = await requireAuthenticatedCloudUser(uid);
  if (!db || !authed) return;
  const safeDocId = safeId(docId);
  const path = `workspaces/${uid}/classrooms/${safeDocId}`;
  await ensureCloudWorkspaceExists(uid, institution);
  const ref = doc(db, 'workspaces', uid, 'classrooms', safeDocId);
  try {
    await withAuthenticatedCloudRetry(async () => {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          name: payload.name,
          level: payload.level,
          room: payload.room,
          capacity: payload.capacity,
        });
      } else {
        await setDoc(ref, {
          ownerId: safeId(uid),
          name: payload.name,
          level: payload.level,
          room: payload.room,
          capacity: payload.capacity,
          createdAt: serverTimestamp(),
        });
      }
    }, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function deleteClassroomDoc(uid: string, docId: string): Promise<void> {
  const authed = await requireAuthenticatedCloudUser(uid);
  if (!db || !authed) return;
  const safeDocId = safeId(docId);
  const path = `workspaces/${uid}/classrooms/${safeDocId}`;
  try {
    await withAuthenticatedCloudRetry(
      () => deleteDoc(doc(db!, 'workspaces', uid, 'classrooms', safeDocId)),
      uid
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudClassroom(
  uid: string,
  classroom: Classroom,
  institution: EduDatabaseState['institution']
): Promise<void> {
  const levelStr = classroom.streamName
    ? `${classroom.level}::${classroom.streamName}`
    : classroom.level;
  await upsertClassroomDoc(
    uid,
    classroom.id,
    {
      name: clampString(classroom.name, 2, 80, 'قسم جديد'),
      level: clampString(levelStr, 2, 60, '3AS'),
      room: clampString(classroom.room, 1, 40, 'قاعة 101'),
      capacity: Math.max(1, Math.min(200, Math.round(Number(classroom.capacity) || 30))),
    },
    institution
  );
}

export async function removeCloudClassroom(uid: string, classroomId: string): Promise<void> {
  await deleteClassroomDoc(uid, classroomId);
}

export async function saveCloudStream(
  uid: string,
  stream: StreamTrack,
  institution: EduDatabaseState['institution']
): Promise<void> {
  const codeAndFr = `${stream.code || 'STR'}::${stream.nameFr || stream.name}`;
  await upsertClassroomDoc(
    uid,
    stream.id,
    {
      name: clampString(stream.name, 2, 80, 'شعبة جديدة'),
      level: clampString(codeAndFr, 2, 60, 'STR::Filière'),
      room: STREAM_MARKER_ROOM,
      capacity: 1,
    },
    institution
  );
}

export async function removeCloudStream(uid: string, streamId: string): Promise<void> {
  await deleteClassroomDoc(uid, streamId);
}

export async function saveCloudSubject(
  uid: string,
  subject: Subject,
  institution: EduDatabaseState['institution']
): Promise<void> {
  const codeAndFr = `${subject.code || 'SUB'}::${subject.nameFr || subject.name}`;
  await upsertClassroomDoc(
    uid,
    subject.id,
    {
      name: clampString(subject.name, 2, 80, 'مادة جديدة'),
      level: clampString(codeAndFr, 2, 60, 'SUB::Matière'),
      room: SUBJECT_MARKER_ROOM,
      capacity: Math.max(1, Math.min(200, Math.round(Number(subject.coefficient) || 1))),
    },
    institution
  );
}

export async function removeCloudSubject(uid: string, subjectId: string): Promise<void> {
  await deleteClassroomDoc(uid, subjectId);
}

export async function loadCloudAcademicCatalog(uid: string): Promise<{
  classrooms: Classroom[];
  streams: StreamTrack[];
  subjects: Subject[];
} | null> {
  const authed = await requireAuthenticatedCloudUser(uid);
  if (!db || !authed) return null;
  const workspaceId = safeId(uid);
  const path = `workspaces/${workspaceId}/classrooms`;
  try {
    const snap = await withAuthenticatedCloudRetry(() => {
      const q = query(
        collection(db!, 'workspaces', workspaceId, 'classrooms'),
        where('ownerId', '==', workspaceId),
        limit(100)
      );
      return getDocs(q);
    }, uid);
    if (snap.empty) return null;

    const classrooms: Classroom[] = [];
    const streams: StreamTrack[] = [];
    const subjects: Subject[] = [];

    snap.forEach((docSnap) => {
      const data = docSnap.data() as DocumentData;
      const id = docSnap.id;
      const room = String(data.room ?? '');
      const levelRaw = String(data.level ?? '');
      const name = String(data.name ?? '');
      const capacity = Number(data.capacity ?? 30);

      if (room === STREAM_MARKER_ROOM) {
        const [code = 'STR', nameFr = name] = levelRaw.split('::');
        streams.push({
          id,
          name,
          nameFr: nameFr || name,
          code: code || 'STR',
        });
      } else if (room === SUBJECT_MARKER_ROOM) {
        const [code = 'SUB', nameFr = name] = levelRaw.split('::');
        subjects.push({
          id,
          name,
          nameFr: nameFr || name,
          code: code || 'SUB',
          coefficient: Math.max(1, capacity || 1),
          color: 'blue',
        });
      } else {
        const [level = levelRaw, streamName] = levelRaw.split('::');
        classrooms.push({
          id,
          name,
          level: level || levelRaw,
          streamName: streamName || undefined,
          room: room || 'قاعة 101',
          capacity: capacity || 30,
          homeroomTeacherId: 'user-teacher-1',
        });
      }
    });

    return { classrooms, streams, subjects };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Saves the verified email status and user profile metadata into Firestore once verified.
 * Respects existing firestore.rules schemas under /users/{uid}/private/profile and /users/{uid}.
 */
export async function saveCloudUserVerificationStatus(params: {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  emailVerified: boolean;
}): Promise<UserRole> {
  const safeEmail = clampString(params.email, 3, 160, 'user@edu.local');
  const isBootstrapAdmin = safeEmail.toLowerCase() === 'mnthyalhly9@gmail.com';
  const requestedPublicRole: UserRole =
    params.role === 'teacher' || params.role === 'admin' || params.role === 'parent'
      ? params.role
      : 'parent';
  const defaultRole: UserRole = isBootstrapAdmin ? 'director' : requestedPublicRole;

  const authed = await requireAuthenticatedCloudUser(params.uid);
  if (!db || !authed) return defaultRole;
  const userId = safeId(params.uid);
  const privatePath = `users/${userId}/private/profile`;
  const privateRef = doc(db, 'users', userId, 'private', 'profile');
  const verificationFlag = params.emailVerified ? 'emailVerified:true' : 'emailVerified:false';

  try {
    await withAuthenticatedCloudRetry(async () => {
      const privSnap = await getDoc(privateRef);
      if (privSnap.exists()) {
        await updateDoc(privateRef, {
          email: safeEmail,
          phone: verificationFlag,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(privateRef, {
          uid: userId,
          email: safeEmail,
          phone: verificationFlag,
          updatedAt: serverTimestamp(),
        });
      }
    }, params.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  const publicPath = `users/${userId}`;
  const publicRef = doc(db, 'users', userId);
  const safeDisplayName = clampString(params.displayName, 2, 100, 'مستخدم المؤسسة');
  const normalizeRole = (raw: unknown): UserRole =>
    raw === 'director' || raw === 'teacher' || raw === 'admin' || raw === 'parent'
      ? raw
      : defaultRole;

  try {
    return await withAuthenticatedCloudRetry(async () => {
      const pubSnap = await getDoc(publicRef);
      if (pubSnap.exists()) {
        const existingData = pubSnap.data() as DocumentData;
        const storedRole = normalizeRole(existingData.role);
        await updateDoc(publicRef, {
          displayName: safeDisplayName,
        });
        return isBootstrapAdmin ? 'director' : storedRole;
      }
      await setDoc(publicRef, {
        uid: userId,
        displayName: safeDisplayName,
        role: defaultRole,
        createdAt: serverTimestamp(),
      });
      return defaultRole;
    }, params.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }
}
