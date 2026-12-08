"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import type { MeResponse, Winner } from "@/lib/types";
import { GearIcon, GoogleIcon, LogoutIcon, TrophyIcon } from "@/components/icons";

const STAR_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [38, 42],
    [62, 58],
  ],
  3: [
    [50, 33],
    [36, 63],
    [64, 63],
  ],
  4: [
    [35, 35],
    [65, 35],
    [35, 65],
    [65, 65],
  ],
  5: [
    [35, 34],
    [65, 34],
    [50, 50],
    [35, 66],
    [65, 66],
  ],
  6: [
    [35, 32],
    [65, 32],
    [34, 51],
    [66, 51],
    [38, 70],
    [62, 70],
  ],
  7: [
    [50, 28],
    [33, 38],
    [67, 38],
    [27, 57],
    [73, 57],
    [41, 70],
    [59, 70],
  ],
};

type BallLayout = {
  x: string;
  y: string;
  size: string;
  dur: string;
  delay: string;
  dx: string;
  dy: string;
  rot: string;
  stars: number;
};

function buildBalls(count: number): BallLayout[] {
  const total = Math.min(100, Math.max(1, Math.round(count) || 24));

  if (total === 1) {
    return [
      {
        x: "50%",
        y: "50%",
        size: "84px",
        dur: "8s",
        delay: "0s",
        dx: "10px",
        dy: "-14px",
        rot: "0deg",
        stars: 4,
      },
    ];
  }

  const cols = Math.max(2, Math.ceil(Math.sqrt(total * 1.55)));
  const rows = Math.max(2, Math.ceil(total / cols));
  const base = Math.min(80, Math.max(38, 96 - total * 1.05));

  return Array.from({ length: total }, (_, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const jitterX = Math.sin((index + 1) * 12.9898) * 1.7;
    const jitterY = Math.cos((index + 1) * 7.233) * 1.9;

    return {
      x: `${6 + ((col + 0.5) / cols) * 88 + jitterX}%`,
      y: `${13 + ((row + 0.5) / rows) * 71 + jitterY}%`,
      size: `${Math.round(base + (((index * 13) % 15) - 7))}px`,
      dur: `${7.5 + (index % 5) * 1.25}s`,
      delay: `${-((index * 0.83) % 6.5)}s`,
      dx: `${(index % 2 === 0 ? 1 : -1) * (8 + (index % 4) * 5)}px`,
      dy: `${-(10 + (index % 3) * 6)}px`,
      rot: `${((index * 23) % 32) - 16}deg`,
      stars: (index % 7) + 1,
    };
  });
}

type RevealState = {
  phase: "idle" | "flipping" | "done";
  prize: string | null;
  won: boolean;
};

const OAUTH_ERRORS: Record<string, string> = {
  google_not_configured:
    "ยังไม่ได้ตั้งค่า Google OAuth กรุณาใส่ GOOGLE_CLIENT_ID และ GOOGLE_CLIENT_SECRET ในไฟล์ .env",
  google_denied: "คุณยกเลิกการเข้าสู่ระบบด้วย Google",
  google_state: "เซสชันการเข้าสู่ระบบหมดอายุ กรุณาลองใหม่อีกครั้ง",
  google_token: "ไม่สามารถยืนยันตัวตนกับ Google ได้ กรุณาลองใหม่",
  google_profile: "ไม่สามารถดึงข้อมูลบัญชี Google ได้ กรุณาลองใหม่",
  google_email:
    "บัญชี Google นี้ยังไม่ได้รับการยืนยันอีเมล กรุณาตรวจสอบอีเมลในการตั้งค่า Google ของคุณและลองเข้าสู่ระบบอีกครั้ง",
  google_unknown: "เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบด้วย Google",
};

function initials(name: string) {
  return name.trim().slice(0, 1).toUpperCase() || "?";
}

function timeAgo(iso: string) {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return "";
  const diff = Math.max(0, Date.now() - time);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "เมื่อสักครู่";
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} วันที่แล้ว`;
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "เกิดข้อผิดพลาด กรุณาลองใหม่";
}

function BallStars({ count }: { count: number }) {
  const positions = STAR_POSITIONS[count] ?? STAR_POSITIONS[4];
  return (
    <span className="ball-stars" aria-hidden="true">
      {positions.map(([left, top], index) => (
        <i key={index} style={{ left: `${left}%`, top: `${top}%` }} />
      ))}
    </span>
  );
}

function BallMark({ stars = 4 }: { stars?: number }) {
  return (
    <span className="ball-mark" aria-hidden="true">
      <BallStars count={stars} />
    </span>
  );
}

export default function HomePage() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [winners, setWinners] = useState<Winner[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<RevealState | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(
    null,
  );
  const [devName, setDevName] = useState("");
  const [devEmail, setDevEmail] = useState("");
  const [devBusy, setDevBusy] = useState(false);

  const loadMe = useCallback(async () => {
    try {
      const response = await fetch("/api/me", { cache: "no-store" });
      if (!response.ok) throw new Error("โหลดข้อมูลไม่สำเร็จ");
      setMe((await response.json()) as MeResponse);
      setLoadError(null);
    } catch {
      setLoadError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    }
  }, []);

  const loadWinners = useCallback(async () => {
    try {
      const response = await fetch("/api/winners", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { winners: Winner[] };
      setWinners(data.winners);
    } catch {
      /* เงียบไว้แล้วค่อยลองใหม่รอบถัดไป */
    }
  }, []);

  useEffect(() => {
    void loadMe();
    void loadWinners();
  }, [loadMe, loadWinners]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadWinners();
    }, 12000);
    return () => window.clearInterval(timer);
  }, [loadWinners]);

  // อัปเดตจำนวนลูกบอล/สถานะรับสุ่มจากแอดมินโดยไม่ต้องรีเฟรช
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !busy && !reveal) {
        void loadMe();
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [busy, reveal, loadMe]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    if (code) {
      setToast({ text: OAUTH_ERRORS[code] ?? "เข้าสู่ระบบไม่สำเร็จ", error: true });
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleDraw = useCallback(async () => {
    if (!me?.user || me.draw || !me.drawOpen || busy) return;

    setBusy(true);
    setReveal({ phase: "idle", prize: null, won: false });

    try {
      const startedAt = Date.now();
      const response = await fetch("/api/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await response.json().catch(() => ({}))) as {
        result?: { id: number; prize: string | null; at: string };
        error?: string;
      };

      if (!response.ok || !data.result) {
        throw new Error(data.error || "ไม่สามารถสุ่มรางวัลได้");
      }

      const remainingWait = Math.max(0, 650 - (Date.now() - startedAt));
      if (remainingWait > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remainingWait));
      }

      const won = Boolean(data.result.prize);
      setReveal({ phase: "flipping", prize: data.result.prize, won });
      setMe((previous) =>
        previous
          ? {
              ...previous,
              draw: data.result!,
              remaining: won
                ? Math.max(0, previous.remaining - 1)
                : previous.remaining,
              winners: won ? previous.winners + 1 : previous.winners,
            }
          : previous,
      );
    } catch (error) {
      setReveal(null);
      setBusy(false);
      setToast({ text: errorMessage(error), error: true });
      void loadMe();
    }
  }, [me, busy, loadMe]);

  const handleFlipEnd = useCallback(() => {
    setReveal((current) =>
      current && current.phase === "flipping"
        ? { ...current, phase: "done" }
        : current,
    );
    setBusy(false);
    void loadMe();
    void loadWinners();
  }, [loadMe, loadWinners]);

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* ไม่เป็นไร เดี๋ยวรีเฟรชสถานะด้านล่าง */
    }
    setReveal(null);
    setMe((previous) =>
      previous ? { ...previous, user: null, draw: null } : previous,
    );
    await loadMe();
  }, [loadMe]);

  const handleDevLogin = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (devBusy) return;
      setDevBusy(true);
      try {
        const response = await fetch("/api/auth/dev", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: devName || undefined,
            email: devEmail || undefined,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!response.ok) throw new Error(data.error || "เข้าสู่ระบบไม่สำเร็จ");
        await loadMe();
        await loadWinners();
        setToast({ text: "เข้าสู่โหมดทดลองแล้ว กดลูกบอลเพื่อลุ้นได้เลย" });
      } catch (error) {
        setToast({ text: errorMessage(error), error: true });
      } finally {
        setDevBusy(false);
      }
    },
    [devBusy, devName, devEmail, loadMe, loadWinners],
  );

  const winnerCount = me?.winners ?? 0;
  const myDraw = me?.user ? me?.draw ?? null : null;
  const locked = Boolean(myDraw) || !(me?.drawOpen ?? true);

  if (loadError && !me) {
    return (
      <Shell>
        <div className="loading-screen">
          <p>{loadError}</p>
          <button className="btn btn-ghost" onClick={() => void loadMe()}>
            ลองอีกครั้ง
          </button>
        </div>
      </Shell>
    );
  }

  if (!me) {
    return (
      <Shell>
        <div className="loading-screen">
          <div className="spinner" />
          <p>กำลังโหลดระบบ...</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell user={me.user} onLogout={handleLogout} toast={toast}>
      {!me.user ? (
        <Landing
          me={me}
          devName={devName}
          devEmail={devEmail}
          devBusy={devBusy}
          onDevName={setDevName}
          onDevEmail={setDevEmail}
          onDevLogin={handleDevLogin}
        />
      ) : (
        <Game
          me={me}
          winners={winners}
          winnerCount={winnerCount}
          locked={locked}
          myDraw={myDraw}
          onDraw={handleDraw}
        />
      )}

      {reveal ? (
        <RevealOverlay
          reveal={reveal}
          onFlipEnd={handleFlipEnd}
          onClose={() => setReveal(null)}
        />
      ) : null}
    </Shell>
  );
}

/* ---------------- Shell ---------------- */

function Shell({
  children,
  user,
  onLogout,
  toast,
}: {
  children: React.ReactNode;
  user?: MeResponse["user"];
  onLogout?: () => void;
  toast?: { text: string; error?: boolean } | null;
}) {
  return (
    <>
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            <BallMark stars={4} />
          </span>
          <span className="brand-text">
            <strong>HR DRAGON BALL</strong>
            <small>ลูกบอลนำโชค</small>
          </span>
        </Link>

        <div className="topbar-actions">
          {user ? (
            <>
              <div className="user-chip">
                <span className="avatar">
                  {user.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.picture} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    initials(user.name)
                  )}
                </span>
                <span className="user-chip-name">{user.name}</span>
              </div>
              {onLogout ? (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={onLogout}
                  title="ออกจากระบบ"
                  aria-label="ออกจากระบบ"
                >
                  <LogoutIcon />
                </button>
              ) : null}
            </>
          ) : null}
          <Link
            className="icon-btn"
            href="/admin"
            title="แผงแอดมิน"
            aria-label="แผงแอดมิน"
          >
            <GearIcon />
          </Link>
        </div>
      </header>

      {children}

      {toast ? (
        <div className={`toast${toast.error ? " error" : ""}`} role="status">
          <span>{toast.text}</span>
        </div>
      ) : null}
    </>
  );
}

/* ---------------- Landing ---------------- */

function Landing({
  me,
  devName,
  devEmail,
  devBusy,
  onDevName,
  onDevEmail,
  onDevLogin,
}: {
  me: MeResponse;
  devName: string;
  devEmail: string;
  devBusy: boolean;
  onDevName: (value: string) => void;
  onDevEmail: (value: string) => void;
  onDevLogin: (event: React.FormEvent) => void;
}) {
  return (
    <main className="landing">
      <section>
        <div className="hero-ball-wrap" aria-hidden="true">
          <div className="hero-ball">
            <BallStars count={7} />
            <span className="hero-shine" />
          </div>
          <span className="spark s1" />
          <span className="spark s2" />
          <span className="spark s3" />
        </div>

        <span className="eyebrow">HR DRAGON BALL · กิจกรรมพิเศษ</span>
        <h1 className="hero-title">
          เปิดลูกบอลนำโชค
          <br />
          ลุ้นรับรางวัลของคุณ
        </h1>
        <p className="hero-sub">
          เข้าสู่ระบบด้วยบัญชี Gmail แล้วเลือกลูกบอลที่ลอยอยู่บนหน้าจอ
          เพียงหนึ่งครั้งต่อคน — ลูกบอลจะหมุนและพลิกให้เห็นว่าคุณได้รับอะไร
          แต่ถ้าไม่ได้รางวัล ลูกบอลจะแตก!
        </p>

        <ul className="hero-points">
          <li>
            <span className="dot" aria-hidden="true">
              ✓
            </span>
            <span>ลงชื่อด้วย Gmail เพื่อยืนยันสิทธิ์ 1 บัญชี ต่อ 1 ครั้ง</span>
          </li>
          <li>
            <span className="dot" aria-hidden="true">
              ✓
            </span>
            <span>กดลูกบอลใดก็ได้ ลูกบอลจะหมุนและพลิกเผยผลทันที</span>
          </li>
          <li>
            <span className="dot" aria-hidden="true">
              ✓
            </span>
            <span>
              ของรางวัลมีจำนวนจำกัด และจะถูกตัดออกจากสต็อกทันทีที่ถูกรางวัล
            </span>
          </li>
        </ul>

        <div className="prize-strip">
          {me.prizes.length > 0 ? (
            <>
              {me.prizes.slice(0, 6).map((prize, index) => (
                <span className="prize-chip" key={`${prize.name}-${index}`}>
                  <span aria-hidden="true">★</span>
                  {prize.name} <b>×{prize.remaining}</b>
                </span>
              ))}
              {me.prizes.length > 6 ? (
                <span className="prize-chip">+{me.prizes.length - 6} รางวัล</span>
              ) : null}
            </>
          ) : (
            <span className="prize-chip">ยังไม่มีของรางวัลในระบบ</span>
          )}
        </div>
      </section>

      <section className="login-card">
        <h2>เข้าสู่ระบบเพื่อรับสิทธิ์</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          ใช้บัญชี Gmail ของคุณเพียงครั้งเดียว เพื่อให้ระบบตรวจสอบสิทธิ์
          และบันทึกว่าคุณได้รับรางวัลอะไร
        </p>

        {me.googleEnabled ? (
          <a className="btn google-btn" href="/api/auth/google/start">
            <GoogleIcon />
            ดำเนินการต่อด้วย Google
          </a>
        ) : (
          <button className="btn google-btn" disabled type="button">
            <GoogleIcon />
            ยังไม่ได้ตั้งค่า Google OAuth
          </button>
        )}

        {!me.googleEnabled ? (
          <p className="hint">
            ตั้งค่า GOOGLE_CLIENT_ID และ GOOGLE_CLIENT_SECRET ในไฟล์ .env
            แล้วรีสตาร์ตเซิร์ฟเวอร์ เพื่อเปิดใช้การเข้าสู่ระบบด้วย Gmail
          </p>
        ) : null}

        {me.devLogin ? (
          <>
            <div className="divider">หรือ</div>
            <form className="dev-box" onSubmit={onDevLogin}>
              <p
                style={{
                  margin: "0 0 12px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#cfd8e7",
                }}
              >
                โหมดทดลอง (ไม่ใช้ Gmail)
              </p>
              <div className="field" style={{ marginBottom: 10 }}>
                <label htmlFor="dev-name">ชื่อที่แสดง</label>
                <input
                  id="dev-name"
                  className="input"
                  placeholder="เช่น สมชาย ใจดี"
                  value={devName}
                  maxLength={40}
                  onChange={(event) => onDevName(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="dev-email">
                  อีเมลจำลอง (เว้นว่างเพื่อสุ่มบัญชีใหม่)
                </label>
                <input
                  id="dev-email"
                  className="input"
                  type="email"
                  placeholder="tester@demo.local"
                  value={devEmail}
                  onChange={(event) => onDevEmail(event.target.value)}
                />
              </div>
              <button
                className="btn btn-ghost btn-block"
                style={{ marginTop: 14 }}
                type="submit"
                disabled={devBusy}
              >
                {devBusy ? "กำลังเข้าสู่ระบบ..." : "เข้าเล่นโหมดทดลอง"}
              </button>
              <p className="hint">
                ใช้สำหรับทดสอบระบบก่อนเปิดกิจกรรมจริง
                ข้อมูลจะถูกเก็บในฐานข้อมูลเดียวกับผู้เล่นจริง
              </p>
            </form>
          </>
        ) : null}

        <div
          className="pill-row"
          style={{ marginTop: 20, justifyContent: "center" }}
        >
          <span className="pill gold">
            คงเหลือ <b>{me.remaining}</b> ชิ้น
          </span>
          <span className="pill green">
            ผู้โชคดีแล้ว <b>{me.winners}</b> คน
          </span>
        </div>
      </section>
    </main>
  );
}

/* ---------------- Game ---------------- */

function Game({
  me,
  winners,
  winnerCount,
  locked,
  myDraw,
  onDraw,
}: {
  me: MeResponse;
  winners: Winner[];
  winnerCount: number;
  locked: boolean;
  myDraw: { id: number; prize: string | null; at: string } | null;
  onDraw: () => void;
}) {
  const balls = useMemo(() => buildBalls(me.ballCount), [me.ballCount]);

  return (
    <main className="game-wrap">
      <div className="game-head">
        <div>
          <h1 className="game-title">
            เลือก<span className="accent">ลูกบอลนำโชค</span>ของคุณ
          </h1>
          <p className="game-sub">
            {myDraw
              ? "คุณใช้สิทธิ์ในการสุ่มแล้ว ขอบคุณที่ร่วมสนุก"
              : me.drawOpen
                ? "กดลูกบอลที่ลอยอยู่ได้เลย — มีสิทธิ์เพียงหนึ่งครั้ง"
                : "แอดมินยังไม่เปิดรับการสุ่ม กรุณารอประกาศ"}
          </p>
        </div>
        <div className="pill-row">
          <span className="pill gold">
            ของรางวัลคงเหลือ <b>{me.remaining}</b> / {me.total} ชิ้น
          </span>
          <span className="pill green">
            ผู้โชคดี <b>{winnerCount}</b> คน
          </span>
          {myDraw ? (
            <span className="pill">ใช้สิทธิ์แล้ว</span>
          ) : (
            <span className="pill gold">สิทธิ์ของคุณพร้อม</span>
          )}
        </div>
      </div>

      <div className="game-grid">
        <section
          className={`stage${locked ? " is-locked" : ""}`}
          aria-label="พื้นที่ลูกบอลนำโชค"
        >
          <div className="stage-hud">
            <span className="hud-chip">
              <span className="live-dot" aria-hidden="true" />
              {me.drawOpen ? "เปิดรับการสุ่มอยู่" : "ปิดรับการสุ่ม"}
            </span>
            <span className="hud-chip">
              {me.ballCount} ลูก · {me.remaining} รางวัล
            </span>
          </div>

          {balls.map((ball, index) => (
            <div
              className="ball-slot"
              key={index}
              style={
                {
                  "--x": ball.x,
                  "--y": ball.y,
                  "--size": ball.size,
                  "--dur": ball.dur,
                  "--delay": ball.delay,
                  "--dx": ball.dx,
                  "--dy": ball.dy,
                  "--rot": ball.rot,
                } as CSSProperties
              }
            >
              <button
                type="button"
                className="ball-button"
                onClick={onDraw}
                disabled={locked}
                tabIndex={locked ? -1 : 0}
                aria-label={`เปิดลูกบอลนำโชคหมายเลข ${index + 1}`}
              >
                <span className="ball-face">
                  <BallStars count={ball.stars} />
                  <span className="ball-shine" aria-hidden="true" />
                </span>
              </button>
            </div>
          ))}

          {myDraw || !me.drawOpen ? (
            <div className="stage-center">
              <div className="stage-center-card">
                {myDraw ? (
                  <>
                    <div className="tiny-label">ผลการสุ่มของคุณ</div>
                    {myDraw.prize ? null : (
                      <span className="broken-preview">
                        <BrokenBall open />
                      </span>
                    )}
                    <h3>
                      {myDraw.prize ? "ยินดีด้วย!" : "ลูกบอลแตก"}
                    </h3>
                    <div className={`my-prize${myDraw.prize ? "" : " lost"}`}>
                      {myDraw.prize ? (
                        <>
                          <TrophyIcon /> {myDraw.prize}
                        </>
                      ) : (
                        "ไม่ได้รางวัล"
                      )}
                    </div>
                    <p>
                      สิทธิ์ของคุณถูกใช้แล้วเมื่อ {timeAgo(myDraw.at)}
                      <br />
                      ติดตามรายชื่อผู้โชคดีได้ที่ด้านข้าง
                    </p>
                  </>
                ) : (
                  <>
                    <div className="tiny-label">ยังไม่เปิดให้เล่น</div>
                    <h3>รอสักครู่...</h3>
                    <p>
                      แอดมินยังไม่เปิดรับการสุ่ม
                      <br />
                      กรุณารอประกาศจากทีมงานอีกครั้ง
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </section>

        <aside className="side">
          <section className="card">
            <div className="card-head">
              <h2>
                <TrophyIcon /> ของรางวัลในระบบ
              </h2>
              <span className="count">{me.remaining} ชิ้น</span>
            </div>
            {me.prizes.length > 0 ? (
              <div className="legend">
                {me.prizes.map((prize, index) => (
                  <div className="legend-row" key={`${prize.name}-${index}`}>
                    <span className="num" aria-hidden="true">
                      ★
                    </span>
                    <span style={{ flex: 1 }}>{prize.name}</span>
                    <b className="gold-text">×{prize.remaining}</b>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">
                ยังไม่มีของรางวัลในระบบ
                <br />
                แอดมินสามารถเพิ่มรางวัลได้ที่แผงควบคุม
              </div>
            )}
          </section>

          <section className="card" id="winners">
            <div className="card-head">
              <h2>
                <TrophyIcon /> ผู้โชคดี
              </h2>
              <span className="count">{winnerCount} คน</span>
            </div>
            {winners.length > 0 ? (
              <div className="winners-list">
                {winners.map((winner) => (
                  <div className="winner-row" key={winner.id}>
                    <span className="avatar">{initials(winner.name)}</span>
                    <div className="winner-main">
                      <div className="winner-name">
                        {winner.name}
                        {myDraw && winner.id === myDraw.id ? (
                          <span className="gold-text"> (คุณ)</span>
                        ) : null}
                      </div>
                      <div className="winner-meta">
                        {winner.email} · {timeAgo(winner.at)}
                      </div>
                    </div>
                    <span
                      className={`prize-pill${winner.prize ? "" : " none"}`}
                      title={winner.prize ?? "ไม่ได้รางวัล"}
                    >
                      {winner.prize ?? "ไม่ได้รางวัล"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">
                ยังไม่มีผู้โชคดี
                <br />
                มาเป็นคนแรกกันเลย!
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h3>วิธีเล่น</h3>
            </div>
            <div className="legend">
              <div className="legend-row">
                <span className="num">1</span>
                <span>เข้าสู่ระบบด้วยบัญชี Gmail เพื่อยืนยันสิทธิ์</span>
              </div>
              <div className="legend-row">
                <span className="num">2</span>
                <span>กดลูกบอลที่ลอยอยู่หนึ่งครั้ง ลูกบอลจะหมุนและพลิก</span>
              </div>
              <div className="legend-row">
                <span className="num">3</span>
                <span>ถ้าได้รางวัล ของจะถูกตัดจากสต็อกและขึ้นชื่อคุณทันที</span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}

/* ---------------- Reveal ---------------- */

function RevealOverlay({
  reveal,
  onFlipEnd,
  onClose,
}: {
  reveal: RevealState;
  onFlipEnd: () => void;
  onClose: () => void;
}) {
  const done = reveal.phase === "done";

  return (
    <div
      className="reveal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="ผลการเปิดลูกบอล"
    >
      {reveal.won && done ? <Confetti /> : null}

      <div className="reveal-card">
        <p className="reveal-eyebrow">
          {done ? "ผลการเปิดลูกบอล" : "กำลังเปิดลูกบอลนำโชค"}
        </p>

        <div className="flip-scene">
          <div
            className={`flip-ball ${
              reveal.phase === "flipping"
                ? "flipping"
                : reveal.phase === "idle"
                  ? "ready"
                  : ""
            }`}
            onAnimationEnd={(event) => {
              if (event.animationName === "flipBall") onFlipEnd();
            }}
          >
            <div className="flip-face flip-front">
              <BallStars count={4} />
              <span className="ball-shine" aria-hidden="true" />
            </div>
            <div className={`flip-face flip-back ${reveal.won ? "won" : "lost"}`}>
              {reveal.won ? (
                <>
                  <span className="back-icon" aria-hidden="true">
                    🎁
                  </span>
                  <span className="back-name">{reveal.prize}</span>
                </>
              ) : (
                <BrokenBall open={done} />
              )}
            </div>
          </div>
        </div>

        <div className="reveal-copy" aria-live="polite">
          {!done ? (
            <div className="reveal-loading">
              <span className="spinner sm" aria-hidden="true" />
              <span>กำลังหมุนลูกบอล...</span>
            </div>
          ) : reveal.won ? (
            <>
              <p className="reveal-kicker">ยินดีด้วย! คุณได้รับ</p>
              <p className="reveal-prize">{reveal.prize}</p>
            </>
          ) : (
            <>
              <p className="reveal-kicker">ลูกบอลแตก</p>
              <p className="reveal-prize lost">ครั้งนี้ยังไม่ได้รับรางวัล</p>
              <p className="tiny" style={{ marginTop: 10 }}>
                ขอบคุณที่ร่วมสนุกกับเรา
              </p>
            </>
          )}
        </div>

        <div className="reveal-actions">
          {done ? (
            <button type="button" className="btn btn-gold" onClick={onClose}>
              รับทราบ
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

const SHARDS = [
  { sx: 16, sy: 60, tx: -70, ty: 70, tr: -180, sd: "0s" },
  { sx: 78, sy: 62, tx: 80, ty: 80, tr: 200, sd: "0.04s" },
  { sx: 40, sy: 78, tx: -50, ty: 110, tr: -120, sd: "0.02s" },
  { sx: 62, sy: 78, tx: 60, ty: 120, tr: 160, sd: "0.06s" },
  { sx: 28, sy: 34, tx: -80, ty: -30, tr: -220, sd: "0.01s" },
  { sx: 72, sy: 32, tx: 90, ty: -20, tr: 240, sd: "0.05s" },
];

function BrokenBall({ open = false }: { open?: boolean }) {
  return (
    <span className={`broken-ball${open ? " open" : ""}`} aria-hidden="true">
      <span className="half left">
        <BallStars count={3} />
      </span>
      <span className="half right">
        <BallStars count={2} />
      </span>
      {SHARDS.map((shard, index) => (
        <span
          key={index}
          className="shard"
          style={
            {
              "--sx": `${shard.sx}%`,
              "--sy": `${shard.sy}%`,
              "--tx": `${shard.tx}%`,
              "--ty": `${shard.ty}%`,
              "--tr": `${shard.tr}deg`,
              "--sd": shard.sd,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

function Confetti() {
  const pieces = useMemo(() => {
    const colors = ["#ffcf4d", "#ff9a1f", "#ff5a4a", "#45d6a2", "#ffffff", "#7fb2ff"];
    return Array.from({ length: 70 }, (_, index) => ({
      x: `${Math.random() * 100}%`,
      color: colors[index % colors.length],
      duration: `${2.6 + Math.random() * 2.2}s`,
      delay: `${Math.random() * 0.7}s`,
      sway: `${(Math.random() - 0.5) * 200}px`,
      spin: `${360 + Math.random() * 900}deg`,
    }));
  }, []);

  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((piece, index) => (
        <i
          key={index}
          style={
            {
              "--x": piece.x,
              "--c": piece.color,
              "--d": piece.duration,
              "--delay": piece.delay,
              "--sway": piece.sway,
              "--spin": piece.spin,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
