import type Anthropic from "@anthropic-ai/sdk";

export const REFUND_LIMIT = 50;

// In-memory sample data. A real app would use a database and a payment provider.
const members = [{ id: "MEM-204", name: "Maya", email: "maya@example.com" }];

export const bookings = [
  { id: "BK-1041", memberId: "MEM-204", activity: "personal training", day: "Monday", status: "trainer absent", paidEuros: 64 },
  { id: "BK-1058", memberId: "MEM-204", activity: "yoga", day: "Thursday", status: "confirmed", paidEuros: 15 },
];

const classTimes: Record<string, string[]> = { "yoga Saturday": ["09:30", "11:00"] };
const refunds: { bookingId: string; amountEuros: number; reason: string }[] = [];
const tickets: { id: string; summary: string }[] = [];

// Filled in by find_member. Our code owns it, so Claude cannot set the member ID.
export type Session = { memberId?: string };

// Every booking tool goes through this check.
function ownBooking(bookingId: string, session: Session) {
  if (!session.memberId) throw new Error("No verified member. Use find_member first.");
  const booking = bookings.find((b) => b.id === bookingId && b.memberId === session.memberId);
  if (!booking) throw new Error(`Booking ${bookingId} was not found for this member.`);
  return booking;
}

type Handler = (input: Record<string, string>, session: Session) => unknown;

export const handlers: Record<string, Handler> = {
  find_member({ email }, session) {
    const member = members.find((m) => m.email === email.toLowerCase());
    if (!member) throw new Error(`No member has the email ${email}.`);
    session.memberId = member.id;
    return { memberId: member.id, name: member.name };
  },

  get_booking({ booking_id }, session) {
    return ownBooking(booking_id, session);
  },

  issue_refund({ booking_id, reason }, session) {
    const booking = ownBooking(booking_id, session);
    const amountEuros = booking.paidEuros; // from our data, never from Claude
    if (refunds.some((r) => r.bookingId === booking.id)) {
      throw new Error(`Booking ${booking.id} has already been refunded.`);
    }
    if (amountEuros > REFUND_LIMIT) {
      throw new Error(
        `The refund of €${amountEuros} is above the €${REFUND_LIMIT} limit for automatic refunds. ` +
          "Use hand_off_to_human so that a person can review it.",
      );
    }
    refunds.push({ bookingId: booking.id, amountEuros, reason });
    return { refunded: booking.id, amountEuros };
  },

  find_class_times({ booking_id, day }, session) {
    const { activity } = ownBooking(booking_id, session);
    return { activity, day, times: classTimes[`${activity} ${day}`] ?? [] };
  },

  hand_off_to_human({ summary }) {
    const ticket = { id: `TICKET-${tickets.length + 1}`, summary };
    tickets.push(ticket);
    return { ticket: ticket.id };
  },
};

const bookingId = { type: "string", description: "Booking ID, for example BK-1234" };

export const tools: Anthropic.Tool[] = [
  {
    name: "find_member",
    description: "Find a member by email. Use this before any booking tool.",
    input_schema: {
      type: "object",
      properties: { email: { type: "string" } },
      required: ["email"],
    },
  },
  {
    name: "get_booking",
    description: "Get the details of one of the member's bookings.",
    input_schema: {
      type: "object",
      properties: { booking_id: bookingId },
      required: ["booking_id"],
    },
  },
  {
    name: "issue_refund",
    description: "Refund one of the member's bookings in full. The amount comes from the booking.",
    input_schema: {
      type: "object",
      properties: { booking_id: bookingId, reason: { type: "string" } },
      required: ["booking_id", "reason"],
    },
  },
  {
    name: "find_class_times",
    description: "Find the times on another day for the same class as a booking. It does not change the booking.",
    input_schema: {
      type: "object",
      properties: {
        booking_id: bookingId,
        day: { type: "string", enum: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] },
      },
      required: ["booking_id", "day"],
    },
  },
  {
    name: "hand_off_to_human",
    description: "Pass a request to the gym's staff when the other tools cannot complete it. Returns a ticket number.",
    input_schema: {
      type: "object",
      properties: { summary: { type: "string", description: "What the member needs and what was already done" } },
      required: ["summary"],
    },
  },
];
