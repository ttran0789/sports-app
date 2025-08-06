import { v4 as uuidv4 } from 'uuid';
import { database } from '../database/index.js';

interface PlayerStats {
  id: string;
  name: string;
  position: string;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  saves?: number; // for goalkeepers
}

interface SimulationResult {
  homeScore: number;
  awayScore: number;
  events: any[];
  playerStats: PlayerStats[];
}

export class GameSimulator {
  
  // Simulate a complete soccer game
  static async simulateGame(gameId: string): Promise<SimulationResult> {
    // Get game and team info
    const game = await database.get(`
      SELECT g.*, ht.name as homeTeamName, at.name as awayTeamName
      FROM games g
      JOIN teams ht ON g.homeTeamId = ht.id
      JOIN teams at ON g.awayTeamId = at.id
      WHERE g.id = ?
    `, [gameId]);

    if (!game) {
      throw new Error('Game not found');
    }

    // Get players from both teams
    const homePlayers = await database.all(`
      SELECT p.*, u.firstName, u.lastName, p.position
      FROM players p
      JOIN users u ON p.userId = u.id
      WHERE p.teamId = ?
    `, [game.homeTeamId]);

    const awayPlayers = await database.all(`
      SELECT p.*, u.firstName, u.lastName, p.position
      FROM players p
      JOIN users u ON p.userId = u.id
      WHERE p.teamId = ?
    `, [game.awayTeamId]);

    // Simulate the game
    const result = this.runGameSimulation(game, homePlayers, awayPlayers);
    
    // Save events to database
    for (const event of result.events) {
      await database.run(`
        INSERT INTO game_events (id, gameId, playerId, teamId, eventType, minute, description)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        uuidv4(),
        gameId,
        event.playerId,
        event.teamId,
        event.eventType,
        event.minute,
        event.description
      ]);
    }

    // Update game score and status
    await database.run(`
      UPDATE games 
      SET homeScore = ?, awayScore = ?, status = 'completed', updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [result.homeScore, result.awayScore, gameId]);

    // Update team standings
    await this.updateTeamStandings(game.homeTeamId, game.awayTeamId, result.homeScore, result.awayScore);

    return result;
  }

  private static runGameSimulation(game: any, homePlayers: any[], awayPlayers: any[]): SimulationResult {
    const events: any[] = [];
    let homeScore = 0;
    let awayScore = 0;
    
    // Player stats tracking
    const playerStats: { [key: string]: PlayerStats } = {};
    
    // Initialize player stats
    [...homePlayers, ...awayPlayers].forEach(player => {
      playerStats[player.id] = {
        id: player.id,
        name: `${player.firstName} ${player.lastName}`,
        position: player.position || 'Player',
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        saves: player.position === 'Goalkeeper' ? 0 : undefined
      };
    });

    // Simulate game events (90 minutes + injury time)
    const gameMinutes = 90 + Math.floor(Math.random() * 6); // 0-5 minutes injury time
    
    // Generate random events throughout the game
    const numEvents = Math.floor(Math.random() * 15) + 8; // 8-22 events per game
    
    for (let i = 0; i < numEvents; i++) {
      const minute = Math.floor(Math.random() * gameMinutes) + 1;
      const isHomeTeam = Math.random() > 0.5;
      const players = isHomeTeam ? homePlayers : awayPlayers;
      const teamId = isHomeTeam ? game.homeTeamId : game.awayTeamId;
      
      if (players.length === 0) continue;
      
      const eventType = this.getRandomEventType(minute);
      const player = players[Math.floor(Math.random() * players.length)];
      
      let description = '';
      
      switch (eventType) {
        case 'goal':
          if (isHomeTeam) homeScore++;
          else awayScore++;
          
          playerStats[player.id].goals++;
          description = `⚽ GOAL! ${player.firstName} ${player.lastName} scores!`;
          
          // Random chance for assist
          if (Math.random() > 0.3) {
            const assistPlayer = players.filter(p => p.id !== player.id)[Math.floor(Math.random() * (players.length - 1))];
            if (assistPlayer) {
              playerStats[assistPlayer.id].assists++;
              description += ` Assisted by ${assistPlayer.firstName} ${assistPlayer.lastName}.`;
            }
          }
          break;
          
        case 'card':
          const cardType = Math.random() > 0.8 ? 'red' : 'yellow';
          if (cardType === 'yellow') {
            playerStats[player.id].yellowCards++;
            description = `🟨 Yellow card for ${player.firstName} ${player.lastName}`;
          } else {
            playerStats[player.id].redCards++;
            description = `🟥 Red card for ${player.firstName} ${player.lastName}`;
          }
          break;
          
        case 'substitution':
          description = `🔄 Substitution: ${player.firstName} ${player.lastName} comes on`;
          break;
      }
      
      events.push({
        playerId: player.id,
        teamId,
        eventType,
        minute,
        description
      });
    }

    // Add some goalkeeper saves
    [homePlayers, awayPlayers].forEach((players, teamIndex) => {
      const goalkeeper = players.find(p => p.position === 'Goalkeeper');
      if (goalkeeper && playerStats[goalkeeper.id].saves !== undefined) {
        playerStats[goalkeeper.id].saves = Math.floor(Math.random() * 5) + 2; // 2-6 saves
      }
    });

    // Sort events by minute
    events.sort((a, b) => a.minute - b.minute);

    return {
      homeScore,
      awayScore,
      events,
      playerStats: Object.values(playerStats)
    };
  }

  private static getRandomEventType(minute: number): string {
    // Goals are more likely in certain periods
    const goalProbability = minute > 80 ? 0.15 : minute < 20 ? 0.1 : 0.12;
    
    const rand = Math.random();
    
    if (rand < goalProbability) return 'goal';
    if (rand < goalProbability + 0.08) return 'card';
    if (rand < goalProbability + 0.12) return 'substitution';
    
    // Skip this event
    return 'none';
  }

  private static async updateTeamStandings(homeTeamId: string, awayTeamId: string, homeScore: number, awayScore: number) {
    const homeTeam = await database.get('SELECT * FROM teams WHERE id = ?', [homeTeamId]);
    const awayTeam = await database.get('SELECT * FROM teams WHERE id = ?', [awayTeamId]);

    let homeWins = homeTeam.wins;
    let homeLosses = homeTeam.losses;
    let homeTies = homeTeam.ties;
    let homePoints = homeTeam.points;

    let awayWins = awayTeam.wins;
    let awayLosses = awayTeam.losses;
    let awayTies = awayTeam.ties;
    let awayPoints = awayTeam.points;

    if (homeScore > awayScore) {
      homeWins += 1;
      homePoints += 3;
      awayLosses += 1;
    } else if (awayScore > homeScore) {
      awayWins += 1;
      awayPoints += 3;
      homeLosses += 1;
    } else {
      homeTies += 1;
      awayTies += 1;
      homePoints += 1;
      awayPoints += 1;
    }

    await database.run(`
      UPDATE teams 
      SET wins = ?, losses = ?, ties = ?, points = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [homeWins, homeLosses, homeTies, homePoints, homeTeamId]);

    await database.run(`
      UPDATE teams 
      SET wins = ?, losses = ?, ties = ?, points = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [awayWins, awayLosses, awayTies, awayPoints, awayTeamId]);
  }

  // Simulate an entire season
  static async simulateSeason(leagueId: string): Promise<void> {
    // Get all scheduled games in the league
    const games = await database.all(`
      SELECT * FROM games 
      WHERE leagueId = ? AND status = 'scheduled'
      ORDER BY scheduledDate ASC
    `, [leagueId]);

    console.log(`🎮 Simulating ${games.length} games for the season...`);

    for (const game of games) {
      await this.simulateGame(game.id);
      console.log(`✅ Simulated: ${game.homeTeamId} vs ${game.awayTeamId}`);
    }

    console.log(`🏆 Season simulation completed!`);
  }
}