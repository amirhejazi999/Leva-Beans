r.post('/auth/admin/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const key = `${req.ip}:${username.toLowerCase()}`;
  const now = Date.now();
  const rec = loginFails.get(key);
  if (rec?.until > now) {
    return bad(res, `تلاش‌های ناموفق زیاد بود. ${Math.ceil((rec.until - now) / 60000).toLocaleString('fa-IR')} دقیقه دیگر دوباره تلاش کنید.`, 429);
  }
  const user = get(`SELECT * FROM users WHERE username = ? AND role = 'admin'`, username);
  const ok = !!user && verifyPassword(String(req.body?.password || ''), user.password_hash);
  if (!ok) {
    // a lock that has expired starts a fresh window; a live counter keeps climbing
    const n = !rec ? 1 : rec.until && rec.until <= now ? 1 : (rec.n ?? 0) + 1;
    loginFails.set(key, n >= LOGIN_MAX ? { n, until: now + LOGIN_LOCK_MS } : { n, until: 0 });
    if (loginFails.size > 5000) for (const [k, v] of loginFails) if (!v.until || v.until < now) loginFails.delete(k);
    const left = LOGIN_MAX - n;
    return bad(res, left > 0
      ? `نام کاربری یا رمز عبور اشتباه است. ${left.toLocaleString('fa-IR')} تلاش باقی مانده.`
      : 'تلاش‌های ناموفق زیاد بود. ۱۵ دقیقه صبر کنید.', 401);
  }
  loginFails.delete(key);
  const u = mapUser(user);
  res.json({ token: signToken(u), user: u });
});