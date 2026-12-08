"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { AdminDraw, AdminPrize, AdminState } from "@/lib/types";
import { GearIcon, GoogleIcon, LogoutIcon, TrophyIcon } from "@/components/icons";

type Editable = {
  id: number;
  name: string;
  total: string;
  remaining: string;
};

function formatDate(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "-";
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function AdminPage() {
  const [state, setState] = useState<AdminState | null>(null);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [busy, setBusy] = useState(false);

  const [addName, setAddName] = useState("");
  const [addTotal, setAddTotal] = useState("1");

  const [editing, setEditing] = useState<Editable | null>(null);
  const [query, setQuery] = useState("");
  const [ballDraft, setBallDraft] = useState("24");
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(
    null,
  );

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/state", { cache: "no-store" });
      if (response.status === 401) {
        setState(null);
        return;
      }
      if (!response.ok) throw new Error("โหลดข้อมูลไม่สำเร็จ");
      const data = (await response.json()) as AdminState;
      setState(data);
      setBallDraft(String(data.ballCount));
    } catch {
      setToast({ text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้", error: true });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { googleEnabled?: boolean } | null) => {
        if (!cancelled && data) setGoogleEnabled(Boolean(data.googleEnabled));
      })
      .catch(() => {
        /* ใช้เฉพาะปุ่มล็อกอิน Google ไม่ใช่ข้อมูลสำคัญ */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const call = useCallback(
    async (
      url: string,
      method: "POST" | "PATCH" | "DELETE",
      body?: unknown,
    ): Promise<AdminState | null> => {
      setBusy(true);
      try {
        const response = await fetch(url, {
          method,
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        const data = (await response.json().catch(() => ({}))) as
          | AdminState
          | { error?: string };

        if (response.status === 401) {
          setState(null);
          throw new Error("เซสชันแอดมินหมดอายุ กรุณาเข้าสู่ระบบใหม่");
        }
        if (!response.ok) {
          throw new Error(
            ("error" in data && data.error) || "ทำรายการไม่สำเร็จ",
          );
        }

        const next = data as AdminState;
        setState(next);
        return next;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const handleLogin = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      if (loginBusy) return;
      setLoginBusy(true);
      try {
        const response = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!response.ok) {
          throw new Error(data.error || "เข้าสู่ระบบไม่สำเร็จ");
        }
        setPassword("");
        await load();
      } catch (error) {
        setToast({
          text: error instanceof Error ? error.message : "เข้าสู่ระบบไม่สำเร็จ",
          error: true,
        });
      } finally {
        setLoginBusy(false);
      }
    },
    [loginBusy, password, load],
  );

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    setState(null);
  }, []);

  const handleAddPrize = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      if (busy) return;
      const total = Number(addTotal);
      if (!addName.trim()) {
        setToast({ text: "กรุณากรอกชื่อรางวัล", error: true });
        return;
      }
      if (!Number.isInteger(total) || total < 1) {
        setToast({ text: "จำนวนรางวัลต้องเป็นจำนวนเต็มอย่างน้อย 1", error: true });
        return;
      }
      try {
        await call("/api/admin/prizes", "POST", {
          name: addName,
          total,
        });
        setAddName("");
        setAddTotal("1");
        setToast({ text: "เพิ่มของรางวัลเรียบร้อย" });
      } catch (error) {
        setToast({
          text: error instanceof Error ? error.message : "เพิ่มรางวัลไม่สำเร็จ",
          error: true,
        });
      }
    },
    [busy, addName, addTotal, call],
  );

  const handleSaveEdit = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      if (!editing || busy) return;
      const total = Number(editing.total);
      const remaining = Number(editing.remaining);
      if (!editing.name.trim()) {
        setToast({ text: "กรุณากรอกชื่อรางวัล", error: true });
        return;
      }
      if (!Number.isInteger(total) || total < 1) {
        setToast({ text: "จำนวนทั้งหมดต้องเป็นจำนวนเต็มอย่างน้อย 1", error: true });
        return;
      }
      if (!Number.isInteger(remaining) || remaining < 0 || remaining > total) {
        setToast({ text: "จำนวนคงเหลือต้องอยู่ระหว่าง 0 ถึงจำนวนทั้งหมด", error: true });
        return;
      }
      try {
        await call(`/api/admin/prizes/${editing.id}`, "PATCH", {
          name: editing.name,
          total,
          remaining,
        });
        setEditing(null);
        setToast({ text: "บันทึกการแก้ไขแล้ว" });
      } catch (error) {
        setToast({
          text: error instanceof Error ? error.message : "บันทึกไม่สำเร็จ",
          error: true,
        });
      }
    },
    [editing, busy, call],
  );

  const adjustRemaining = useCallback(
    async (prize: AdminPrize, delta: number) => {
      if (busy) return;
      const next = Math.min(prize.total, Math.max(0, prize.remaining + delta));
      if (next === prize.remaining) return;
      try {
        await call(`/api/admin/prizes/${prize.id}`, "PATCH", {
          remaining: next,
        });
      } catch (error) {
        setToast({
          text: error instanceof Error ? error.message : "ปรับจำนวนไม่สำเร็จ",
          error: true,
        });
      }
    },
    [busy, call],
  );

  const removePrize = useCallback(
    async (prize: AdminPrize) => {
      if (busy) return;
      if (
        !window.confirm(
          `ลบรางวัล "${prize.name}" ออกจากระบบ?\n\nรายชื่อผู้โชคดีที่เคยได้รางวัลนี้จะยังคงอยู่`,
        )
      ) {
        return;
      }
      try {
        await call(`/api/admin/prizes/${prize.id}`, "DELETE");
        setToast({ text: `ลบรางวัล "${prize.name}" แล้ว` });
      } catch (error) {
        setToast({
          text: error instanceof Error ? error.message : "ลบรางวัลไม่สำเร็จ",
          error: true,
        });
      }
    },
    [busy, call],
  );

  const toggleOpen = useCallback(async () => {
    if (!state || busy) return;
    try {
      await call("/api/admin/settings", "POST", {
        drawOpen: !state.drawOpen,
      });
      setToast({
        text: state.drawOpen ? "ปิดรับการสุ่มแล้ว" : "เปิดรับการสุ่มแล้ว",
      });
    } catch (error) {
      setToast({
        text: error instanceof Error ? error.message : "เปลี่ยนสถานะไม่สำเร็จ",
        error: true,
      });
    }
  }, [state, busy, call]);

  const saveBallCount = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      if (busy) return;
      const count = Number(ballDraft);
      if (!Number.isInteger(count) || count < 1 || count > 100) {
        setToast({
          text: "จำนวนลูกบอลต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 100",
          error: true,
        });
        return;
      }
      try {
        await call("/api/admin/settings", "POST", { ballCount: count });
        setToast({ text: `ตั้งจำนวนลูกบอลเป็น ${count} ลูกแล้ว` });
      } catch (error) {
        setToast({
          text: error instanceof Error ? error.message : "บันทึกจำนวนลูกบอลไม่สำเร็จ",
          error: true,
        });
      }
    },
    [busy, ballDraft, call],
  );

  const removeDraw = useCallback(
    async (draw: AdminDraw) => {
      if (busy) return;
      if (
        !window.confirm(
          `คืนสิทธิ์ให้ "${draw.username}"?\n\nผลการสุ่มจะถูกลบ และรางวัล (ถ้ามี) จะถูกคืนเข้าสต็อก`,
        )
      ) {
        return;
      }
      try {
        await call(`/api/admin/draws/${draw.id}`, "DELETE");
        setToast({ text: `คืนสิทธิ์ให้ ${draw.username} แล้ว` });
      } catch (error) {
        setToast({
          text: error instanceof Error ? error.message : "คืนสิทธิ์ไม่สำเร็จ",
          error: true,
        });
      }
    },
    [busy, call],
  );

  const reset = useCallback(
    async (mode: "draws" | "all") => {
      if (busy) return;
      const message =
        mode === "draws"
          ? "ยืนยันการรีเซ็ต?\n\nระบบจะลบผลการสุ่มทั้งหมด คืนสต็อกรางวัล และให้ผู้เล่นทุกคนมีสิทธิ์ใหม่"
          : "ยืนยันล้างกิจกรรมทั้งหมด?\n\nผลการสุ่มและรายการของรางวัลทั้งหมดจะถูกลบถาวร";
      if (!window.confirm(message)) return;
      try {
        await call("/api/admin/reset", "POST", { mode });
        setToast({ text: "รีเซ็ตกิจกรรมเรียบร้อย" });
      } catch (error) {
        setToast({
          text: error instanceof Error ? error.message : "รีเซ็ตไม่สำเร็จ",
          error: true,
        });
      }
    },
    [busy, call],
  );

  const filteredDraws = useMemo(() => {
    if (!state) return [];
    const keyword = query.trim().toLowerCase();
    if (!keyword) return state.draws;
    return state.draws.filter(
      (draw) =>
        draw.username.toLowerCase().includes(keyword) ||
        draw.email.toLowerCase().includes(keyword) ||
        (draw.prize ?? "").toLowerCase().includes(keyword),
    );
  }, [state, query]);

  return (
    <>
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            <span className="ball-mark">
              <span className="ball-stars">
                <i style={{ left: "35%", top: "35%" }} />
                <i style={{ left: "65%", top: "35%" }} />
                <i style={{ left: "35%", top: "65%" }} />
                <i style={{ left: "65%", top: "65%" }} />
              </span>
            </span>
          </span>
          <span className="brand-text">
            <strong>HR DRAGON BALL</strong>
            <small>Admin Console</small>
          </span>
        </Link>
        <div className="topbar-actions">
          <Link className="btn btn-ghost btn-sm" href="/">
            กลับหน้าผู้เล่น
          </Link>
          {state ? (
            <button
              type="button"
              className="icon-btn"
              onClick={() => void handleLogout()}
              title="ออกจากระบบแอดมิน"
              aria-label="ออกจากระบบแอดมิน"
            >
              <LogoutIcon />
            </button>
          ) : null}
        </div>
      </header>

      {checking ? (
        <div className="loading-screen">
          <div className="spinner" />
          <p>กำลังตรวจสอบเซสชัน...</p>
        </div>
      ) : !state ? (
        <main className="login-wrap">
          <form className="login-card-narrow" onSubmit={handleLogin}>
            <span className="eyebrow">
              <GearIcon size={13} /> Admin
            </span>
            <h1>แผงควบคุมแอดมิน</h1>
            <p className="muted" style={{ margin: "0 0 20px" }}>
              เข้าสู่ระบบด้วยบัญชี Google ของแอดมิน หรือใช้รหัสผ่านสำรอง
            </p>

            {googleEnabled ? (
              <>
                <a
                  className="btn google-btn btn-block"
                  href="/api/auth/google/start?next=/admin"
                >
                  <GoogleIcon />
                  เข้าสู่ระบบด้วย Google (แอดมิน)
                </a>
                <div className="divider">หรือใช้รหัสผ่าน</div>
              </>
            ) : null}

            <div className="field">
              <label htmlFor="admin-password">รหัสผ่านแอดมิน</label>
              <input
                id="admin-password"
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                autoFocus
              />
            </div>

            <button
              className="btn btn-gold btn-block"
              style={{ marginTop: 16 }}
              type="submit"
              disabled={loginBusy}
            >
              {loginBusy ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
            </button>

            <p className="hint">
              บัญชี Google ที่มีสิทธิ์แอดมินกำหนดได้ที่ ADMIN_EMAILS
              (ค่าเริ่มต้น pongka@kku.ac.th) — รหัสผ่านสำรองตั้งที่ ADMIN_PASSWORD
            </p>
          </form>
        </main>
      ) : (
        <main className="admin-wrap">
          <div className="admin-head">
            <div>
              <h1>ภาพรวมกิจกรรม</h1>
              <p>จัดการของรางวัล ตรวจสอบผู้โชคดี และควบคุมการรับสิทธิ์</p>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={state.drawOpen}
                onChange={() => void toggleOpen()}
                disabled={busy}
              />
              <span className="track" aria-hidden="true" />
              <span>{state.drawOpen ? "เปิดรับการสุ่ม" : "ปิดรับการสุ่ม"}</span>
            </label>
          </div>

          <div
            className={`status-banner${state.drawOpen ? "" : " off"}`}
            style={{ marginBottom: 18 }}
          >
            <span className="live-dot" aria-hidden="true" />
            {state.drawOpen
              ? "ผู้เล่นสามารถกดลูกบอลเพื่อใช้สิทธิ์ได้อยู่"
              : "ปิดรับการสุ่มอยู่ — ผู้เล่นจะยังกดลูกบอลไม่ได้"}
          </div>

          <section className="card settings-card">
            <div className="card-body settings-row">
              <div>
                <h2>จำนวนลูกบอลบนหน้าจอ</h2>
                <p className="muted">
                  กำหนดจำนวนลูกบอลที่ลอยอยู่ให้ผู้เล่นเห็น (1–100 ลูก)
                  มีผลกับผู้เล่นทุกคนทันที
                </p>
              </div>
              <form className="settings-form" onSubmit={saveBallCount}>
                <div className="field">
                  <label htmlFor="ball-count">จำนวนลูกบอล</label>
                  <input
                    id="ball-count"
                    className="input"
                    type="number"
                    min={1}
                    max={100}
                    value={ballDraft}
                    onChange={(event) => setBallDraft(event.target.value)}
                  />
                </div>
                <button className="btn btn-gold" type="submit" disabled={busy}>
                  บันทึก
                </button>
              </form>
            </div>
          </section>

          <div className="stat-grid">
            <div className="stat">
              <div className="stat-label">
                <TrophyIcon size={14} /> ของรางวัลคงเหลือ
              </div>
              <div className="stat-value">
                {state.stats.prizeRemaining}
                <small>/ {state.stats.prizeTotal} ชิ้น</small>
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">ผู้ใช้สิทธิ์แล้ว</div>
              <div className="stat-value">
                {state.stats.players}
                <small>คน</small>
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">ผู้ได้รับรางวัล</div>
              <div className="stat-value">
                {state.stats.winners}
                <small>คน</small>
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">ประเภทของรางวัล</div>
              <div className="stat-value">
                {state.stats.prizeKinds}
                <small>รายการ</small>
              </div>
            </div>
          </div>

          <div className="admin-grid">
            <section className="card">
              <div className="card-head">
                <h2>
                  <TrophyIcon /> ของรางวัล
                </h2>
                <span className="count">{state.prizes.length} รายการ</span>
              </div>
              <div className="card-body">
                <form className="form-row" onSubmit={handleAddPrize}>
                  <div className="field">
                    <label htmlFor="prize-name">ชื่อของรางวัล</label>
                    <input
                      id="prize-name"
                      className="input"
                      value={addName}
                      onChange={(event) => setAddName(event.target.value)}
                      placeholder="เช่น บัตรของขวัญ 500 บาท"
                      maxLength={80}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="prize-total">จำนวน</label>
                    <input
                      id="prize-total"
                      className="input"
                      type="number"
                      min={1}
                      max={100000}
                      value={addTotal}
                      onChange={(event) => setAddTotal(event.target.value)}
                    />
                  </div>
                  <button
                    className="btn btn-gold"
                    type="submit"
                    disabled={busy}
                  >
                    + เพิ่มรางวัล
                  </button>
                </form>
              </div>

              {state.prizes.length > 0 ? (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>รางวัล</th>
                        <th>คงเหลือ</th>
                        <th>สัดส่วน</th>
                        <th style={{ textAlign: "right" }}>จัดการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {state.prizes.map((prize) => {
                        const percent =
                          prize.total > 0
                            ? Math.round((prize.remaining / prize.total) * 100)
                            : 0;
                        return (
                          <tr key={prize.id}>
                            <td>
                              <div className="cell-strong">{prize.name}</div>
                              <span className="cell-sub">
                                เพิ่มเมื่อ {formatDate(prize.createdAt)}
                              </span>
                            </td>
                            <td>
                              <div className={`qty${prize.remaining === 0 ? " dim" : ""}`}>
                                <b>{prize.remaining}</b> / {prize.total}
                              </div>
                              <div
                                className={`bar${prize.remaining === 0 ? " empty" : ""}`}
                              >
                                <i style={{ width: `${percent}%` }} />
                              </div>
                            </td>
                            <td className="muted" style={{ whiteSpace: "nowrap" }}>
                              {percent}%
                            </td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="mini-btn"
                                  onClick={() => void adjustRemaining(prize, 1)}
                                  disabled={busy || prize.remaining >= prize.total}
                                  title="เพิ่มสต็อก 1 ชิ้น"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  className="mini-btn"
                                  onClick={() => void adjustRemaining(prize, -1)}
                                  disabled={busy || prize.remaining <= 0}
                                  title="ลดสต็อก 1 ชิ้น"
                                >
                                  −1
                                </button>
                                <button
                                  type="button"
                                  className="mini-btn"
                                  onClick={() =>
                                    setEditing({
                                      id: prize.id,
                                      name: prize.name,
                                      total: String(prize.total),
                                      remaining: String(prize.remaining),
                                    })
                                  }
                                  disabled={busy}
                                >
                                  แก้ไข
                                </button>
                                <button
                                  type="button"
                                  className="mini-btn danger"
                                  onClick={() => void removePrize(prize)}
                                  disabled={busy}
                                >
                                  ลบ
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty">
                  ยังไม่มีของรางวัล — เพิ่มรายการแรกด้านบนได้เลย
                </div>
              )}
            </section>

            <section className="card">
              <div className="card-head">
                <h2>
                  <TrophyIcon /> ผู้โชคดี
                </h2>
                <span className="count">{state.draws.length} สิทธิ์</span>
              </div>
              <div className="card-body" style={{ paddingBottom: 10 }}>
                <input
                  className="input"
                  placeholder="ค้นหาชื่อ อีเมล หรือรางวัล..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>

              {filteredDraws.length > 0 ? (
                <div className="table-wrap" style={{ maxHeight: 520, overflowY: "auto" }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>ผู้เล่น</th>
                        <th>รางวัล</th>
                        <th>เวลา</th>
                        <th style={{ textAlign: "right" }}>จัดการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDraws.map((draw) => (
                        <tr key={draw.id}>
                          <td>
                            <div className="cell-strong">{draw.username}</div>
                            <span className="cell-sub">{draw.email}</span>
                          </td>
                          <td>
                            <span
                              className={`prize-pill${draw.prize ? "" : " none"}`}
                            >
                              {draw.prize ?? "ไม่ได้รางวัล"}
                            </span>
                          </td>
                          <td
                            className="muted"
                            style={{ whiteSpace: "nowrap", fontSize: 12 }}
                          >
                            {formatDate(draw.at)}
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="mini-btn danger"
                                onClick={() => void removeDraw(draw)}
                                disabled={busy}
                                title="ลบผลและคืนสิทธิ์"
                              >
                                คืนสิทธิ์
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty">
                  {state.draws.length === 0
                    ? "ยังไม่มีผู้ใช้สิทธิ์"
                    : "ไม่พบรายการที่ค้นหา"}
                </div>
              )}
            </section>
          </div>

          <section className="card danger-zone">
            <div className="card-head">
              <h2>โซนอันตราย</h2>
            </div>
            <div className="card-body">
              <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
                การรีเซ็ตจะไม่สามารถย้อนกลับได้ — ใช้เมื่อจบรอบกิจกรรมแล้วเท่านั้น
              </p>
              <div className="danger-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void reset("draws")}
                  disabled={busy}
                >
                  รีเซ็ตผลและคืนสต็อก
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void reset("all")}
                  disabled={busy}
                >
                  ล้างกิจกรรมทั้งหมด
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {editing ? (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !busy) setEditing(null);
          }}
        >
          <form className="modal" onSubmit={handleSaveEdit}>
            <h3>แก้ไขของรางวัล</h3>
            <div className="field">
              <label htmlFor="edit-name">ชื่อรางวัล</label>
              <input
                id="edit-name"
                className="input"
                value={editing.name}
                maxLength={80}
                onChange={(event) =>
                  setEditing({ ...editing, name: event.target.value })
                }
                autoFocus
              />
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                marginTop: 12,
              }}
            >
              <div className="field">
                <label htmlFor="edit-total">จำนวนทั้งหมด</label>
                <input
                  id="edit-total"
                  className="input"
                  type="number"
                  min={1}
                  max={100000}
                  value={editing.total}
                  onChange={(event) =>
                    setEditing({ ...editing, total: event.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="edit-remaining">คงเหลือ</label>
                <input
                  id="edit-remaining"
                  className="input"
                  type="number"
                  min={0}
                  max={100000}
                  value={editing.remaining}
                  onChange={(event) =>
                    setEditing({ ...editing, remaining: event.target.value })
                  }
                />
              </div>
            </div>
            <p className="hint">
              หากเพิ่มจำนวนทั้งหมด ระบบจะไม่เพิ่มจำนวนคงเหลือให้อัตโนมัติ
              กรุณาตั้งค่าคงเหลือตามต้องการ
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setEditing(null)}
                disabled={busy}
              >
                ยกเลิก
              </button>
              <button type="submit" className="btn btn-gold" disabled={busy}>
                {busy ? "กำลังบันทึก..." : "บันทึก"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {toast ? (
        <div className={`toast${toast.error ? " error" : ""}`} role="status">
          <span>{toast.text}</span>
        </div>
      ) : null}
    </>
  );
}
