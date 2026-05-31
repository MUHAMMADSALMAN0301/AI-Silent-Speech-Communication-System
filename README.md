<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>User Dashboard | VoiceLessTalk AI</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="/js/api.js"></script>
</head>
<body class="min-h-screen bg-slate-950 text-white">
  <header class="sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
    <div class="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
      <a href="/" class="font-black text-xl">VoiceLessTalk <span class="text-cyan-300">Dashboard</span></a>
      <div class="flex items-center gap-3 text-sm font-bold">
        <a href="/" class="rounded-xl border border-white/10 px-4 py-2 text-slate-300">Home</a>
        <a id="adminLink" href="/admin.html" class="hidden rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-2 text-amber-200">Admin</a>
        <button id="logoutBtn" class="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-2 text-red-200">Logout</button>
      </div>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-5 py-10">
    <section class="rounded-[2rem] border border-white/10 bg-white/[.05] p-7 md:p-9">
      <p class="text-cyan-300 text-sm font-black uppercase tracking-[.18em]">User Area</p>
      <h1 id="welcomeTitle" class="text-4xl md:text-5xl font-black mt-3">My Recognition History</h1>
      <p class="text-slate-400 mt-4 max-w-3xl">All lip-detection records saved from the live demo will appear here when you are logged in.</p>
    </section>

    <section class="grid md:grid-cols-3 gap-5 mt-7">
      <div class="rounded-3xl border border-white/10 bg-white/[.05] p-6">
        <p class="text-slate-400 text-sm">Total Logs</p>
        <p id="totalLogs" class="text-4xl font-black mt-2">0</p>
      </div>
      <div class="rounded-3xl border border-white/10 bg-white/[.05] p-6">
        <p class="text-slate-400 text-sm">Average Confidence</p>
        <p id="avgConfidence" class="text-4xl font-black mt-2 text-cyan-300">0%</p>
      </div>
      <div class="rounded-3xl border border-white/10 bg-white/[.05] p-6">
        <p class="text-slate-400 text-sm">Average Mouth Ratio</p>
        <p id="avgRatio" class="text-4xl font-black mt-2 text-violet-300">0</p>
      </div>
    </section>

    <section class="grid lg:grid-cols-[1.15fr_.85fr] gap-7 mt-7">
      <div class="rounded-[2rem] border border-white/10 bg-white/[.05] p-6 overflow-hidden">
        <div class="flex items-center justify-between gap-4 mb-5">
          <h2 class="text-2xl font-black">Session Logs</h2>
          <button id="refreshBtn" class="rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-cyan-200 font-bold">Refresh</button>
        </div>
        <div class="overflow-auto">
          <table class="w-full min-w-[780px] text-left text-sm">
            <thead class="text-slate-300 border-b border-white/10">
              <tr>
                <th class="py-3 pr-4">Date</th>
                <th class="py-3 pr-4">Intent</th>
                <th class="py-3 pr-4">Language</th>
                <th class="py-3 pr-4">Confidence</th>
                <th class="py-3 pr-4">Ratio</th>
                <th class="py-3 pr-4">Source</th>
              </tr>
            </thead>
            <tbody id="logsTable" class="divide-y divide-white/5 text-slate-400"></tbody>
          </table>
        </div>
      </div>

      <div class="space-y-7">
        <div class="rounded-[2rem] border border-white/10 bg-white/[.05] p-6">
          <h2 class="text-2xl font-black mb-4">Top Languages</h2>
          <div id="languageList" class="space-y-3 text-slate-300"></div>
        </div>
        <div class="rounded-[2rem] border border-white/10 bg-white/[.05] p-6">
          <h2 class="text-2xl font-black mb-4">Top Intents</h2>
          <div id="intentList" class="space-y-3 text-slate-300"></div>
        </div>
      </div>
    </section>
  </main>

  <script>
    const $ = (id) => document.getElementById(id);

    function row(value) {
      return VLT_API.escapeHtml(value ?? '');
    }

    function pill(label, count) {
      return `<div class="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3"><span>${row(label)}</span><strong class="text-cyan-300">${row(count)}</strong></div>`;
    }

    async function loadDashboard() {
      const user = await VLT_API.requireAuth();
      if (!user) return;
      $('welcomeTitle').textContent = `Welcome, ${user.name}`;
      if (user.role === 'admin') $('adminLink').classList.remove('hidden');

      const [summaryData, logsData] = await Promise.all([
        VLT_API.get('/logs/summary'),
        VLT_API.get('/logs?limit=100')
      ]);

      $('totalLogs').textContent = summaryData.totals.total_logs || 0;
      $('avgConfidence').textContent = `${summaryData.totals.avg_confidence || 0}%`;
      $('avgRatio').textContent = summaryData.totals.avg_mouth_ratio || 0;

      $('languageList').innerHTML = summaryData.languages.length
        ? summaryData.languages.map(item => pill(item.language, item.count)).join('')
        : '<p class="text-slate-500">No language data yet.</p>';

      $('intentList').innerHTML = summaryData.intents.length
        ? summaryData.intents.map(item => pill(item.intent, item.count)).join('')
        : '<p class="text-slate-500">No intent data yet.</p>';

      $('logsTable').innerHTML = logsData.logs.length
        ? logsData.logs.map(log => `
          <tr>
            <td class="py-3 pr-4 whitespace-nowrap">${row(log.created_at)}</td>
            <td class="py-3 pr-4">${row(log.intent)}</td>
            <td class="py-3 pr-4 whitespace-nowrap">${row(log.language)}</td>
            <td class="py-3 pr-4 whitespace-nowrap">${row(log.confidence)}%</td>
            <td class="py-3 pr-4 whitespace-nowrap">${row(log.mouth_ratio)}</td>
            <td class="py-3 pr-4 whitespace-nowrap">${row(log.source)}</td>
          </tr>
        `).join('')
        : '<tr><td class="py-5 text-slate-500" colspan="6">No logs yet. Open the live demo and move your lips while logged in.</td></tr>';
    }

    $('refreshBtn').addEventListener('click', loadDashboard);
    $('logoutBtn').addEventListener('click', () => VLT_API.logout());
    loadDashboard().catch(error => alert(error.message));
  </script>
</body>
</html>
