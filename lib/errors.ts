export const ERRORS = {
  NOT_ENOUGH_STAMPS: { status: 409, message: "You need a full card to redeem." },
  NOT_BIRTHDAY_MONTH: { status: 409, message: "Your birthday treat is only available in your birthday month." },
  ALREADY_CLAIMED_THIS_YEAR: { status: 409, message: "You have already had this year's birthday treat." },
  SPECIAL_NOT_ACTIVE: { status: 409, message: "This special is not running right now." },
  ALREADY_CLAIMED: { status: 409, message: "You have already claimed this special." },
  NOT_FOUND: { status: 404, message: "We could not find that code." },
  CONFIRM_REQUIRED: { status: 409, message: "This member was stamped a moment ago. Enter your code to confirm." },
  NOTHING_TO_UNDO: { status: 409, message: "There is no recent stamp to undo." },
  ALREADY_REDEEMED: { status: 409, message: "That code has already been used." },
  SPECIAL_ENDED: { status: 409, message: "That special has ended." },
  RATE_LIMITED: { status: 429, message: "Slow down a little and try again." },
  LOCKED: { status: 429, message: "Too many wrong codes. Try again in 15 minutes." },
  UNAUTHORIZED: { status: 401, message: "Please sign in to continue." },
  FORBIDDEN: { status: 403, message: "You do not have access to that." },
  INVALID_INPUT: { status: 400, message: "Something in that request does not look right." },
} as const;

export type ErrorToken = keyof typeof ERRORS;

export class AppError extends Error {
  token: ErrorToken;
  status: number;
  constructor(token: ErrorToken, message?: string) {
    super(message ?? ERRORS[token].message);
    this.token = token;
    this.status = ERRORS[token].status;
  }
}
