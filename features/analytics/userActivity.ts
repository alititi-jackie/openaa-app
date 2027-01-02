export const USER_ACTIVITY_LABELS = {
  login: "今日登录用户",
  online: "5分钟活跃",
  new: "今日新增用户",
  today: "今日活跃用户",
  week: "近7天活跃用户",
  month: "近30天活跃用户",
} as const;

export type UserActivityKind = keyof typeof USER_ACTIVITY_LABELS;
export type UserActivitySummary = {
  todayLogins: number;
  todayNewUsers: number;
  totalUsers: number;
  todayActiveUsers: number;
  sevenDayActiveUsers: number;
  thirtyDayActiveUsers: number;
};
export type UserActivityDetail = {
  total: number;
  anonymous: number;
  asOf: string;
  rows: {
    id: string;
    nickname: string | null;
    lastLoginAt: string | null;
    createdAt: string;
    lastSeen: string | null;
    online: boolean;
  }[];
};
export const USER_ACTIVITY_PAGE_SIZE = 20;
