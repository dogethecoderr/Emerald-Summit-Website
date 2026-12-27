import { describe, test, expect, beforeEach, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';

// The auth trigger owns account creation and role eligibility. This fake only
// permits the website to read/update its own shared mobile profile.
const { db, backend, photos } = vi.hoisted(() => {
  const db = {
    profiles: [] as Record<string, any>[],
    tables: [] as string[],
    updates: [] as Record<string, any>[],
    reads: 0,
    session: null as null | { user: { id: string } },
    forcedRole: null as string | null,
    readError: false,
    readFailures: 0,
    updateError: false,
  };
  const clone = (value: Record<string, any>) => JSON.parse(JSON.stringify(value));
  const from = (table: string) => {
    db.tables.push(table);
    let payload: Record<string, any> | null = null;
    const filters: [string, unknown][] = [];
    const run = async () => {
      if (table !== 'profiles') throw new Error(`Unexpected table: ${table}`);
      const row = db.profiles.find((p) => filters.every(([key, value]) => p[key] === value));
      if (payload) {
        db.updates.push(clone(payload));
        if (!row || db.updateError) return { data: null, error: { code: '42501', message: 'Update refused' } };
        Object.assign(row, payload);
        if (payload.role && db.forcedRole) row.role = db.forcedRole;
        return { data: clone(row), error: null };
      }
      db.reads++;
      if (db.readFailures > 0) { db.readFailures--; return { data: null, error: { message: 'JWT issued at future' } }; }
      return db.readError ? { data: null, error: { message: 'Read failed' } } : { data: row ? clone(row) : null, error: null };
    };
    const builder: any = {
      select: () => builder,
      update: (input: Record<string, any>) => { payload = input; return builder; },
      insert: () => { throw new Error('The client must never insert an account'); },
      upsert: () => { throw new Error('The client must never upsert an account'); },
      eq: (key: string, value: unknown) => { filters.push([key, value]); return builder; },
      single: run,
      maybeSingle: run,
      then: (resolve: any, reject: any) => run().then(resolve, reject),
    };
    return builder;
  };
  const photos = {
    list: vi.fn(async (_folder: string) => ({ data: [{ name: '1.jpg' }, { name: '2.jpg' }] })),
    remove: vi.fn(async (_paths: string[]) => ({ data: [], error: null })),
  };
  const backend = {
    from,
    rpc: vi.fn(async (_name?: string): Promise<{ data: unknown; error: null | { code: string } }> => ({ data: [], error: null })),
    storage: { from: vi.fn((_bucket: string) => photos) },
    auth: {
      getSession: async () => ({ data: { session: db.session } }),
      signOut: vi.fn(async () => ({ error: null })),
      signInWithOAuth: vi.fn(async (_input: unknown) => ({ error: null })),
      signInWithIdToken: vi.fn(async (_input: unknown) => ({ error: null as null | { message: string } })),
      updateUser: vi.fn(async (_input: unknown) => ({ error: null })),
      signInWithOtp: vi.fn(async (_input: unknown) => ({ error: null })),
      verifyOtp: vi.fn(async (_input: unknown) => ({ error: null })),
    },
  };
  return { db, backend, photos };
});
vi.mock('../../lib/supabase', () => ({ supabase: backend, isSupabaseConfigured: true }));

const auth = await import('../auth');
const user = { id: 'user-1', email: 'student@example.com', user_metadata: { full_name: 'Sam Student' } } as unknown as User;
const sharedProfile = () => ({
  id: 'user-1', email: user.email, full_name: 'Sam Mobile', role: 'participant', onboarded: false,
  details: { school: 'Mobile High School', grade: '10', phone: '5551112222', bio: 'Student researcher', custom_answer: 'keep me' },
  can_edit_sessions: false, can_post_announcements: false, can_check_in_front_desk: false,
});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  db.profiles = [sharedProfile()];
  db.tables = [];
  db.updates = [];
  db.reads = 0;
  db.session = null;
  db.forcedRole = null;
  db.readError = false;
  db.readFailures = 0;
  db.updateError = false;
});

describe('shared mobile profiles', () => {
  test('maps full_name, onboarded and details without losing server-owned fields', () => {
    const profile = auth.profileFromRow({ ...sharedProfile(), role: 'parentSpectator', onboarded: true, can_edit_sessions: true });
    expect(profile).toMatchObject({ id: 'user-1', email: user.email, name: 'Sam Mobile', role: 'attendee', profile_setup_complete: true, phone: '5551112222', bio: 'Student researcher', org: 'Mobile High School', can_edit_sessions: true });
    expect(profile.details?.custom_answer).toBe('keep me');
  });

  test('reads the trigger-created account without inserting a separate website account', async () => {
    const profile = await auth.getCurrentProfile(user);
    expect(profile.name).toBe('Sam Mobile');
    expect(auth.needsProfileSetup(profile)).toBe(true);
    expect(db.tables).toEqual(['profiles']);
    expect(db.updates).toEqual([]);
    expect(db.profiles).toHaveLength(1);
  });

  test('a first read that fails is tried again', async () => {
    db.readFailures = 2;
    expect((await auth.getCurrentProfile(user)).name).toBe('Sam Mobile');
    expect(db.reads).toBe(3);
  });

  test('a role in the link is only a hint: signing in never changes the account', async () => {
    auth.setRoleHint('expert');
    expect((await auth.getCurrentProfile(user)).role).toBe('participant');
    expect(db.updates).toEqual([]);
    // Still there for the first sign-up question, even after a reload.
    expect(auth.roleHint()).toBe('expert');
    auth.setRoleHint('unknown');
    expect(auth.roleHint()).toBeNull();
  });

  test('missing or failed profile reads fail closed instead of creating a fake account', async () => {
    db.profiles = [];
    await expect(auth.getCurrentProfile(user)).rejects.toMatchObject({ name: 'SignInRefusedError', message: expect.stringContaining("couldn't load") });
    db.profiles = [sharedProfile()];
    db.readError = true;
    // A failed request still fails closed, but as a plain error, not a refusal:
    // AuthContext then keeps an account that was already loaded (weak venue Wi-Fi).
    const failed = await auth.getCurrentProfile(user).catch((e: unknown) => e);
    expect(failed).toBeInstanceOf(Error);
    expect(failed).not.toBeInstanceOf(auth.SignInRefusedError);
    expect((failed as Error).message).toContain("couldn't load");
    expect(db.updates).toEqual([]);
  });

  test('concurrent profile loads share one read', async () => {
    await Promise.all([auth.getCurrentProfile(user), auth.getCurrentProfile(user)]);
    expect(db.reads).toBe(1);
  });

  test('keeps a completed mobile account in its registered role when the link named another role', async () => {
    db.profiles[0] = { ...sharedProfile(), onboarded: true, role: 'volunteer', volunteer_subtype: 'parent_volunteer' };
    auth.setRoleHint('admin');
    const profile = await auth.getCurrentProfile(user);
    expect(profile.role).toBe('volunteer');
    expect(auth.roleHint()).toBeNull();
    expect(profile.volunteer_subtype).toBe('parent_volunteer');
    expect(db.updates).toEqual([]);
  });

  test('shows the mobile parentSpectator role as attendee', async () => {
    db.profiles[0] = { ...sharedProfile(), role: 'parentSpectator' };
    expect((await auth.getCurrentProfile(user)).role).toBe('attendee');
  });

  test('loads expert approval state from the shared profile', async () => {
    db.profiles[0] = { ...sharedProfile(), role: 'expert', onboarded: true, expert_status: 'pending' };
    expect(await auth.getCurrentProfile(user)).toMatchObject({ role: 'expert', expert_status: 'pending' });
    expect(db.updates).toEqual([]);
  });
});

describe('shared profile writes', () => {
  beforeEach(() => { db.session = { user: { id: 'user-1' } }; });

  test('finishes onboarding through full_name/onboarded and merges answers into details', async () => {
    await auth.saveProfile({ name: 'Sam Updated', phone: '5553334444', discipline: 'techverse', registration: { grade: 11, school: 'Website High', teamName: 'Summiteers', teammates: ['Ada ', ' ', 'Alan'], track: 'Engineering', projectTitle: 'Solar still', projectOverview: 'Water purification' } });
    expect(db.profiles[0]).toMatchObject({ full_name: 'Sam Updated', onboarded: true, role: 'participant', details: { school: 'Website High', grade: '11', phone: '5553334444', bio: 'Student researcher', custom_answer: 'keep me', discipline: 'techverse', team_name: 'Summiteers', teammates: ['Ada', 'Alan'], track: 'Engineering', project_title: 'Solar still', project_overview: 'Water purification' } });
    expect(db.tables.every((table) => table === 'profiles')).toBe(true);
    expect(Object.keys(db.updates[0]).sort()).toEqual(['details', 'full_name', 'onboarded', 'updated_at']);
    const restored = await auth.getRegistration();
    expect(restored).toMatchObject({ grade: 11, school: 'Website High', teamName: 'Summiteers', teammates: ['Ada', 'Alan'], track: 'Engineering' });
    expect(typeof restored?.grade).toBe('number');
  });

  test('editing preserves onboarding, other mobile answers and all server-owned capability flags', async () => {
    db.profiles[0] = { ...sharedProfile(), onboarded: true, role: 'volunteer', can_edit_sessions: true, can_post_announcements: true, volunteer_subtype: 'eaf_ambassador', managed_disciplines: ['techverse'] };
    await auth.updateProfileSettings({ name: 'Sam Volunteer', phone: '', bio: 'New bio' });
    expect(db.profiles[0]).toMatchObject({ full_name: 'Sam Volunteer', onboarded: true, role: 'volunteer', can_edit_sessions: true, can_post_announcements: true, volunteer_subtype: 'eaf_ambassador', managed_disciplines: ['techverse'], details: { phone: '', bio: 'New bio', grade: '10', school: 'Mobile High School', custom_answer: 'keep me' } });
    expect(Object.keys(db.updates[0]).sort()).toEqual(['details', 'full_name', 'updated_at']);
  });

  test('requires a real session and a successful read before saving', async () => {
    db.session = null;
    await expect(auth.saveProfile({ name: 'No session' })).rejects.toThrow('Not signed in');
    db.session = { user: { id: 'user-1' } };
    db.readError = true;
    await expect(auth.updateProfileSettings({ name: 'Read failed' })).rejects.toThrow("couldn't load");
    expect(db.updates).toEqual([]);
  });
});

describe('verified email sign-in', () => {
  test('sends and verifies Supabase OTP without creating a local approved session', async () => {
    await auth.sendSignInCode('expert@example.com');
    expect(backend.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'expert@example.com', options: { shouldCreateUser: true } });
    await auth.verifySignInCode('expert@example.com', '12345678');
    expect(backend.auth.verifyOtp).toHaveBeenCalledWith({ email: 'expert@example.com', token: '12345678', type: 'email' });
  });
});

describe('Apple and Google tokens', () => {
  test('Apple sends the raw nonce to Supabase and keeps the name, which Apple gives only once', async () => {
    await auth.signInWithAppleIdToken('apple-token', 'raw', 'Maya Chen');
    expect(backend.auth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'apple-token', nonce: 'raw' });
    expect(backend.auth.updateUser).toHaveBeenCalledWith({ data: { full_name: 'Maya Chen' } });
    backend.auth.updateUser.mockClear();
    await auth.signInWithAppleIdToken('apple-token', 'raw', '');
    expect(backend.auth.updateUser).not.toHaveBeenCalled();
  });

  test('a refused token says so and saves nothing', async () => {
    backend.auth.signInWithIdToken.mockResolvedValue({ error: { message: 'bad audience' } });
    await expect(auth.signInWithAppleIdToken('t', 'raw', 'Maya Chen')).rejects.toThrow("Apple sign-in didn't finish (bad audience)");
    await expect(auth.signInWithGoogleIdToken('t', 'raw')).rejects.toThrow("Google sign-in didn't finish (bad audience)");
    expect(backend.auth.updateUser).not.toHaveBeenCalled();
    backend.auth.signInWithIdToken.mockResolvedValue({ error: null });
  });
});

describe('removed demo mode', () => {
  test('sessions left by older builds are cleared when the site loads', async () => {
    localStorage.setItem('bypass_session', JSON.stringify({ demo: true, user: { id: 'bypass_user_id' } }));
    localStorage.setItem('bypass_profile', JSON.stringify({ role: 'expert' }));
    localStorage.setItem('bypass_registration', '{}');
    vi.resetModules();
    await import('../auth');
    expect(localStorage.getItem('bypass_session')).toBeNull();
    expect(localStorage.getItem('bypass_profile')).toBeNull();
    expect(localStorage.getItem('bypass_registration')).toBeNull();
  });

  test('sign-out clears the role hint and ends the Supabase session', async () => {
    localStorage.setItem('pending_user_role', 'expert');
    await auth.signOut();
    expect(localStorage.getItem('pending_user_role')).toBeNull();
    expect(backend.auth.signOut).toHaveBeenCalled();
  });
});

describe('deleting an account', () => {
  test('takes the public headshot down after the account is gone, then signs out', async () => {
    db.session = { user: { id: 'user-1' } };
    await auth.deleteMyAccount();
    expect(backend.rpc).toHaveBeenCalledWith('delete_my_account');
    expect(backend.storage.from).toHaveBeenCalledWith('expert_photos');
    expect(photos.list).toHaveBeenCalledWith('user-1');
    expect(photos.remove).toHaveBeenCalledWith(['user-1/1.jpg', 'user-1/2.jpg']);
    const [deleted, removed, signedOut] = [backend.rpc, photos.remove, backend.auth.signOut]
      .map((fn) => fn.mock.invocationCallOrder[0]);
    expect(deleted).toBeLessThan(removed);
    expect(removed).toBeLessThan(signedOut);
  });

  test('says so when they want EAF to keep their contact details', async () => {
    db.session = { user: { id: 'user-1' } };
    await auth.deleteMyAccount(true);
    expect(backend.rpc).toHaveBeenCalledWith('delete_my_account', { p_future_programs: true });
  });

  test('only students and experts are on the contact list', () => {
    expect(auth.isStudentOrExpert({ role: 'participant' })).toBe(true);
    expect(auth.isStudentOrExpert({ role: 'expert', details: {} })).toBe(true);
    expect(auth.isStudentOrExpert({ role: 'volunteer', details: { grade: '11' } })).toBe(true);
    expect(auth.isStudentOrExpert({ role: 'volunteer', details: { grade: ' ' } })).toBe(false);
    expect(auth.isStudentOrExpert({ role: 'parentSpectator' })).toBe(false);
  });

  test('keeps the headshot when the account could not be deleted', async () => {
    db.session = { user: { id: 'user-1' } };
    backend.rpc.mockResolvedValueOnce({ data: null, error: { code: '23503' } });
    await expect(auth.deleteMyAccount()).rejects.toThrow('Nothing was changed');
    expect(photos.remove).not.toHaveBeenCalled();
    expect(backend.auth.signOut).not.toHaveBeenCalled();
  });
});
