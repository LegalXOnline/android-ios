export interface UserProfilePayload {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  gender: string;
  lxCoinsBalance: number;
  isPhoneVerified: boolean;
  isEmailVerified: boolean;
}

export type OrderStatus = 'Completed' | 'Pending' | 'Cancelled' | 'Refunded';
export type OrderType = 'Documentation' | 'Verification' | 'Lawyer Consultation' | 'LX Coins';

export interface OrderPayload {
  id: string;
  orderType: OrderType;
  serviceTitle: string;
  planName?: string;
  date: string;
  amount: number;
  status: OrderStatus;
  lawyerName?: string;
  uploadedFileName?: string;
  paymentMethod?: string;
  taxAmount?: number;
  subtotal?: number;
}

export type ConsultationStatus = 'Completed' | 'Upcoming' | 'Cancelled';
export type ConsultationMode = 'Chat' | 'Voice' | 'Video';

export interface ConsultationHistoryPayload {
  id: string;
  lawyerId: string;
  lawyerName: string;
  lawyerTitle: string;
  mode: ConsultationMode;
  date: string;
  duration: string;
  amount: number;
  status: ConsultationStatus;
  notes?: string;
}

export type NotificationCategory =
  | 'Order Update'
  | 'Consultation'
  | 'Document Ready'
  | 'Payment'
  | 'LX Coins'
  | 'Promotions'
  | 'Support';

export interface NotificationPayload {
  id: string;
  title: string;
  message: string;
  time: string;
  category: NotificationCategory;
  isRead: boolean;
}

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
