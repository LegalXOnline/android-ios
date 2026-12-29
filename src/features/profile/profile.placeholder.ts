export type TicketCategory =
  | 'Payments'
  | 'Documents'
  | 'Verification'
  | 'Consultation'
  | 'Account'
  | 'Other';

export type TicketStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed';

export interface SupportTicketPayload {
  id: string;
  category: TicketCategory;
  subject: string;
  description: string;
  date: string;
  status: TicketStatus;
  messages: { sender: 'User' | 'Support'; text: string; time: string }[];
}
