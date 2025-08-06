export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'player' | 'manager';
}

export interface League {
  id: string;
  name: string;
  sport: string;
  season: string;
  description?: string;
  maxTeams: number;
  registrationDeadline: string;
  startDate: string;
  endDate: string;
  adminId: string;
  adminName?: string;
  applicationFee?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Team {
  id: string;
  name: string;
  leagueId: string;
  managerId: string;
  managerName?: string;
  maxPlayers: number;
  wins: number;
  losses: number;
  ties: number;
  points: number;
  playerCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Player {
  id: string;
  userId: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  teamId?: string;
  jerseyNumber?: number;
  position?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Game {
  id: string;
  leagueId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeamName?: string;
  awayTeamName?: string;
  scheduledDate: string;
  location: string;
  homeScore?: number;
  awayScore?: number;
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled';
  refereeId?: string;
  refereeName?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GameEvent {
  id: string;
  gameId: string;
  playerId: string;
  teamId: string;
  firstName?: string;
  lastName?: string;
  teamName?: string;
  eventType: 'goal' | 'assist' | 'card' | 'substitution';
  minute: number;
  description?: string;
  createdAt: string;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, firstName: string, lastName: string, role?: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

export interface Payment {
  id: string;
  userId: string;
  teamId?: string;
  leagueId?: string;
  amount: number;
  type: 'registration' | 'team_fee' | 'player_fee' | 'equipment' | 'tournament' | 'other';
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  paymentMethod: 'credit_card' | 'debit_card' | 'paypal' | 'bank_transfer' | 'cash' | 'check';
  transactionId?: string;
  description?: string;
  dueDate?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
  leagueName?: string;
  teamName?: string;
  payerName?: string;
}

export interface PaymentPlan {
  id: string;
  name: string;
  description?: string;
  totalAmount: number;
  installments: number;
  installmentAmount: number;
  frequency: 'monthly' | 'weekly' | 'quarterly' | 'one_time';
  leagueId?: string;
  teamId?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentStats {
  totalPayments: number;
  totalRevenue: number;
  pendingAmount: number;
  failedAmount: number;
  completedPayments: number;
  pendingPayments: number;
  failedPayments: number;
  averagePayment: number;
}

export interface PlayerApplication {
  id: string;
  userId: string;
  teamId?: string;
  leagueId?: string;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  applicationText?: string;
  position?: string;
  experience?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  medicalInfo?: string;
  createdAt: string;
  updatedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  notes?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  teamName?: string;
  leagueName?: string;
  reviewerFirstName?: string;
  reviewerLastName?: string;
}