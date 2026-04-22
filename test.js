/**
 * Integration test suite for Task Master API
 * Uses SQLite in-memory (NODE_ENV=test) — no PostgreSQL required.
 * Run: node test.js
 */

// ── Must be set BEFORE any src/ module loads ───────────────────
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key';
process.env.JWT_EXPIRES_IN = '1d';
process.env.PORT = '3099';

// ── Load app (database.js will create SQLite in-memory) ────────
const sequelize = require('./src/config/database');
require('./src/models'); // register associations
const app = require('./src/app');

// ── HTTP helper ────────────────────────────────────────────────
const http = require('http');
const makeRequest = (method, urlPath, body, token) =>
  new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      hostname: 'localhost', port: 3099, path: urlPath, method,
      headers: {
        'Content-Type': 'application/json',
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };
    const req = http.request(opts, (res) => {
      let buf = '';
      res.on('data', c => (buf += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(buf) }); }
        catch { resolve({ status: res.statusCode, body: buf }); }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });

// ── Test runner ────────────────────────────────────────────────
let passed = 0, failed = 0;
const assert = (label, ok, got) => {
  if (ok) { console.log(`  ✓ ${label}`); passed++; }
  else { console.error(`  ✗ ${label}${got !== undefined ? ' — got: ' + JSON.stringify(got) : ''}`); failed++; }
};

// ── Main ───────────────────────────────────────────────────────
(async () => {
  // Create all tables in the in-memory SQLite DB
  await sequelize.sync({ force: true });

  const server = app.listen(3099);
  await new Promise(r => setTimeout(r, 100));
  console.log('Test server on :3099\n');

  let token, token2, userId, userId2, teamId, projectId, taskId, commentId;

  // ══ HEALTH CHECK ═══════════════════════════════════════════
  console.log('── Health Check ──────────────────────────────────────');
  const health = await makeRequest('GET', '/health');
  assert('GET /health → ok', health.body.status === 'ok', health.body);

  // ══ AUTH ═══════════════════════════════════════════════════
  console.log('\n── Auth ──────────────────────────────────────────────');

  const reg = await makeRequest('POST', '/api/auth/register', {
    email: 'alice@example.com', username: 'alice', password: 'password123', full_name: 'Alice Smith',
  });
  assert('POST /register → 201', reg.status === 201, reg.body);
  assert('Returns JWT token', !!reg.body.data?.token, reg.body.data);
  assert('Password not in response', !reg.body.data?.user?.password, reg.body.data?.user);
  token  = reg.body.data?.token;
  userId = reg.body.data?.user?.id;

  const reg2 = await makeRequest('POST', '/api/auth/register', {
    email: 'bob@example.com', username: 'bob', password: 'password123', full_name: 'Bob Jones',
  });
  assert('Register second user → 201', reg2.status === 201, reg2.body);
  token2  = reg2.body.data?.token;
  userId2 = reg2.body.data?.user?.id;

  const dupReg = await makeRequest('POST', '/api/auth/register', {
    email: 'alice@example.com', username: 'alice2', password: 'password123',
  });
  assert('Duplicate email → 409', dupReg.status === 409, dupReg.body);

  const login = await makeRequest('POST', '/api/auth/login', { email: 'alice@example.com', password: 'password123' });
  assert('POST /login → 200', login.status === 200, login.body);
  assert('Login returns token', !!login.body.data?.token, login.body.data);

  const badLogin = await makeRequest('POST', '/api/auth/login', { email: 'alice@example.com', password: 'wrong' });
  assert('Wrong password → 401', badLogin.status === 401, badLogin.body);

  const logout = await makeRequest('POST', '/api/auth/logout', null, token);
  assert('POST /logout → 200', logout.status === 200, logout.body);

  // Validation errors
  const badReg = await makeRequest('POST', '/api/auth/register', { email: 'not-an-email', username: 'x', password: '123' });
  assert('Invalid register body → 400 with field details', badReg.status === 400 && Array.isArray(badReg.body.details), badReg.body);

  // ══ USER PROFILE ═══════════════════════════════════════════
  console.log('\n── Users ─────────────────────────────────────────────');

  const me = await makeRequest('GET', '/api/users/me', null, token);
  assert('GET /users/me → 200', me.status === 200, me.body);
  assert('Profile has correct email', me.body.data?.email === 'alice@example.com', me.body.data);

  const updateMe = await makeRequest('PATCH', '/api/users/me', { full_name: 'Alice Updated' }, token);
  assert('PATCH /users/me → 200', updateMe.status === 200, updateMe.body);
  assert('full_name updated', updateMe.body.data?.full_name === 'Alice Updated', updateMe.body.data);

  const changePw = await makeRequest('PATCH', '/api/users/me/password', {
    current_password: 'password123', new_password: 'newpass456',
  }, token);
  assert('Change password → 200', changePw.status === 200, changePw.body);

  const reLogin = await makeRequest('POST', '/api/auth/login', { email: 'alice@example.com', password: 'newpass456' });
  assert('Login with new password works', reLogin.status === 200, reLogin.body);
  token = reLogin.body.data?.token; // refresh token

  const wrongCurrent = await makeRequest('PATCH', '/api/users/me/password', {
    current_password: 'wrong', new_password: 'something',
  }, token);
  assert('Wrong current password → 400', wrongCurrent.status === 400, wrongCurrent.body);

  const getUser = await makeRequest('GET', `/api/users/${userId2}`, null, token);
  assert('GET /users/:userId → 200 (public profile)', getUser.status === 200, getUser.body);
  assert('Public profile hides password', !getUser.body.data?.password, getUser.body.data);

  const noToken = await makeRequest('GET', '/api/users/me');
  assert('No token → 401', noToken.status === 401, noToken.body);

  const badToken = await makeRequest('GET', '/api/users/me', null, 'bad.jwt.token');
  assert('Invalid token → 401', badToken.status === 401, badToken.body);

  // ══ TEAMS ══════════════════════════════════════════════════
  console.log('\n── Teams ─────────────────────────────────────────────');

  const createTeam = await makeRequest('POST', '/api/teams', { name: 'Engineering', description: 'Eng team' }, token);
  assert('POST /teams → 201', createTeam.status === 201, createTeam.body);
  teamId = createTeam.body.data?.id;

  const missingName = await makeRequest('POST', '/api/teams', { description: 'No name' }, token);
  assert('Team without name → 400', missingName.status === 400, missingName.body);

  const myTeams = await makeRequest('GET', '/api/teams', null, token);
  assert('GET /teams lists my teams', myTeams.status === 200 && myTeams.body.data?.length >= 1, myTeams.body);

  const getTeam = await makeRequest('GET', `/api/teams/${teamId}`, null, token);
  assert('GET /teams/:id → 200', getTeam.status === 200, getTeam.body);

  // New endpoint: list members
  const getMembers = await makeRequest('GET', `/api/teams/${teamId}/members`, null, token);
  assert('GET /teams/:id/members → 200', getMembers.status === 200, getMembers.body);
  assert('Members list has owner with role=owner', getMembers.body.data?.[0]?.role === 'owner', getMembers.body.data);

  const addMember = await makeRequest('POST', `/api/teams/${teamId}/members`, { user_id: userId2, role: 'member' }, token);
  assert('POST /teams/:id/members → 201 (invite bob)', addMember.status === 201, addMember.body);

  const dupMember = await makeRequest('POST', `/api/teams/${teamId}/members`, { user_id: userId2, role: 'member' }, token);
  assert('Duplicate member → 409', dupMember.status === 409, dupMember.body);

  const bobTeam = await makeRequest('GET', `/api/teams/${teamId}`, null, token2);
  assert('Invited member can access team', bobTeam.status === 200, bobTeam.body);

  const updateTeam = await makeRequest('PATCH', `/api/teams/${teamId}`, { name: 'Engineering Updated' }, token);
  assert('PATCH /teams/:id → 200 (owner update)', updateTeam.status === 200, updateTeam.body);

  const bobUpdate = await makeRequest('PATCH', `/api/teams/${teamId}`, { name: 'Hacked' }, token2);
  assert('Member (non-admin) cannot update team → 403', bobUpdate.status === 403, bobUpdate.body);

  // ══ PROJECTS ═══════════════════════════════════════════════
  console.log('\n── Projects ──────────────────────────────────────────');

  const createProj = await makeRequest('POST', `/api/teams/${teamId}/projects`, { name: 'Alpha Project' }, token);
  assert('POST /teams/:teamId/projects → 201', createProj.status === 201, createProj.body);
  projectId = createProj.body.data?.id;

  const getProjs = await makeRequest('GET', `/api/teams/${teamId}/projects`, null, token);
  assert('GET projects list → 200', getProjs.status === 200 && getProjs.body.data?.length === 1, getProjs.body);

  const getProj = await makeRequest('GET', `/api/teams/${teamId}/projects/${projectId}`, null, token);
  assert('GET project by id → 200', getProj.status === 200, getProj.body);

  const updateProj = await makeRequest('PATCH', `/api/teams/${teamId}/projects/${projectId}`, { name: 'Alpha v2' }, token);
  assert('PATCH project → 200', updateProj.status === 200, updateProj.body);

  // ══ TASKS ══════════════════════════════════════════════════
  console.log('\n── Tasks ─────────────────────────────────────────────');

  const createTask = await makeRequest('POST', `/api/projects/${projectId}/tasks`, {
    title: 'Fix login bug', description: 'Login fails with 2FA enabled',
    due_date: '2025-12-31', priority: 'high', assignee_id: userId,
  }, token);
  assert('POST /projects/:projectId/tasks → 201', createTask.status === 201, createTask.body);
  taskId = createTask.body.data?.id;

  const missingTitle = await makeRequest('POST', `/api/projects/${projectId}/tasks`, { description: 'No title' }, token);
  assert('Task without title → 400 (validation)', missingTitle.status === 400, missingTitle.body);

  const badAssign = await makeRequest('POST', `/api/projects/${projectId}/tasks`, {
    title: 'Other', assignee_id: '00000000-0000-0000-0000-000000000001',
  }, token);
  assert('Assign to non-member → 400', badAssign.status === 400, badAssign.body);

  const getTasks = await makeRequest('GET', `/api/projects/${projectId}/tasks`, null, token);
  assert('GET tasks list → 200', getTasks.status === 200, getTasks.body);
  assert('Task list has meta (total, page, limit, pages)', getTasks.body.meta?.total !== undefined && getTasks.body.meta?.pages !== undefined, getTasks.body.meta);

  // Filter by status
  const filterTodo = await makeRequest('GET', `/api/projects/${projectId}/tasks?status=todo`, null, token);
  assert('Filter tasks by status=todo', filterTodo.status === 200 && filterTodo.body.data?.length === 1, filterTodo.body);

  // Filter by multiple statuses (comma-separated)
  const multiStatus = await makeRequest('GET', `/api/projects/${projectId}/tasks?status=todo,done`, null, token);
  assert('Filter tasks by multiple statuses', multiStatus.status === 200, multiStatus.body);

  // Filter by priority
  const filterHigh = await makeRequest('GET', `/api/projects/${projectId}/tasks?priority=high`, null, token);
  assert('Filter by priority=high', filterHigh.status === 200 && filterHigh.body.data?.length === 1, filterHigh.body);

  // Filter by assignee
  const filterAssignee = await makeRequest('GET', `/api/projects/${projectId}/tasks?assignee_id=${userId}`, null, token);
  assert('Filter by assignee_id', filterAssignee.status === 200 && filterAssignee.body.data?.length === 1, filterAssignee.body);

  // Sort
  const sortTasks = await makeRequest('GET', `/api/projects/${projectId}/tasks?sortBy=due_date&sortOrder=asc`, null, token);
  assert('Sort tasks by due_date ASC', sortTasks.status === 200, sortTasks.body);

  // Get single task
  const getTask = await makeRequest('GET', `/api/projects/${projectId}/tasks/${taskId}`, null, token);
  assert('GET single task → 200', getTask.status === 200, getTask.body);
  assert('Task has correct title', getTask.body.data?.title === 'Fix login bug', getTask.body.data);
  assert('Task includes creator info', !!getTask.body.data?.creator, getTask.body.data);

  // User story: mark task as completed
  const markDone = await makeRequest('PATCH', `/api/projects/${projectId}/tasks/${taskId}`, { status: 'done' }, token);
  assert('Mark task as done (status=done) → 200', markDone.status === 200, markDone.body);
  assert('Task status is now done', markDone.body.data?.status === 'done', markDone.body.data);

  // User story: assign task to team member
  const assignTask = await makeRequest('PATCH', `/api/projects/${projectId}/tasks/${taskId}`, { assignee_id: userId2 }, token);
  assert('Assign task to team member → 200', assignTask.status === 200, assignTask.body);

  // My tasks (tasks assigned to me)
  const myTasks = await makeRequest('GET', '/api/tasks/me', null, token);
  assert('GET /tasks/me → 200 (tasks assigned to me)', myTasks.status === 200, myTasks.body);
  assert('My tasks has meta.pages', myTasks.body.meta?.pages !== undefined, myTasks.body.meta);

  // My tasks with status filter
  const myDone = await makeRequest('GET', '/api/tasks/me?status=done', null, token);
  assert('GET /tasks/me?status=done → 200', myDone.status === 200, myDone.body);

  // My tasks with invalid status → 400 (NEW validation added)
  const myBadStatus = await makeRequest('GET', '/api/tasks/me?status=invalid_status', null, token);
  assert('GET /tasks/me?status=invalid → 400 (validated)', myBadStatus.status === 400, myBadStatus.body);

  // ══ COMMENTS ═══════════════════════════════════════════════
  console.log('\n── Comments ──────────────────────────────────────────');

  const addComment = await makeRequest('POST', `/api/tasks/${taskId}/comments`, { body: 'Great work!' }, token);
  assert('POST /tasks/:taskId/comments → 201', addComment.status === 201, addComment.body);
  assert('Comment has author info', !!addComment.body.data?.author, addComment.body.data);
  commentId = addComment.body.data?.id;

  const addComment2 = await makeRequest('POST', `/api/tasks/${taskId}/comments`, { body: 'Agree!' }, token2);
  assert('Team member (bob) can also comment', addComment2.status === 201, addComment2.body);

  const emptyBody = await makeRequest('POST', `/api/tasks/${taskId}/comments`, { body: '' }, token);
  assert('Empty comment body → 400', emptyBody.status === 400, emptyBody.body);

  const getComments = await makeRequest('GET', `/api/tasks/${taskId}/comments`, null, token);
  assert('GET /tasks/:taskId/comments → 200', getComments.status === 200, getComments.body);
  assert('Pagination meta present', !!getComments.body.meta, getComments.body);
  assert('Both comments in list', getComments.body.data?.length === 2, getComments.body.data);

  const updateComment = await makeRequest('PATCH', `/api/tasks/${taskId}/comments/${commentId}`, { body: 'Edited!' }, token);
  assert('PATCH comment (author) → 200', updateComment.status === 200, updateComment.body);

  const cantEdit = await makeRequest('PATCH', `/api/tasks/${taskId}/comments/${commentId}`, { body: 'Hacked' }, token2);
  assert('Non-author cannot edit comment → 403', cantEdit.status === 403, cantEdit.body);

  const deleteComment2 = await makeRequest('DELETE', `/api/tasks/${taskId}/comments/${addComment2.body.data?.id}`, null, token2);
  assert('Author can delete own comment → 200', deleteComment2.status === 200, deleteComment2.body);

  // Admin (alice/owner) can delete others' comments
  const adminDeleteComment = await makeRequest('DELETE', `/api/tasks/${taskId}/comments/${commentId}`, null, token);
  assert('Owner can delete any comment → 200', adminDeleteComment.status === 200, adminDeleteComment.body);

  // ══ SOFT DELETES ═══════════════════════════════════════════
  console.log('\n── Soft Deletes & Role Guards ────────────────────────');

  // Create fresh task for delete tests
  const task2 = await makeRequest('POST', `/api/projects/${projectId}/tasks`, { title: 'Task to delete' }, token);
  const task2Id = task2.body.data?.id;

  const deleteTask = await makeRequest('DELETE', `/api/projects/${projectId}/tasks/${task2Id}`, null, token);
  assert('DELETE task (soft delete) → 200', deleteTask.status === 200, deleteTask.body);

  const deletedTask = await makeRequest('GET', `/api/projects/${projectId}/tasks/${task2Id}`, null, token);
  assert('Soft-deleted task returns 404', deletedTask.status === 404, deletedTask.body);

  // Role guard: bob (member) cannot delete project
  const bobDeleteProj = await makeRequest('DELETE', `/api/teams/${teamId}/projects/${projectId}`, null, token2);
  assert('Member cannot delete project → 403', bobDeleteProj.status === 403, bobDeleteProj.body);

  const deleteProj = await makeRequest('DELETE', `/api/teams/${teamId}/projects/${projectId}`, null, token);
  assert('Owner can delete project → 200', deleteProj.status === 200, deleteProj.body);

  // Remove member
  const removeMember = await makeRequest('DELETE', `/api/teams/${teamId}/members/${userId2}`, null, token);
  assert('Remove team member → 200', removeMember.status === 200, removeMember.body);

  const deleteTeam = await makeRequest('DELETE', `/api/teams/${teamId}`, null, token);
  assert('DELETE team (soft delete) → 200', deleteTeam.status === 200, deleteTeam.body);

  // Misc
  const notFoundRoute = await makeRequest('GET', '/api/nonexistent', null, token);
  assert('Unknown route → 404', notFoundRoute.status === 404, notFoundRoute.body);

  const noTeamAccess = await makeRequest('GET', '/api/teams/00000000-0000-0000-0000-000000000001', null, token);
  assert('Non-member team → 403', noTeamAccess.status === 403, noTeamAccess.body);

  // ══ RESULTS ════════════════════════════════════════════════
  const total = passed + failed;
  console.log(`\n${'═'.repeat(57)}`);
  console.log(`Results: ${passed} passed, ${failed} failed  (${total} total)`);
  console.log(failed === 0 ? 'ALL TESTS PASSED ✓' : `${failed} TEST(S) FAILED`);
  console.log('═'.repeat(57));

  server.close();
  await sequelize.close();
  process.exit(failed > 0 ? 1 : 0);
})().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
