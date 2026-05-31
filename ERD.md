(function attachVoiceLessTalkApi() {
  const API_BASE = '/api';
  const TOKEN_KEY = 'vlt_token';
  const USER_KEY = 'vlt_user';

  function escapeHtml(value) {
    return String(value || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch (error) {
      return null;
    }
  }

  function setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function request(path, options = {}) {
    const token = getToken();
    const headers = new Headers(options.headers || {});

    if (!headers.has('Content-Type') && options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body: options.body !== undefined && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : await response.text();

    if (!response.ok) {
      if (response.status === 401) clearSession();
      const message = typeof data === 'object' && data.message ? data.message : 'Request failed.';
      throw new Error(message);
    }

    return data;
  }

  async function login(email, password) {
    const data = await request('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    setSession(data.token, data.user);
    return data;
  }

  async function signup(name, email, password) {
    const data = await request('/auth/signup', {
      method: 'POST',
      body: { name, email, password }
    });
    setSession(data.token, data.user);
    return data;
  }

  async function refreshMe() {
    const data = await request('/auth/me');
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    return data.user;
  }

  function logout(redirect = true) {
    clearSession();
    if (redirect) window.location.href = '/login.html';
  }

  async function requireAuth(allowedRoles = []) {
    if (!getToken()) {
      window.location.href = '/login.html';
      return null;
    }

    try {
      const user = await refreshMe();
      if (allowedRoles.length && !allowedRoles.includes(user.role)) {
        window.location.href = '/dashboard.html';
        return null;
      }
      return user;
    } catch (error) {
      clearSession();
      window.location.href = '/login.html';
      return null;
    }
  }

  function renderAccountNav() {
    const nav = document.getElementById('authNav');
    const mainNav = document.getElementById('mainNav');
    const user = getUser();

    if (mainNav) {
      if (!user) {
        mainNav.innerHTML = `
          <a class="nav-link" href="#home">Home</a>
          <a class="nav-link" href="#demo">Live Demo</a>
          <a class="nav-link" href="/login.html">Login</a>
          <a class="nav-link" href="/signup.html">Sign Up</a>
        `;
      } else {
        const adminItem = user.role === 'admin'
          ? '<a class="nav-link" href="/admin.html">Admin</a>'
          : '<a class="nav-link" href="#documentation">Docs</a>';
        mainNav.innerHTML = `
          <a class="nav-link" href="#home">Home</a>
          <a class="nav-link" href="#demo">Live Demo</a>
          <a class="nav-link" href="/dashboard.html">Dashboard</a>
          ${adminItem}
        `;
      }
    }

    if (!nav) return;

    if (!user) {
      nav.innerHTML = '<a href="#demo" class="btn bg-gradient-to-r from-primary to-secondary px-5 py-2.5 rounded-xl font-black text-sm">Open Demo</a>';
      return;
    }

    nav.innerHTML = `
      <a href="/dashboard.html" class="btn px-4 py-2.5 rounded-xl font-bold text-sm text-cyan-200 border border-cyan-300/20 bg-cyan-300/[.05]">${escapeHtml(user.name)}</a>
      <button type="button" id="logoutBtn" class="btn px-4 py-2.5 rounded-xl font-bold text-sm text-red-200 border border-red-300/20 bg-red-300/[.05]">Logout</button>
    `;

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => logout(false) || window.location.reload());
  }

  window.VLT_API = {
    getToken,
    getUser,
    setSession,
    clearSession,
    request,
    get: (path) => request(path),
    post: (path, body) => request(path, { method: 'POST', body }),
    put: (path, body) => request(path, { method: 'PUT', body }),
    patch: (path, body) => request(path, { method: 'PATCH', body }),
    delete: (path) => request(path, { method: 'DELETE' }),
    login,
    signup,
    refreshMe,
    requireAuth,
    logout,
    renderAccountNav,
    escapeHtml
  };
}());
