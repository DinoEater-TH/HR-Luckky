import { randomInt } from "node:crypto";
import { db, type DrawRow, type PrizeRow, type UserRow } from "./db";
import { ApiError } from "./http";

export const MAX_PRIZE_NAME = 80;
export const MAX_PRIZE_QTY = 100000;
export const MIN_BALLS = 1;
export const MAX_BALLS = 100;

export function unsign(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function maskEmail(email: string) {
  const at = email.indexOf("@");
  if (at <= 0) return email;
  const name = email.slice(0, at);
  const domain = email.slice(at + 1);
  const visible = name.slice(0, Math.min(3, Math.max(1, name.length - 1)));
  return `${visible}***@${domain}`;
}

export function upsertUser(input: {
  sub: string;
  email: string;
  name: string;
  picture: string | null;
}): UserRow {
  db.prepare(
    `INSERT INTO users(sub, email, name, picture, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(sub) DO UPDATE SET
       email = excluded.email,
       name = excluded.name,
       picture = excluded.picture`,
  ).run(
    input.sub,
    input.email,
    input.name,
    input.picture,
    new Date().toISOString(),
  );

  const user = db
    .prepare("SELECT * FROM users WHERE sub = ?")
    .get(input.sub) as UserRow | undefined;
  if (!user) throw new ApiError(500, "ไม่สามารถสร้างบัญชีผู้เล่นได้");
  return user;
}

export function isDrawOpen(): boolean {
  const row = db
    .prepare("SELECT value FROM settings WHERE key = 'draw_open'")
    .get() as { value: string } | undefined;
  return row?.value === "1";
}

export function setDrawOpen(open: boolean) {
  db.prepare(
    `INSERT INTO settings(key, value) VALUES ('draw_open', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(open ? "1" : "0");
}

export function getBallCount(): number {
  const row = db
    .prepare("SELECT value FROM settings WHERE key = 'ball_count'")
    .get() as { value: string } | undefined;
  const parsed = Number(row?.value);
  if (!Number.isInteger(parsed) || parsed < MIN_BALLS || parsed > MAX_BALLS) {
    return 24;
  }
  return parsed;
}

export function setBallCount(count: number) {
  const value = Math.round(count);
  if (!Number.isInteger(value) || value < MIN_BALLS || value > MAX_BALLS) {
    throw new ApiError(
      400,
      `จำนวนลูกบอลต้องอยู่ระหว่าง ${MIN_BALLS} ถึง ${MAX_BALLS} ลูก`,
    );
  }
  db.prepare(
    `INSERT INTO settings(key, value) VALUES ('ball_count', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(String(value));
}

export function getPublicPrizes() {
  return db
    .prepare(
      `SELECT name, remaining FROM prizes
       WHERE remaining > 0 ORDER BY position ASC, id ASC`,
    )
    .all() as { name: string; remaining: number }[];
}

export function getDrawForUser(userId: number) {
  return db
    .prepare(
      `SELECT id, prize_name AS prize, created_at AS at
       FROM draws WHERE user_id = ?`,
    )
    .get(userId) as { id: number; prize: string | null; at: string } | undefined;
}

export type DrawOutcome = {
  draw: { id: number; prize: string | null; at: string };
  already: boolean;
};

/**
 * สุ่มรางวัลให้ผู้เล่นหนึ่งครั้งแบบ atomic
 * - ถ้าผู้เล่นเคยสุ่มแล้ว จะคืนผลเดิม (สิทธิ์ 1 ครั้งต่อคน)
 * - ความน่าจะเป็นอิงตามจำนวนชิ้นคงเหลือของแต่ละรางวัล
 * - ถ้าของรางวัลหมด จะได้ผล "ไม่ได้รับรางวัล"
 */
export function performDraw(userId: number): DrawOutcome {
  db.exec("BEGIN IMMEDIATE");
  try {
    const existing = getDrawForUser(userId);
    if (existing) {
      db.exec("COMMIT");
      return { draw: existing, already: true };
    }

    if (!isDrawOpen()) {
      throw new ApiError(409, "ยังไม่เปิดรับการสุ่ม กรุณารอประกาศจากแอดมิน");
    }

    const prizes = db
      .prepare(
        `SELECT id, name, remaining FROM prizes
         WHERE remaining > 0 ORDER BY position ASC, id ASC`,
      )
      .all() as Pick<PrizeRow, "id" | "name" | "remaining">[];

    const totalUnits = prizes.reduce((sum, prize) => sum + prize.remaining, 0);

    let prize: { id: number; name: string; remaining: number } | null = null;
    if (totalUnits > 0) {
      let ticket = randomInt(totalUnits);
      for (const candidate of prizes) {
        ticket -= candidate.remaining;
        if (ticket < 0) {
          prize = candidate;
          break;
        }
      }
    }

    if (prize) {
      db.prepare("UPDATE prizes SET remaining = remaining - 1 WHERE id = ?").run(
        prize.id,
      );
    }

    const now = Date.now();
    const info = db
      .prepare(
        `INSERT INTO draws(user_id, prize_id, prize_name, created_at, created_ms)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        userId,
        prize ? prize.id : null,
        prize ? prize.name : null,
        new Date(now).toISOString(),
        now,
      );

    db.exec("COMMIT");
    return {
      draw: {
        id: Number(info.lastInsertRowid),
        prize: prize ? prize.name : null,
        at: new Date(now).toISOString(),
      },
      already: false,
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function listWinners(limit = 60) {
  return db
    .prepare(
      `SELECT d.id, u.name, u.email, d.prize_name AS prize, d.created_at AS at
       FROM draws d JOIN users u ON u.id = d.user_id
       WHERE d.prize_name IS NOT NULL
       ORDER BY d.created_ms DESC, d.id DESC
       LIMIT ?`,
    )
    .all(limit) as {
    id: number;
    name: string;
    email: string;
    prize: string | null;
    at: string;
  }[];
}

export function getStats() {
  const prize = db
    .prepare(
      `SELECT COALESCE(SUM(total), 0) AS total,
              COALESCE(SUM(remaining), 0) AS remaining,
              COUNT(*) AS kinds
       FROM prizes`,
    )
    .get() as { total: number; remaining: number; kinds: number };

  const players = (
    db.prepare("SELECT COUNT(*) AS n FROM draws").get() as { n: number }
  ).n;
  const winners = (
    db
      .prepare("SELECT COUNT(*) AS n FROM draws WHERE prize_name IS NOT NULL")
      .get() as { n: number }
  ).n;

  return {
    prizeTotal: Number(prize.total),
    prizeRemaining: Number(prize.remaining),
    prizeKinds: Number(prize.kinds),
    players: Number(players),
    winners: Number(winners),
  };
}

export function getAdminState() {
  const prizes = db
    .prepare(
      `SELECT id, name, total, remaining, created_at AS createdAt
       FROM prizes ORDER BY position ASC, id ASC`,
    )
    .all() as {
    id: number;
    name: string;
    total: number;
    remaining: number;
    createdAt: string;
  }[];

  const draws = db
    .prepare(
      `SELECT d.id, u.name AS username, u.email, d.prize_name AS prize,
              d.prize_id AS prizeId, d.created_at AS at
       FROM draws d JOIN users u ON u.id = d.user_id
       ORDER BY d.created_ms DESC, d.id DESC
       LIMIT 200`,
    )
    .all() as {
    id: number;
    username: string;
    email: string;
    prize: string | null;
    prizeId: number | null;
    at: string;
  }[];

  return { prizes, draws, stats: getStats(), drawOpen: isDrawOpen(), ballCount: getBallCount() };
}

function cleanName(value: unknown): string {
  if (typeof value !== "string") throw new ApiError(400, "กรุณากรอกชื่อรางวัล");
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) throw new ApiError(400, "กรุณากรอกชื่อรางวัล");
  if (name.length > MAX_PRIZE_NAME) {
    throw new ApiError(400, `ชื่อรางวัลยาวเกิน ${MAX_PRIZE_NAME} ตัวอักษร`);
  }
  return name;
}

function cleanQuantity(value: unknown, field: string): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) {
    throw new ApiError(400, `${field}ต้องเป็นจำนวนเต็ม`);
  }
  if (number < 0 || number > MAX_PRIZE_QTY) {
    throw new ApiError(400, `${field}ต้องอยู่ระหว่าง 0 ถึง ${MAX_PRIZE_QTY}`);
  }
  return number;
}

export function addPrize(nameInput: unknown, totalInput: unknown) {
  const name = cleanName(nameInput);
  const total = cleanQuantity(totalInput, "จำนวนรางวัล");
  if (total < 1) throw new ApiError(400, "จำนวนรางวัลต้องมีอย่างน้อย 1 ชิ้น");

  const position = (
    db.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS p FROM prizes").get() as {
      p: number;
    }
  ).p;

  db.prepare(
    `INSERT INTO prizes(name, total, remaining, position, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(name, total, total, position, new Date().toISOString());
}

export function updatePrize(
  id: number,
  patch: { name?: unknown; total?: unknown; remaining?: unknown },
) {
  const current = db.prepare("SELECT * FROM prizes WHERE id = ?").get(id) as
    | PrizeRow
    | undefined;
  if (!current) throw new ApiError(404, "ไม่พบรางวัลนี้");

  const name = patch.name === undefined ? current.name : cleanName(patch.name);
  const total =
    patch.total === undefined
      ? current.total
      : cleanQuantity(patch.total, "จำนวนรางวัล");
  const remaining =
    patch.remaining === undefined
      ? Math.min(current.remaining, total)
      : cleanQuantity(patch.remaining, "จำนวนคงเหลือ");

  if (total < 1) throw new ApiError(400, "จำนวนรางวัลต้องมีอย่างน้อย 1 ชิ้น");
  if (remaining > total) {
    throw new ApiError(400, "จำนวนคงเหลือต้องไม่มากกว่าจำนวนรางวัลทั้งหมด");
  }

  db.prepare(
    "UPDATE prizes SET name = ?, total = ?, remaining = ? WHERE id = ?",
  ).run(name, total, remaining, id);
}

export function deletePrize(id: number) {
  const result = db.prepare("DELETE FROM prizes WHERE id = ?").run(id);
  if (Number(result.changes) === 0) throw new ApiError(404, "ไม่พบรางวัลนี้");
}

/** คืนสิทธิ์ผู้เล่น: ลบผลสุ่มและคืนรางวัลเข้าสต็อก (ถ้ารางวัลยังอยู่) */
export function deleteDraw(id: number) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const draw = db.prepare("SELECT * FROM draws WHERE id = ?").get(id) as
      | DrawRow
      | undefined;
    if (!draw) throw new ApiError(404, "ไม่พบรายการนี้");

    if (draw.prize_id !== null) {
      db.prepare(
        `UPDATE prizes
         SET remaining = MIN(remaining + 1, total)
         WHERE id = ?`,
      ).run(draw.prize_id);
    }

    db.prepare("DELETE FROM draws WHERE id = ?").run(id);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function resetEvent(mode: "draws" | "all") {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM draws").run();
    db.prepare("UPDATE prizes SET remaining = total").run();
    if (mode === "all") {
      db.prepare("DELETE FROM prizes").run();
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
