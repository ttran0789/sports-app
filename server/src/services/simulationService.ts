import bcrypt from 'bcryptjs';

interface SimulationOptions {
  leagueCount?: number;
  teamsPerLeague?: number;
  playersPerTeam?: number;
  gamesPerTeam?: number;
  startDate?: string;
  endDate?: string;
}

export class SimulationService {
  private db: any;
  
  private sports = ['Basketball', 'Soccer', 'Baseball', 'Volleyball', 'Softball', 'Flag Football', 'Kickball', 'Tennis', 'Hockey'];
  private locations = ['North Park', 'South Recreation Center', 'East Stadium', 'West Field Complex', 'Downtown Arena', 'Riverside Courts', 'Central Gym', 'Harbor Sports Complex'];
  private firstNames = ['James', 'John', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Christopher', 'Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen'];
  private lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Jackson', 'Martin', 'Lee', 'Thompson', 'White'];
  private teamPrefixes = ['Thunder', 'Lightning', 'Storm', 'Fire', 'Ice', 'Phoenix', 'Dragons', 'Eagles', 'Hawks', 'Wolves', 'Tigers', 'Lions', 'Bears', 'Sharks', 'Cobras', 'Knights', 'Warriors', 'Titans', 'Rangers', 'Blazers'];
  private teamSuffixes = ['United', 'FC', 'Athletic', 'Sporting', 'City', 'Town', 'Stars', 'Elite', 'Pro', 'Express', 'Force', 'Power', 'Squad', 'Crew', 'Club'];

  constructor(db: any) {
    this.db = db;
  }

  private getRandomElement<T>(array: T[]): T {
    return array[Math.floor(Math.random() * array.length)];
  }

  private getRandomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  private generateEmail(firstName: string, lastName: string, index: number): string {
    const domains = ['email.com', 'mail.com', 'sports.com', 'team.com', 'league.com'];
    return `${firstName.toLowerCase()}.${lastName.toLowerCase()}${index}@${this.getRandomElement(domains)}`;
  }

  private generatePhoneNumber(): string {
    const area = this.getRandomInt(200, 999);
    const prefix = this.getRandomInt(200, 999);
    const line = this.getRandomInt(1000, 9999);
    return `${area}-${prefix}-${line}`;
  }

  private generateTeamName(sport: string): string {
    const usePrefix = Math.random() > 0.5;
    if (usePrefix) {
      return `${this.getRandomElement(this.teamPrefixes)} ${this.getRandomElement(this.teamSuffixes)}`;
    } else {
      return `${this.getRandomElement(this.locations).split(' ')[0]} ${this.getRandomElement(this.teamPrefixes)}`;
    }
  }

  async simulate(options: SimulationOptions = {}): Promise<{
    leagues: number;
    teams: number;
    players: number;
    games: number;
    managers: number;
  }> {
    const {
      leagueCount = 3,
      teamsPerLeague = 8,
      playersPerTeam = 10,
      gamesPerTeam = 6,
      startDate = new Date().toISOString().split('T')[0],
      endDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    } = options;

    let createdLeagues = 0;
    let createdTeams = 0;
    let createdPlayers = 0;
    let createdGames = 0;
    let createdManagers = 0;

    const hashedPassword = await bcrypt.hash('password123', 10);

    // Create leagues with managers
    for (let l = 0; l < leagueCount; l++) {
      const sport = this.getRandomElement(this.sports);
      const location = this.getRandomElement(this.locations);
      
      // Create a manager for this league
      const managerFirstName = this.getRandomElement(this.firstNames);
      const managerLastName = this.getRandomElement(this.lastNames);
      const managerEmail = `manager.${sport.toLowerCase()}${l}@league.com`;
      
      const managerResult = this.db.run(`
        INSERT INTO users (id, email, password, firstName, lastName, role, createdAt)
        VALUES (?, ?, ?, ?, ?, 'manager', datetime('now'))
      `, [
        Math.random().toString(36).substring(7),
        managerEmail,
        hashedPassword,
        managerFirstName,
        managerLastName
      ]);
      
      const managerId = managerResult.lastInsertRowid;
      createdManagers++;

      // Create the league
      const registrationDeadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const fee = this.getRandomInt(50, 200);
      const maxTeams = teamsPerLeague + this.getRandomInt(0, 4);
      const commission = this.getRandomInt(100, 300);
      
      const leagueResult = this.db.run(`
        INSERT INTO leagues (
          name, sport, start_date, end_date, registration_deadline, 
          max_teams, registration_fee, description, rules, created_at,
          managerId, managerCommission, status, location, approvedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?, 'approved', ?, datetime('now'))
      `, [
        `${location} ${sport} League ${new Date().getFullYear()}`,
        sport,
        startDate,
        endDate,
        registrationDeadline,
        maxTeams,
        fee,
        `Join our exciting ${sport} league at ${location}! All skill levels welcome.`,
        `Standard ${sport} rules apply. Fair play and sportsmanship expected.`,
        managerId,
        commission,
        location
      ]);
      
      const leagueId = leagueResult.lastInsertRowid;
      createdLeagues++;

      // Add commission record
      this.db.run(`
        INSERT INTO manager_commissions (managerId, leagueId, amount, status, created_at)
        VALUES (?, ?, ?, 'pending', datetime('now'))
      `, [managerId, leagueId, commission]);

      const teamIds: number[] = [];

      // Create teams for this league
      for (let t = 0; t < teamsPerLeague; t++) {
        const teamName = this.generateTeamName(sport);
        const captainFirstName = this.getRandomElement(this.firstNames);
        const captainLastName = this.getRandomElement(this.lastNames);
        
        const teamResult = this.db.run(`
          INSERT INTO teams (
            league_id, name, captain_name, captain_email, captain_phone,
            wins, losses, ties, points, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `, [
          leagueId,
          teamName,
          `${captainFirstName} ${captainLastName}`,
          this.generateEmail(captainFirstName, captainLastName, t),
          this.generatePhoneNumber(),
          0, 0, 0, 0
        ]);
        
        const teamId = teamResult.lastInsertRowid;
        teamIds.push(teamId as number);
        createdTeams++;

        // Create players for this team
        for (let p = 0; p < playersPerTeam; p++) {
          const playerFirstName = this.getRandomElement(this.firstNames);
          const playerLastName = this.getRandomElement(this.lastNames);
          const playerEmail = this.generateEmail(playerFirstName, playerLastName, p + t * 100);
          
          // Create user account for player
          const userResult = this.db.run(`
            INSERT OR IGNORE INTO users (id, email, password, firstName, lastName, role, createdAt)
            VALUES (?, ?, ?, ?, ?, 'player', datetime('now'))
          `, [
            Math.random().toString(36).substring(7),
            playerEmail,
            hashedPassword,
            playerFirstName,
            playerLastName
          ]);

          // Add player to team
          this.db.run(`
            INSERT INTO players (
              team_id, name, email, phone, jersey_number, position, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
          `, [
            teamId,
            `${playerFirstName} ${playerLastName}`,
            playerEmail,
            this.generatePhoneNumber(),
            this.getRandomInt(1, 99),
            this.getPositionForSport(sport)
          ]);
          
          createdPlayers++;
        }
      }

      // Create games for this league (round-robin style)
      const gameDate = new Date(startDate);
      const endDateObj = new Date(endDate);
      let gameCount = 0;

      for (let round = 0; round < gamesPerTeam / 2; round++) {
        for (let i = 0; i < teamIds.length / 2; i++) {
          const homeIndex = i;
          const awayIndex = teamIds.length - 1 - i;
          
          if (homeIndex !== awayIndex) {
            const homeTeamId = teamIds[homeIndex];
            const awayTeamId = teamIds[awayIndex];
            
            // Simulate game scores based on sport
            const { homeScore, awayScore } = this.generateScores(sport);
            
            this.db.run(`
              INSERT INTO games (
                league_id, home_team_id, away_team_id, game_date, game_time,
                location, home_score, away_score, status, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            `, [
              leagueId,
              homeTeamId,
              awayTeamId,
              gameDate.toISOString().split('T')[0],
              `${this.getRandomInt(18, 21)}:${this.getRandomInt(0, 1) * 30 || '00'}`,
              location,
              homeScore,
              awayScore,
              gameDate < new Date() ? 'completed' : 'scheduled',
              gameDate.toISOString()
            ]);
            
            createdGames++;
            gameCount++;

            // Update team standings if game is completed
            if (gameDate < new Date()) {
              this.updateTeamStandings(homeTeamId, awayTeamId, homeScore, awayScore);
            }
          }
        }
        
        // Rotate teams for next round (except first team)
        if (teamIds.length > 1) {
          const lastTeam = teamIds.pop();
          if (lastTeam !== undefined) {
            teamIds.splice(1, 0, lastTeam);
          }
        }
        
        // Move to next week
        gameDate.setDate(gameDate.getDate() + 7);
        if (gameDate > endDateObj) break;
      }
    }

    return {
      leagues: createdLeagues,
      teams: createdTeams,
      players: createdPlayers,
      games: createdGames,
      managers: createdManagers
    };
  }

  private getPositionForSport(sport: string): string {
    const positions: { [key: string]: string[] } = {
      'Basketball': ['Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center'],
      'Soccer': ['Goalkeeper', 'Defender', 'Midfielder', 'Forward', 'Striker'],
      'Baseball': ['Pitcher', 'Catcher', 'First Base', 'Second Base', 'Third Base', 'Shortstop', 'Outfield'],
      'Volleyball': ['Setter', 'Outside Hitter', 'Middle Blocker', 'Opposite', 'Libero'],
      'Softball': ['Pitcher', 'Catcher', 'Infield', 'Outfield', 'Shortstop'],
      'Flag Football': ['Quarterback', 'Wide Receiver', 'Running Back', 'Center', 'Safety'],
      'Kickball': ['Pitcher', 'Catcher', 'Infield', 'Outfield', 'Kicker'],
      'Tennis': ['Singles', 'Doubles', 'Mixed Doubles'],
      'Hockey': ['Goalie', 'Defense', 'Center', 'Wing', 'Forward']
    };
    
    return this.getRandomElement(positions[sport] || ['Player']);
  }

  private generateScores(sport: string): { homeScore: number; awayScore: number } {
    const scoreRanges: { [key: string]: { min: number; max: number } } = {
      'Basketball': { min: 60, max: 120 },
      'Soccer': { min: 0, max: 5 },
      'Baseball': { min: 0, max: 12 },
      'Volleyball': { min: 15, max: 25 },
      'Softball': { min: 0, max: 15 },
      'Flag Football': { min: 0, max: 42 },
      'Kickball': { min: 0, max: 10 },
      'Tennis': { min: 0, max: 3 },
      'Hockey': { min: 0, max: 7 }
    };
    
    const range = scoreRanges[sport] || { min: 0, max: 10 };
    const homeScore = this.getRandomInt(range.min, range.max);
    const awayScore = this.getRandomInt(range.min, range.max);
    
    // Make scores somewhat close for realism
    if (Math.abs(homeScore - awayScore) > range.max / 2) {
      const avg = Math.floor((homeScore + awayScore) / 2);
      return {
        homeScore: avg + this.getRandomInt(-2, 2),
        awayScore: avg + this.getRandomInt(-2, 2)
      };
    }
    
    return { homeScore, awayScore };
  }

  private updateTeamStandings(homeTeamId: number, awayTeamId: number, homeScore: number, awayScore: number): void {
    if (homeScore > awayScore) {
      // Home team wins
      this.db.run(`UPDATE teams SET wins = wins + 1, points = points + 3 WHERE id = ?`, [homeTeamId]);
      this.db.run(`UPDATE teams SET losses = losses + 1 WHERE id = ?`, [awayTeamId]);
    } else if (awayScore > homeScore) {
      // Away team wins
      this.db.run(`UPDATE teams SET wins = wins + 1, points = points + 3 WHERE id = ?`, [awayTeamId]);
      this.db.run(`UPDATE teams SET losses = losses + 1 WHERE id = ?`, [homeTeamId]);
    } else {
      // Tie
      this.db.run(`UPDATE teams SET ties = ties + 1, points = points + 1 WHERE id = ?`, [homeTeamId]);
      this.db.run(`UPDATE teams SET ties = ties + 1, points = points + 1 WHERE id = ?`, [awayTeamId]);
    }
  }

  async clearSimulatedData(): Promise<void> {
    // Delete in reverse order of dependencies
    this.db.run(`DELETE FROM games WHERE created_at > datetime('now', '-1 day')`);
    this.db.run(`DELETE FROM players WHERE created_at > datetime('now', '-1 day')`);
    this.db.run(`DELETE FROM teams WHERE created_at > datetime('now', '-1 day')`);
    this.db.run(`DELETE FROM manager_commissions WHERE created_at > datetime('now', '-1 day')`);
    this.db.run(`DELETE FROM leagues WHERE created_at > datetime('now', '-1 day')`);
    this.db.run(`DELETE FROM users WHERE email LIKE '%@league.com' OR email LIKE '%@team.com' OR email LIKE '%@sports.com' OR email LIKE '%@mail.com'`);
  }
}