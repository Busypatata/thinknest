import { createServer } from 'http';
import type { AddressInfo } from 'net';
import request from 'supertest';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/config/db';
import { initSocket } from '../src/socket';

const api = '/api/v1';
const PASSWORD = 'Str0ng!Pass';
const csrf = { 'X-Requested-With': 'thinknest' };
type Person = { token: string; id: string; cookie: string; username: string };
const logs: string[] = [];
const server = createServer(app);
const io = initSocket(server);

const signup = async (username: string): Promise<Person> => {
  const res = await request(app).post(`${api}/auth/register`).send({ fullName: `${username} Tester`, username, email: `${username}@t.dev`, password: PASSWORD, confirmPassword: PASSWORD, acceptTerms: true });
  expect(res.body).toMatchObject({ success: true });
  return { token: res.body.data.accessToken, id: res.body.data.user.id, cookie: res.headers['set-cookie'][0].split(';')[0], username };
};
const as = (p?: Person) => {
  const run = (method: 'get' | 'post' | 'patch' | 'delete', url: string) => {
    const r = request(app)[method](api + url);
    return p ? r.set('Authorization', `Bearer ${p.token}`) : r;
  };
  return { get: (u: string) => run('get', u), post: (u: string) => run('post', u), patch: (u: string) => run('patch', u), del: (u: string) => run('delete', u) };
};
const ideaBody = (visibility = 'PUBLIC') => ({
  title: 'Shared garden planner', shortDescription: 'Plan a community garden together', problemStatement: 'Neighbours cannot coordinate planting work.',
  proposedSolution: 'A shared calendar and plot map for volunteers.', targetAudience: 'Residents', category: 'Environment', visibility,
  tags: ['garden'], features: [{ title: 'Plot map', description: 'Assign plots to people' }],
});

let owner: Person, friend: Person, outsider: Person;
let ideaId: string, secretId: string, featureId: string;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation((m: unknown) => { logs.push(String(m)); });
  await prisma.$executeRawUnsafe('TRUNCATE users, ideas, tags CASCADE');
  await new Promise<void>((r) => server.listen(0, r));
  owner = await signup('owner'); friend = await signup('friend'); outsider = await signup('outsider');
});
afterAll(async () => { io.close(); await prisma.$disconnect(); });

describe('authentication', () => {
  it('hashes passwords and rejects duplicates and weak input', async () => {
    const row = await prisma.user.findUniqueOrThrow({ where: { username: 'owner' } });
    expect(row.passwordHash).not.toContain(PASSWORD);
    const base = { fullName: 'X', password: PASSWORD, confirmPassword: PASSWORD, acceptTerms: true };
    expect((await as().post('/auth/register').send({ ...base, username: 'owner', email: 'new@t.dev' })).status).toBe(409);
    expect((await as().post('/auth/register').send({ ...base, username: 'fresh', email: 'OWNER@t.dev' })).status).toBe(409);
    expect((await as().post('/auth/register').send({ ...base, username: 'a b', email: 'bad', password: 'short' })).status).toBe(400);
  });
  it('logs in by username or email and refuses wrong passwords', async () => {
    expect((await as().post('/auth/login').send({ identifier: 'owner@t.dev', password: PASSWORD })).status).toBe(200);
    expect((await as().post('/auth/login').send({ identifier: 'owner', password: 'nope' })).status).toBe(401);
  });
  it('rotates refresh tokens, detects reuse and revokes on logout', async () => {
    const p = await signup('rotator');
    expect((await request(app).post(`${api}/auth/refresh`).set('Cookie', p.cookie)).status).toBe(403);
    const next = await request(app).post(`${api}/auth/refresh`).set(csrf).set('Cookie', p.cookie);
    expect(next.status).toBe(200);
    await prisma.refreshSession.updateMany({ where: { userId: p.id, rotatedAt: { not: null } }, data: { rotatedAt: new Date(Date.now() - 60_000) } });
    expect((await request(app).post(`${api}/auth/refresh`).set(csrf).set('Cookie', p.cookie)).status).toBe(401);
    expect((await request(app).post(`${api}/auth/refresh`).set(csrf).set('Cookie', next.headers['set-cookie'][0])).status).toBe(401);
    expect((await as(p).get('/auth/me')).status).toBe(401);
    const q = await signup('leaver');
    expect((await request(app).post(`${api}/auth/logout`).set(csrf).set('Cookie', q.cookie)).status).toBe(204);
    expect((await as(q).get('/auth/me')).status).toBe(401);
  });
  it('resets a password with a single-use emailed token and ends old sessions', async () => {
    const p = await signup('forgetful');
    const unknown = await as().post('/auth/forgot-password').send({ email: 'nobody@t.dev' });
    const known = await as().post('/auth/forgot-password').send({ email: 'forgetful@t.dev' });
    expect(unknown.body.message).toBe(known.body.message);
    await vi.waitFor(() => expect(logs.join()).toContain('/reset-password/'));
    const token = logs.join().match(/reset-password\/([\w-]+)/)![1];
    const body = { token, password: 'N3w!Password', confirmPassword: 'N3w!Password' };
    expect((await as().post('/auth/reset-password').send(body)).status).toBe(200);
    expect((await as().post('/auth/reset-password').send(body)).status).toBe(400);
    expect((await as(p).get('/auth/me')).status).toBe(401);
  });
});

describe('ideas, privacy and permissions', () => {
  it('creates an idea with version 0.1 in one go', async () => {
    const res = await as(owner).post('/ideas').send(ideaBody());
    expect(res.status).toBe(201);
    ideaId = res.body.data.id;
    expect(res.body.data.currentVersion).toBe('0.1');
    expect((await as().get(`/ideas/${ideaId}/versions`)).body.data).toHaveLength(1);
    expect((await as().get('/ideas?q=garden&sort=voted')).body.data.total).toBe(1);
    expect((await as().post('/ideas').send(ideaBody())).status).toBe(401);
  });
  it('keeps private ideas invisible until invited', async () => {
    secretId = (await as(owner).post('/ideas').send(ideaBody('PRIVATE'))).body.data.id;
    for (const path of ['', '/comments', '/versions', '/members', '/features', '/proposal.pdf', '/attachments']) {
      expect((await as(outsider).get(`/ideas/${secretId}${path}`)).status).toBe(404);
    }
    expect((await as(outsider).post(`/ideas/${secretId}/join`)).status).toBe(404);
    expect((await as().get('/ideas')).body.data.total).toBe(1);
    expect((await as(owner).post(`/ideas/${secretId}/invitations`).send({ identifier: 'friend' })).status).toBe(201);
    const note = (await as(friend).get('/notifications')).body.data.items[0];
    expect(note.type).toBe('INVITATION');
    expect((await as(outsider).post(`/invitations/${note.targetId}/accept`)).status).toBe(404);
    expect((await as(friend).post(`/invitations/${note.targetId}/accept`)).status).toBe(200);
    expect((await as(friend).get(`/ideas/${secretId}`)).status).toBe(200);
  });
  it('joins once and blocks non-owners from editing', async () => {
    expect((await as(friend).post(`/ideas/${ideaId}/join`)).status).toBe(201);
    expect((await as(friend).post(`/ideas/${ideaId}/join`)).status).toBe(409);
    expect((await as(friend).patch(`/ideas/${ideaId}`).send({ title: 'Hijacked title' })).status).toBe(403);
    expect((await as(outsider).post(`/ideas/${ideaId}/comments`).send({ content: 'hi' })).status).toBe(403);
    expect((await as(owner).get('/notifications')).body.data.items.some((n: { type: string }) => n.type === 'MEMBER_JOINED')).toBe(true);
  });
  it('protects comment ownership and stops removed members', async () => {
    const id = (await as(friend).post(`/ideas/${ideaId}/comments`).send({ content: 'First thought' })).body.data.id;
    expect((await as(owner).patch(`/comments/${id}`).send({ content: 'changed' })).status).toBe(403);
    expect((await as(friend).patch(`/comments/${id}`).send({ content: 'changed' })).status).toBe(200);
    expect((await as(owner).del(`/ideas/${ideaId}/members/${friend.id}`)).status).toBe(200);
    expect((await as(friend).post(`/ideas/${ideaId}/comments`).send({ content: 'still here?' })).status).toBe(403);
    expect((await as(friend).post(`/ideas/${ideaId}/join`)).status).toBe(201);
  });
  it('delivers persisted events over authenticated sockets only', async () => {
    const url = `http://localhost:${(server.address() as AddressInfo).port}`;
    const open = (p: Person) => new Promise<Socket>((resolve, reject) => {
      const s = connect(url, { auth: { token: p.token }, transports: ['websocket'] });
      s.on('connect', () => resolve(s)); s.on('connect_error', reject);
    });
    await expect(open({ ...owner, token: 'junk' })).rejects.toThrow();
    const listener = await open(owner);
    const stranger = await open(outsider);
    expect(await stranger.emitWithAck('idea:join', secretId)).toBe(false);
    expect(await listener.emitWithAck('idea:join', ideaId)).toBe(true);
    const got = new Promise((r) => listener.once('comment:created', r));
    await as(friend).post(`/ideas/${ideaId}/comments`).send({ content: 'live!' });
    await expect(got).resolves.toMatchObject({ ideaId });
    listener.close(); stranger.close();
  });
});

describe('suggestions and voting', () => {
  it('lets staff, not authors, review suggestions', async () => {
    const id = (await as(friend).post(`/ideas/${ideaId}/suggestions`).send({ title: 'Add a tool shed', description: 'A shared shed list would help.', category: 'TECHNICAL' })).body.data.id;
    expect((await as(friend).patch(`/suggestions/${id}/status`).send({ status: 'ACCEPTED' })).status).toBe(403);
    expect((await as(owner).patch(`/suggestions/${id}/status`).send({ status: 'ACCEPTED' })).status).toBe(200);
  });
  it('allows one vote per person, even when sent twice at once', async () => {
    featureId = (await as(friend).get(`/ideas/${ideaId}/features`)).body.data[0].id;
    const results = await Promise.all([as(friend).post(`/features/${featureId}/vote`), as(friend).post(`/features/${featureId}/vote`)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.featureVote.count({ where: { featureId } })).toBe(1);
    expect((await as(friend).del(`/features/${featureId}/vote`)).body.data.voteCount).toBe(0);
  });
});

describe('versions, finalizing and proposal', () => {
  const release = (expectedVersion: string, extra = {}) => ({
    expectedVersion, title: 'Refined scope', changeSummary: 'Approved the plot map', ...ideaBody(), objectives: 'Run a pilot this spring',
    proposedSolution: 'A revised shared calendar and plot map for volunteers.', featureIds: [featureId], ...extra,
  });
  it('lets only one of two concurrent publishes win, and keeps history unchanged', async () => {
    expect((await as(owner).post(`/ideas/${ideaId}/versions`).send(release('0.1'))).status).toBe(400);
    await as(owner).patch(`/features/${featureId}`).send({ status: 'APPROVED' });
    expect((await as(friend).post(`/ideas/${ideaId}/versions`).send(release('0.1'))).status).toBe(403);
    const results = await Promise.all([as(owner).post(`/ideas/${ideaId}/versions`).send(release('0.1')), as(owner).post(`/ideas/${ideaId}/versions`).send(release('0.1'))]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const list = (await as().get(`/ideas/${ideaId}/versions`)).body.data;
    expect(list.map((v: { versionNumber: string }) => v.versionNumber)).toEqual(['0.2', '0.1']);
    await as(owner).patch(`/ideas/${ideaId}`).send({ title: 'Renamed afterwards' });
    const old = (await as().get(`/ideas/${ideaId}/versions/${list[1].id}`)).body.data;
    expect(old.snapshot.title).toBe('Shared garden planner');
    await expect(prisma.ideaVersion.update({ where: { id: list[1].id }, data: { title: 'x' } })).rejects.toThrow();
    const diff = (await as().get(`/ideas/${ideaId}/versions/compare?from=${list[1].id}&to=${list[0].id}`)).body.data;
    expect(diff.fields.map((f: { field: string }) => f.field)).toContain('proposedSolution');
  });
  it('finalizes to 1.0, locks structure, produces a PDF, and reopens', async () => {
    expect((await as().get(`/ideas/${ideaId}/proposal.pdf`)).status).toBe(404);
    const done = await as(owner).post(`/ideas/${ideaId}/finalize`).send(release('0.2'));
    expect(done.body.data.versionNumber).toBe('1.0');
    expect((await as(owner).patch(`/ideas/${ideaId}`).send({ title: 'Nope nope' })).status).toBe(409);
    expect((await as(friend).post(`/features/${featureId}/vote`)).status).toBe(409);
    expect((await as(friend).post(`/ideas/${ideaId}/comments`).send({ content: 'Congrats' })).status).toBe(201);
    const pdf = await as().get(`/ideas/${ideaId}/proposal.pdf`).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); });
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
    expect((await as(owner).post(`/ideas/${ideaId}/reopen`)).status).toBe(200);
    expect((await as(owner).post(`/ideas/${ideaId}/versions`).send(release('1.0'))).body.data.versionNumber).toBe('1.1');
  });
  it('archives instead of deleting an idea that has history', async () => {
    expect((await as(owner).del(`/ideas/${ideaId}`)).body.data.outcome).toBe('archived');
    expect((await as().get('/ideas')).body.data.total).toBe(0);
    expect((await as(owner).post(`/ideas/${ideaId}/reopen`)).status).toBe(200);
  });
});

describe('personal data', () => {
  it('keeps bookmarks and notifications private and unique', async () => {
    expect((await as(outsider).post(`/ideas/${ideaId}/bookmark`)).status).toBe(201);
    expect((await as(outsider).post(`/ideas/${ideaId}/bookmark`)).status).toBe(409);
    expect((await as(friend).get('/bookmarks')).body.data.total).toBe(0);
    const note = (await as(owner).get('/notifications')).body.data.items[0];
    expect((await as(outsider).patch(`/notifications/${note.id}/read`)).status).toBe(404);
    expect((await as(owner).get('/dashboard')).body.data.stats.ideasCreated).toBe(2);
  });
  it('checks real file content on upload', async () => {
    const bad = await as(owner).post(`/ideas/${ideaId}/attachments`).attach('file', Buffer.from('<script>'), 'x.png');
    expect(bad.status).toBe(400);
    const good = await as(owner).post(`/ideas/${ideaId}/attachments`).attach('file', Buffer.from('%PDF-1.4 test'), 'plan.pdf');
    expect(good.status).toBe(201);
    expect((await as().get(`/attachments/${good.body.data.id}/download`)).status).toBe(200);
  });
  it('anonymizes a deleted account but keeps its history', async () => {
    expect((await as(friend).del('/users/me').send({ password: 'wrong' })).status).toBe(400);
    expect((await as(friend).del('/users/me').send({ password: PASSWORD })).status).toBe(204);
    expect((await as().get('/users/friend')).status).toBe(404);
    const comments = (await as().get(`/ideas/${ideaId}/comments`)).body.data.items;
    expect(comments.some((c: { author: { fullName: string } }) => c.author.fullName === 'Deleted user')).toBe(true);
    const versions = (await as().get(`/ideas/${ideaId}/versions`)).body.data;
    const snap = (await as().get(`/ideas/${ideaId}/versions/${versions[0].id}`)).body.data.snapshot;
    expect(JSON.stringify(snap)).not.toContain('friend Tester');
  });
});
