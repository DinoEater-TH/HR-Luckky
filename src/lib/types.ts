export type PublicUser = {
  name: string;
  email: string;
  picture: string | null;
};

export type PublicPrize = {
  name: string;
  remaining: number;
};

export type DrawResult = {
  id: number;
  prize: string | null;
  at: string;
};

export type MeResponse = {
  user: PublicUser | null;
  draw: DrawResult | null;
  drawOpen: boolean;
  ballCount: number;
  prizes: PublicPrize[];
  remaining: number;
  total: number;
  winners: number;
  googleEnabled: boolean;
  devLogin: boolean;
};

export type Winner = {
  id: number;
  name: string;
  email: string;
  prize: string | null;
  at: string;
};

export type WinnersResponse = {
  winners: Winner[];
  count: number;
};

export type AdminPrize = {
  id: number;
  name: string;
  total: number;
  remaining: number;
  createdAt: string;
};

export type AdminDraw = {
  id: number;
  username: string;
  email: string;
  prize: string | null;
  prizeId: number | null;
  at: string;
};

export type AdminStats = {
  prizeTotal: number;
  prizeRemaining: number;
  players: number;
  winners: number;
  prizeKinds: number;
};

export type AdminState = {
  prizes: AdminPrize[];
  draws: AdminDraw[];
  stats: AdminStats;
  drawOpen: boolean;
  ballCount: number;
};
