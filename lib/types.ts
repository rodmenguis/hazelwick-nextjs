export type Role = "customer" | "staff" | "owner";

export interface Member {
  id: string;
  fullName: string;
  dateOfBirth: string;
  email: string;
  phone: string;
  memberCode: string;
  createdAt: string;
  emailOptIn: boolean;
  deletedAt: string | null;
}

export interface StaffMember {
  id: string;
  fullName: string;
  workEmail: string;
  role: "staff" | "owner";
  active: boolean;
  createdAt: string;
  revokedAt: string | null;
}

export interface StampEvent {
  id: string;
  memberId: string;
  staffId: string | null;
  kind: "stamp" | "undo" | "reward_debit";
  delta: number;
  createdAt: string;
  undoesEventId: string | null;
}

export interface Special {
  id: string;
  title: string;
  description: string;
  imagePath: string | null;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  createdAt: string;
}

export type SpecialStatus = "active" | "upcoming" | "ended" | "withdrawn";

export interface Code {
  id: string;
  code: string;
  kind: "reward" | "birthday" | "special";
  memberId: string;
  specialId: string | null;
  createdAt: string;
  redeemedAt: string | null;
  redeemedByStaffId: string | null;
}

export interface Settings {
  stampsPerCard: number;
  maxStampsPerOrder: number;
  rewardName: string;
  rewardDescription: string;
  welcomeHeadline: string;
}

export interface Balance {
  currentStamps: number;
  totalEarned: number;
  rewardsAvailable: number;
}

export interface ActivityItem {
  id: string;
  kind: "stamp" | "undo" | "reward" | "special" | "birthday";
  title: string;
  at: string;
  delta: number | null;
}

export interface MemberBrief {
  id: string;
  fullName: string;
  memberCode: string;
}

export interface OwnerNumbers {
  members: number;
  newThisWeek: number;
  active30d: number;
  stampsToday: number;
  stamps7d: number;
  stamps30d: number;
  rewardsRedeemed: number;
  birthdaysRedeemed: number;
  specialsRedeemed: number;
}

export type TillLookup =
  | {
      type: "member";
      member: MemberBrief;
      balance: Balance;
      stampsPerCard: number;
      maxStampsPerOrder: number;
      toNextTreat: number;
    }
  | { type: "code"; code: Code; label: string; memberName: string; redeemed: boolean };

export interface SessionInfo {
  token: string;
  role: Role;
  member?: Member;
  staff?: { id: string; fullName: string; role: "staff" | "owner" };
}
