export type LanguageCode = 'ar' | 'fr' | 'en' | 'kab';

export type UserRole = 'director' | 'teacher' | 'admin' | 'parent';

export type PageId =
  | 'dashboard'
  | 'timetable'
  | 'students'
  | 'attendance'
  | 'assignments'
  | 'calendar'
  | 'tasks'
  | 'announcements'
  | 'files'
  | 'reports'
  | 'settings'
  | 'subscriptions'
  | 'commission'
  | 'withdrawals'
  | 'adminDashboard';

export type SubscriptionPlan = 'monthly' | 'annual';
export type SubscriptionStatus = 'active' | 'expired';

export interface SubscriptionRecord {
  id: string;
  userId: string;
  plan: SubscriptionPlan;
  price: number;
  currency: 'DZD';
  status: SubscriptionStatus;
  startDate: string;
  endDate: string;
  paymentId: string;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerId: string;
  referredUserId: string;
  referredEmail: string;
  referredName: string;
  status: 'registered' | 'subscribed';
  plan: 'none' | SubscriptionPlan;
  commissionAmount: number;
  rewarded: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WalletRecord {
  userId: string;
  balance: number;
  totalEarned: number;
  totalWithdrawn: number;
  currency: 'DZD';
  updatedAt: string;
}

export type WithdrawalStatus = 'pending' | 'approved' | 'rejected';
export type PayoutMethod = 'ccp' | 'baridimob' | 'bank';

export interface WithdrawalRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  currency: 'DZD';
  payoutMethod: PayoutMethod;
  accountDetails: string;
  status: WithdrawalStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5; // 0=Sunday .. 5=Friday (or Mon-Sat depending on locale)

export interface Institution {
  id: string;
  name: string;
  nameFr: string;
  academicYear: string;
  city: string;
  email: string;
  phone: string;
}

export interface UserProfile {
  id: string;
  uid?: string;
  name: string;
  nameFr: string;
  email: string;
  emailVerified?: boolean;
  role: UserRole;
  phone: string;
  avatarUrl?: string;
  subjectIds?: string[];
  classIds?: string[]; // Classes assigned to teacher
  studentIds?: string[]; // Children linked to parent
  department?: string;
}

export interface StreamTrack {
  id: string;
  name: string;
  nameFr: string;
  code: string;
  description?: string;
}

export interface Classroom {
  id: string;
  name: string;
  level: string;
  room: string;
  capacity: number;
  homeroomTeacherId: string;
  streamId?: string;
  streamName?: string;
}

export interface Subject {
  id: string;
  name: string;
  nameFr: string;
  code: string;
  coefficient: number;
  color: string; // Semantic accent key: blue, emerald, amber, indigo, slate, rose
}

export interface Student {
  id: string;
  registrationNumber: string;
  fullName: string;
  fullNameFr: string;
  classId: string;
  parentId: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  birthDate: string;
  avatarInitials: string;
  status: 'active' | 'transferred';
}

export interface SessionSlot {
  id: string;
  day: DayOfWeek; // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri
  startTime: string; // "08:00"
  endTime: string; // "09:30"
  classId: string;
  subjectId: string;
  teacherId: string;
  room: string;
  topic?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  classId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  note?: string;
  recordedBy: string;
}

export interface Assignment {
  id: string;
  title: string;
  description: string;
  subjectId: string;
  classId: string;
  teacherId: string;
  dueDate: string; // YYYY-MM-DD
  maxScore: number;
  attachmentName?: string;
  status: 'open' | 'completed' | 'overdue';
  createdAt: string;
}

export interface GradeEntry {
  id: string;
  studentId: string;
  subjectId: string;
  classId: string;
  assignmentId?: string;
  assessmentTitle: string;
  score: number;
  maxScore: number;
  coefficient: number;
  date: string;
  note?: string;
  teacherId: string;
}

export type CalendarEventType = 'meeting' | 'exam' | 'event' | 'task';

export interface CalendarEvent {
  id: string;
  title: string;
  type: CalendarEventType;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  location: string;
  participants: string[];
  notes: string;
  reminderMinutes: number;
  createdBy: string;
}

export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'in_progress' | 'done' | 'overdue';

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  assigneeId: string;
  assigneeName: string;
  teamScope?: string;
  dueDate: string;
  createdBy: string;
}

export type AnnouncementCategory = 'general' | 'exams' | 'meeting' | 'activity' | 'holiday';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  targetScope: 'all' | 'class' | 'role';
  targetId?: string; // classId or UserRole
  authorId: string;
  authorName: string;
  createdAt: string;
  pinned?: boolean;
}

export interface MessageItem {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientId: string;
  recipientName: string;
  subject: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export type FileKind = 'pdf' | 'image' | 'word' | 'excel';

export interface DocumentFile {
  id: string;
  name: string;
  kind: FileKind;
  sizeLabel: string;
  folderType: 'class' | 'subject' | 'year';
  folderName: string;
  classId?: string;
  subjectId?: string;
  academicYear: string;
  uploadedBy: string;
  uploadedAt: string;
  allowedRoles: UserRole[];
  downloadUrl?: string;
  previewContent?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: 'attendance' | 'assignment' | 'grade' | 'announcement' | 'meeting' | 'message';
  createdAt: string;
  read: boolean;
  targetRole?: UserRole | 'all';
  targetUserId?: string;
}

export interface DemoRequest {
  id: string;
  institutionName: string;
  contactName: string;
  email: string;
  role: UserRole;
  studentCount: string;
  createdAt: string;
}

export interface EduDatabaseState {
  institution: Institution;
  users: UserProfile[];
  streams: StreamTrack[];
  classrooms: Classroom[];
  subjects: Subject[];
  students: Student[];
  sessions: SessionSlot[];
  attendance: AttendanceRecord[];
  assignments: Assignment[];
  grades: GradeEntry[];
  events: CalendarEvent[];
  tasks: TaskItem[];
  announcements: Announcement[];
  messages: MessageItem[];
  files: DocumentFile[];
  notifications: NotificationItem[];
  demoRequests: DemoRequest[];
}
