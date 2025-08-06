import sqlite3 from 'sqlite3';
import { promisify } from 'util';

class Database {
  private db: sqlite3.Database;
  private initialized: Promise<void>;

  constructor() {
    this.db = new sqlite3.Database('./sports_league.db');
    this.initialized = this.init();
  }

  private async init() {
    await this.createTables();
  }

  async ensureInitialized() {
    await this.initialized;
  }

  private async createTables() {
    const queries = [
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        firstName TEXT NOT NULL,
        lastName TEXT NOT NULL,
        role TEXT CHECK(role IN ('admin', 'player', 'manager')) DEFAULT 'player',
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      `CREATE TABLE IF NOT EXISTS leagues (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        sport TEXT NOT NULL,
        season TEXT NOT NULL,
        description TEXT,
        maxTeams INTEGER NOT NULL,
        registrationDeadline DATETIME NOT NULL,
        startDate DATETIME NOT NULL,
        endDate DATETIME NOT NULL,
        adminId TEXT NOT NULL,
        applicationFee DECIMAL(10,2) DEFAULT 25.00,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (adminId) REFERENCES users(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS teams (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        leagueId TEXT NOT NULL,
        managerId TEXT NOT NULL,
        maxPlayers INTEGER DEFAULT 20,
        wins INTEGER DEFAULT 0,
        losses INTEGER DEFAULT 0,
        ties INTEGER DEFAULT 0,
        points INTEGER DEFAULT 0,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (leagueId) REFERENCES leagues(id),
        FOREIGN KEY (managerId) REFERENCES users(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS players (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        teamId TEXT,
        jerseyNumber INTEGER,
        position TEXT,
        emergencyContact TEXT,
        emergencyPhone TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users(id),
        FOREIGN KEY (teamId) REFERENCES teams(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY,
        leagueId TEXT NOT NULL,
        homeTeamId TEXT NOT NULL,
        awayTeamId TEXT NOT NULL,
        scheduledDate DATETIME NOT NULL,
        location TEXT NOT NULL,
        homeScore INTEGER,
        awayScore INTEGER,
        status TEXT CHECK(status IN ('scheduled', 'in-progress', 'completed', 'cancelled')) DEFAULT 'scheduled',
        refereeId TEXT,
        notes TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (leagueId) REFERENCES leagues(id),
        FOREIGN KEY (homeTeamId) REFERENCES teams(id),
        FOREIGN KEY (awayTeamId) REFERENCES teams(id),
        FOREIGN KEY (refereeId) REFERENCES users(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS game_events (
        id TEXT PRIMARY KEY,
        gameId TEXT NOT NULL,
        playerId TEXT NOT NULL,
        teamId TEXT NOT NULL,
        eventType TEXT CHECK(eventType IN ('goal', 'assist', 'card', 'substitution')) NOT NULL,
        minute INTEGER NOT NULL,
        description TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (gameId) REFERENCES games(id),
        FOREIGN KEY (playerId) REFERENCES players(id),
        FOREIGN KEY (teamId) REFERENCES teams(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        teamId TEXT,
        leagueId TEXT,
        amount DECIMAL(10,2) NOT NULL,
        type TEXT CHECK(type IN ('registration', 'team_fee', 'player_fee', 'equipment', 'tournament', 'other')) NOT NULL,
        status TEXT CHECK(status IN ('pending', 'completed', 'failed', 'refunded')) DEFAULT 'pending',
        paymentMethod TEXT CHECK(paymentMethod IN ('credit_card', 'debit_card', 'paypal', 'bank_transfer', 'cash', 'check')) NOT NULL,
        transactionId TEXT,
        description TEXT,
        dueDate DATETIME,
        paidAt DATETIME,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users(id),
        FOREIGN KEY (teamId) REFERENCES teams(id),
        FOREIGN KEY (leagueId) REFERENCES leagues(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS payment_plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        totalAmount DECIMAL(10,2) NOT NULL,
        installments INTEGER NOT NULL DEFAULT 1,
        installmentAmount DECIMAL(10,2) NOT NULL,
        frequency TEXT CHECK(frequency IN ('monthly', 'weekly', 'quarterly', 'one_time')) DEFAULT 'one_time',
        leagueId TEXT,
        teamId TEXT,
        isActive BOOLEAN DEFAULT 1,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (leagueId) REFERENCES leagues(id),
        FOREIGN KEY (teamId) REFERENCES teams(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY,
        paymentId TEXT NOT NULL,
        invoiceNumber TEXT UNIQUE NOT NULL,
        issueDate DATETIME DEFAULT CURRENT_TIMESTAMP,
        amount DECIMAL(10,2) NOT NULL,
        taxAmount DECIMAL(10,2) DEFAULT 0,
        totalAmount DECIMAL(10,2) NOT NULL,
        status TEXT CHECK(status IN ('draft', 'sent', 'paid', 'overdue', 'cancelled')) DEFAULT 'draft',
        notes TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (paymentId) REFERENCES payments(id)
      )`,
      
      `CREATE TABLE IF NOT EXISTS player_applications (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        teamId TEXT,
        leagueId TEXT,
        status TEXT CHECK(status IN ('pending', 'approved', 'rejected', 'withdrawn')) DEFAULT 'pending',
        applicationText TEXT,
        position TEXT,
        experience TEXT,
        emergencyContact TEXT,
        emergencyPhone TEXT,
        medicalInfo TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        reviewedBy TEXT,
        reviewedAt DATETIME,
        notes TEXT,
        FOREIGN KEY (userId) REFERENCES users(id),
        FOREIGN KEY (teamId) REFERENCES teams(id),
        FOREIGN KEY (leagueId) REFERENCES leagues(id),
        FOREIGN KEY (reviewedBy) REFERENCES users(id)
      )`
    ];

    const runAsync = promisify(this.db.run.bind(this.db));
    for (const query of queries) {
      await runAsync(query);
    }

    // Add applicationFee column to existing leagues table if it doesn't exist
    try {
      await runAsync(`ALTER TABLE leagues ADD COLUMN applicationFee DECIMAL(10,2) DEFAULT 25.00`);
    } catch (error) {
      // Column might already exist, ignore error
      console.log('ApplicationFee column might already exist in leagues table');
    }
  }

  async run(query: string, params: any[] = []): Promise<void> {
    await this.ensureInitialized();
    const runAsync = promisify(this.db.run.bind(this.db));
    await runAsync(query, params);
  }

  async get(query: string, params: any[] = []): Promise<any> {
    await this.ensureInitialized();
    const getAsync = promisify(this.db.get.bind(this.db));
    return await getAsync(query, params);
  }

  async all(query: string, params: any[] = []): Promise<any[]> {
    await this.ensureInitialized();
    const allAsync = promisify(this.db.all.bind(this.db));
    return await allAsync(query, params);
  }

  close(): void {
    this.db.close();
  }
}

export const database = new Database();