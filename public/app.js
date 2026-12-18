(() => {
  'use strict';

  // links created in this browser (no accounts yet), newest first
  const STORAGE_KEY = 'shortener.links';

  const $ = (sel, root = document) => root.querySelector(sel);

  const form = $('#shorten-form');
  const urlInput = $('#url');
  const submitBtn = $('#submit-btn');
  const formError = $('#form-error');
  const result = $('#result');
  const list = $('#links-list');
  const template = $('#link-item');

  $('#alias-prefix').textContent = `${location.host}/`;

  function loadCodes() {
    try {
      const codes = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(codes) ? codes : [];
    } catch {
      return [];
    }
  }

  function saveCodes(codes) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(codes));
    } catch {
      // storage unavailable (private mode); list just won't persist
    }
  }

  let codes = loadCodes();

  async function api(method, path, body) {
    const res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  let toastTimer;
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 1800);
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied to clipboard');
    } catch {
      toast('Copy failed — select the link and copy it manually');
    }
  }

  const dateFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const dayFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  const utcDayFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });

  function displayUrl(url) {
    return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  }

  // ---- create ----

  // let people paste "example.com" without a scheme
  function normalizeUrl(value) {
    const trimmed = value.trim();
    if (!trimmed) return trimmed;
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;

    const url = normalizeUrl(urlInput.value);
    if (!url) {
      showFormError('Paste a URL to shorten.');
      urlInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Shortening…';
    try {
      const link = await api('POST', '/urls', {
        url,
        customCode: $('#customCode').value.trim() || undefined,
        expiresInDays: $('#expiresInDays').value || undefined,
      });
      showResult(link);
      codes = [link.shortCode, ...codes.filter(c => c !== link.shortCode)];
      saveCodes(codes);
      list.prepend(renderItem(link));
      updateEmptyState();
      form.reset();
    } catch (err) {
      showFormError(err.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Shorten';
    }
  });

  function showFormError(message) {
    formError.textContent = message;
    formError.hidden = false;
  }

  function showResult(link) {
    const a = $('#result-link');
    a.href = link.shortUrl;
    a.textContent = displayUrl(link.shortUrl);
    $('#result-original').textContent = link.originalUrl;
    $('#result-original').title = link.originalUrl;
    result.hidden = false;
    $('#result-copy').onclick = () => copy(link.shortUrl);
  }

  // ---- list ----

  function updateEmptyState() {
    const count = list.children.length;
    $('#links-empty').hidden = count > 0;
    $('#links-count').textContent = count ? `${count} link${count === 1 ? '' : 's'}` : '';
  }

  function renderItem(link) {
    const li = template.content.firstElementChild.cloneNode(true);
    li.dataset.code = link.shortCode;
    fillSummary(li, link);

    const toggle = $('.link-summary', li);
    const details = $('.link-details', li);
    toggle.addEventListener('click', async () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      details.hidden = !open;
      if (open) await refreshDetails(li);
    });

    $('.copy', li).addEventListener('click', () => copy(link.shortUrl));
    $('.open', li).href = link.shortUrl;
    $('.delete', li).addEventListener('click', () => deactivate(li, link));
    return li;
  }

  function fillSummary(li, link) {
    $('.link-code', li).textContent = displayUrl(link.shortUrl);
    const original = $('.link-original', li);
    original.textContent = displayUrl(link.originalUrl);
    original.title = link.originalUrl;
    $('.click-count', li).textContent = link.clickCount.toLocaleString();
    $('.created', li).textContent = `Created ${dateFmt.format(new Date(link.createdAt))}`;

    const badge = $('.expiry', li);
    if (link.expiresAt) {
      const expires = new Date(link.expiresAt);
      const expired = expires <= new Date();
      badge.hidden = false;
      badge.classList.toggle('expired', expired);
      badge.textContent = expired ? 'Expired' : `Expires ${dayFmt.format(expires)}`;
    } else {
      badge.hidden = true;
    }
  }

  async function refreshDetails(li) {
    try {
      const data = await api('GET', `/urls/${encodeURIComponent(li.dataset.code)}`);
      fillSummary(li, data);
      renderChart($('.chart', li), $('.chart-total', li), data.stats.daily);
      renderBars($('.referrers', li), data.stats.referrers, displayReferrer);
      renderBars($('.devices', li), data.stats.devices, capitalize);
      renderBars($('.browsers', li), data.stats.browsers);
    } catch (err) {
      if (err.status === 404) return forget(li);
      toast(err.message);
    }
  }

  function renderChart(chart, totalEl, daily) {
    // the server buckets clicks by UTC day, so build the 30-day axis in UTC too
    const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
    const byDay = new Map(daily.map(d => [dayKey(d.date), d.clicks]));
    const today = new Date();
    const days = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
      days.push({ date: d, clicks: byDay.get(dayKey(d)) || 0 });
    }
    const max = Math.max(1, ...days.map(d => d.clicks));
    const total = days.reduce((sum, d) => sum + d.clicks, 0);

    totalEl.textContent = `${total.toLocaleString()} click${total === 1 ? '' : 's'}`;
    chart.setAttribute('aria-label', `${total} clicks in the last 30 days`);
    chart.replaceChildren(...days.map(d => {
      const col = document.createElement('div');
      col.className = 'col';
      col.dataset.tip = `${utcDayFmt.format(d.date)}: ${d.clicks}`;
      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.style.height = `${(d.clicks / max) * 100}%`;
      col.append(bar);
      return col;
    }));
  }

  function renderBars(ul, rows, format = (v) => v) {
    if (!rows.length) {
      const li = document.createElement('li');
      li.className = 'none';
      li.textContent = 'No data yet';
      ul.replaceChildren(li);
      return;
    }
    const max = Math.max(...rows.map(r => r.clicks));
    ul.replaceChildren(...rows.map(r => {
      const li = document.createElement('li');
      const fill = document.createElement('span');
      fill.className = 'fill';
      fill.style.width = `${(r.clicks / max) * 100}%`;
      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = format(r.label);
      label.title = r.label;
      const n = document.createElement('span');
      n.className = 'n';
      n.textContent = r.clicks.toLocaleString();
      li.append(fill, label, n);
      return li;
    }));
  }

  function displayReferrer(ref) {
    try { return new URL(ref).hostname.replace(/^www\./, ''); } catch { return ref; }
  }

  function capitalize(s) {
    return s ? s[0].toUpperCase() + s.slice(1) : s;
  }

  async function deactivate(li, link) {
    if (!confirm(`Deactivate ${displayUrl(link.shortUrl)}? It will stop redirecting.`)) return;
    try {
      await api('DELETE', `/urls/${encodeURIComponent(link.shortCode)}`);
      toast('Link deactivated');
    } catch (err) {
      if (err.status !== 404) return toast(err.message);
    }
    forget(li);
  }

  function forget(li) {
    codes = codes.filter(c => c !== li.dataset.code);
    saveCodes(codes);
    li.remove();
    updateEmptyState();
  }

  async function loadList() {
    const results = await Promise.allSettled(
      codes.map(code => api('GET', `/urls/${encodeURIComponent(code)}`))
    );
    const alive = [];
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') {
        alive.push(codes[i]);
        list.append(renderItem(r.value));
      } else if (r.reason.status !== 404) {
        alive.push(codes[i]); // keep it if the server just hiccuped
      }
    });
    codes = alive;
    saveCodes(codes);
    updateEmptyState();
  }

  updateEmptyState();
  loadList();
})();
