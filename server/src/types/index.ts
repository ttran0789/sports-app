export interface User {
  id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'player' | 'manager';
  createdAt: Date;
  updatedAt: Date;
}

export interface League {
  id: string;
  name: string;
  sport: string;
  season: string;
  description?: string;
  maxTeams: number;
  registrationDeadline: Date;
  startDate: Date;
  endDate: Date;
  adminId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Team {
  id: string;
  name: string;
  leagueId: string;
  managerId: string;
  maxPlayers: number;
  wins: number;
  losses: number;
  ties: number;
  points: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Player {
  id: string;
  userId: string;
  teamId?: string;
  jerseyNumber?: number;
  position?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Game {
  id: string;
  leagueId: string;
  homeTeamId: string;
  awayTeamId: string;
  scheduledDate: Date;
  location: string;
  homeScore?: number;
  awayScore?: number;
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled';
  refereeId?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface GameEvent {
  id: string;
  gameId: string;
  playerId: string;
  teamId: string;
  eventType: 'goal' | 'assist' | 'card' | 'substitution';
  minute: number;
  description?: string;
  createdAt: Date;
}

export interface JwtPayload {
  id: string;
  userId: string;
  email: string;
  role: string;
}

export interface CreateLeagueRequest {
  name: string;
  sport: string;
  season: string;
  description?: string;
  maxTeams: number;
  registrationDeadline: string;
  startDate: string;
  endDate: string;
  applicationFee?: number;
}

export interface CreateTeamRequest {
  name: string;
  leagueId: string;
  maxPlayers: number;
}

export interface CreateGameRequest {
  leagueId: string;
  homeTeamId: string;
  awayTeamId: string;
  scheduledDate: string;
  location: string;
}

export interface UpdateGameScoreRequest {
  homeScore: number;
  awayScore: number;
  status: 'completed';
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
  dueDate?: Date;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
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
  createdAt: Date;
  updatedAt: Date;
}

export interface Invoice {
  id: string;
  paymentId: string;
  invoiceNumber: string;
  issueDate: Date;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePaymentRequest {
  userId: string;
  teamId?: string;
  leagueId?: string;
  amount: number;
  type: string;
  paymentMethod: string;
  description?: string;
  dueDate?: string;
}

export interface ProcessPaymentRequest {
  paymentId: string;
  transactionId: string;
  paymentMethod: string;
}

export interface CreatePaymentPlanRequest {
  name: string;
  description?: string;
  totalAmount: number;
  installments: number;
  frequency: string;
  leagueId?: string;
  teamId?: string;
}