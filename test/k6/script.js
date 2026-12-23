import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// ---------------------------------------------------------------------------
// Cấu hình (override bằng -e KEY=value)
//   BASE_URL     : gateway (nginx frontend, proxy /api -> backend). Mặc định http://localhost
//   EMAIL/PASSWORD: tài khoản đã tồn tại (backend login bằng email, không phải username)
//   WRITE        : "true" để tạo/xoá task. Mặc định false vì addTask GỬI EMAIL thật mỗi lần gọi.
//   PROFILE      : smoke | load (mặc định) | stress | spike
// ---------------------------------------------------------------------------
const BASE_URL = (__ENV.BASE_URL || 'http://localhost').replace(/\/$/, '');
const EMAIL = __ENV.EMAIL; // truyền qua -e EMAIL=... (không hardcode)
const PASSWORD = __ENV.PASSWORD; // truyền qua -e PASSWORD=...
if (!EMAIL || !PASSWORD) {
  throw new Error('Thiếu EMAIL/PASSWORD: chạy với -e EMAIL=... -e PASSWORD=...');
}

const WRITE = __ENV.WRITE === 'true';
const PROFILE = __ENV.PROFILE || 'load';

const profiles = {
  smoke: [{ duration: '30s', target: 2 }],
  load: [
    { duration: '30s', target: 10 }, // ramp-up
    { duration: '2m', target: 10 },  // giữ tải
    { duration: '30s', target: 0 },  // ramp-down
  ],
  stress: [
    { duration: '1m', target: 20 },
    { duration: '2m', target: 50 },
    { duration: '2m', target: 100 },
    { duration: '1m', target: 0 },
  ],
  spike: [
    { duration: '30s', target: 5 },
    { duration: '10s', target: 100 },
    { duration: '1m', target: 100 },
    { duration: '10s', target: 5 },
    { duration: '30s', target: 0 },
  ],
};

export const options = {
  scenarios: {
    todo_user_flow: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: profiles[PROFILE] || profiles.load,
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1000', 'p(99)<2000'],
    // threshold theo từng endpoint (tag name)
    'http_req_duration{name:login}': ['p(95)<1500'], // bcrypt compare tốn CPU
    'http_req_duration{name:get_user}': ['p(95)<800'],
    'http_req_duration{name:get_tasks}': ['p(95)<800'],
    checks: ['rate>0.95'],
    login_success: ['rate>0.95'],
  },
  // Gắn tag cho mọi metric -> lọc theo testid trong Grafana
  tags: { testid: __ENV.TESTID || `todo-${PROFILE}` },
};

// Custom metrics (tự xuất hiện trong Prometheus: k6_login_duration_*, ...)
const loginDuration = new Trend('login_duration', true);
const loginSuccess = new Rate('login_success');
const tasksCreated = new Counter('tasks_created');
const tasksDeleted = new Counter('tasks_deleted');

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export function setup() {
  // Fail sớm nếu tài khoản test không đăng nhập được
  const res = http.post(
    `${BASE_URL}/api/user/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: JSON_HEADERS, tags: { name: 'setup_login' } }
  );
  if (res.status !== 200) {
    throw new Error(
      `Setup login thất bại (status=${res.status}, body=${res.body}). ` +
        `Kiểm tra BASE_URL/EMAIL/PASSWORD và tài khoản đã được register chưa.`
    );
  }
}

export default function () {
  let token;

  group('auth', () => {
    const res = http.post(
      `${BASE_URL}/api/user/login`,
      JSON.stringify({ email: EMAIL, password: PASSWORD }),
      { headers: JSON_HEADERS, tags: { name: 'login' } }
    );
    loginDuration.add(res.timings.duration);

    const ok = check(res, {
      'login status 200': (r) => r.status === 200,
      'login returns token': (r) => {
        try { return !!r.json('token'); } catch (e) { return false; }
      },
    });
    loginSuccess.add(ok);
    if (ok) token = res.json('token');
  });

  if (!token) {
    sleep(1);
    return; // login fail thì dừng iteration này
  }

  const authHeaders = { ...JSON_HEADERS, Authorization: `Bearer ${token}` };

  group('read', () => {
    const userRes = http.get(`${BASE_URL}/api/user/getuser`, {
      headers: authHeaders,
      tags: { name: 'get_user' },
    });
    check(userRes, {
      'getuser status 200': (r) => r.status === 200,
      'getuser has user': (r) => {
        try { return !!r.json('user._id'); } catch (e) { return false; }
      },
    });

    sleep(1);

    const tasksRes = http.get(`${BASE_URL}/api/task/getTask`, {
      headers: authHeaders,
      tags: { name: 'get_tasks' },
    });
    check(tasksRes, {
      'getTask status 200': (r) => r.status === 200,
      'getTask returns array': (r) => {
        try { return Array.isArray(r.json()); } catch (e) { return false; }
      },
    });
  });

  if (WRITE) {
    group('write', () => {
      const title = `k6-${__VU}-${__ITER}-${Date.now()}`;
      const addRes = http.post(
        `${BASE_URL}/api/task/addTask`,
        JSON.stringify({ title, description: 'created by k6 load test' }),
        { headers: authHeaders, tags: { name: 'add_task' } }
      );
      const added = check(addRes, { 'addTask status 200': (r) => r.status === 200 });
      if (!added) return;
      tasksCreated.add(1);

      // addTask không trả id -> lấy lại danh sách để tìm task vừa tạo
      const listRes = http.get(`${BASE_URL}/api/task/getTask`, {
        headers: authHeaders,
        tags: { name: 'get_tasks' },
      });
      let created;
      try { created = listRes.json().find((t) => t.title === title); } catch (e) { /* ignore */ }
      if (!created) return;

      // removeTask là GET nhưng đọc id từ body -> dùng http.request
      const delRes = http.request(
        'GET',
        `${BASE_URL}/api/task/removeTask`,
        JSON.stringify({ id: created._id }),
        { headers: authHeaders, tags: { name: 'remove_task' } }
      );
      if (check(delRes, { 'removeTask status 200': (r) => r.status === 200 })) {
        tasksDeleted.add(1);
      }
    });
  }

  sleep(1);
}
