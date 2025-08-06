import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { database } from '../database/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { CreateGameRequest, UpdateGameScoreRequest } from '../types/index.js';
import { GameSimulator } from '../utils/gameSimulator.js';

const router = express.Router();

router.get('/league/:leagueId', async (req, res) => {
  try {
    const { leagueId } = req.params;
    
    const games = await database.all(`
      SELECT g.*, 
             ht.name as homeTeamName,
             at.name as awayTeamName,
             u.firstName || ' ' || u.lastName as refereeName
      FROM games g
      JOIN teams ht ON g.homeTeamId = ht.id
      JOIN teams at ON g.awayTeamId = at.id
      LEFT JOIN users u ON g.refereeId = u.id
      WHERE g.leagueId = ?
      ORDER BY g.scheduledDate ASC
    `, [leagueId]);
    
    res.json({ games });
  } catch (error) {
    console.error('Get games error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const game = await database.get(`
      SELECT g.*, 
             ht.name as homeTeamName,
             at.name as awayTeamName,
             u.firstName || ' ' || u.lastName as refereeName,
             l.name as leagueName
      FROM games g
      JOIN teams ht ON g.homeTeamId = ht.id
      JOIN teams at ON g.awayTeamId = at.id
      JOIN leagues l ON g.leagueId = l.id
      LEFT JOIN users u ON g.refereeId = u.id
      WHERE g.id = ?
    `, [id]);

    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    const events = await database.all(`
      SELECT ge.*, p.userId, u.firstName, u.lastName, t.name as teamName
      FROM game_events ge
      JOIN players p ON ge.playerId = p.id
      JOIN users u ON p.userId = u.id
      JOIN teams t ON ge.teamId = t.id
      WHERE ge.gameId = ?
      ORDER BY ge.minute ASC
    `, [id]);

    res.json({ game, events });
  } catch (error) {
    console.error('Get game error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { leagueId, homeTeamId, awayTeamId, scheduledDate, location }: CreateGameRequest = req.body;

    if (!leagueId || !homeTeamId || !awayTeamId || !scheduledDate || !location) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (homeTeamId === awayTeamId) {
      return res.status(400).json({ error: 'Home and away teams must be different' });
    }

    const homeTeam = await database.get('SELECT * FROM teams WHERE id = ? AND leagueId = ?', [homeTeamId, leagueId]);
    const awayTeam = await database.get('SELECT * FROM teams WHERE id = ? AND leagueId = ?', [awayTeamId, leagueId]);

    if (!homeTeam || !awayTeam) {
      return res.status(400).json({ error: 'Both teams must be in the specified league' });
    }

    const gameId = uuidv4();

    await database.run(`
      INSERT INTO games (id, leagueId, homeTeamId, awayTeamId, scheduledDate, location)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [gameId, leagueId, homeTeamId, awayTeamId, scheduledDate, location]);

    const game = await database.get('SELECT * FROM games WHERE id = ?', [gameId]);
    
    res.status(201).json({
      message: 'Game scheduled successfully',
      game
    });
  } catch (error) {
    console.error('Create game error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id/score', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const { homeScore, awayScore, status }: UpdateGameScoreRequest = req.body;

    const game = await database.get('SELECT * FROM games WHERE id = ?', [id]);
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    if (homeScore < 0 || awayScore < 0) {
      return res.status(400).json({ error: 'Scores cannot be negative' });
    }

    await database.run(`
      UPDATE games 
      SET homeScore = ?, awayScore = ?, status = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [homeScore, awayScore, status, id]);

    if (status === 'completed') {
      const homeTeam = await database.get('SELECT * FROM teams WHERE id = ?', [game.homeTeamId]);
      const awayTeam = await database.get('SELECT * FROM teams WHERE id = ?', [game.awayTeamId]);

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
      `, [homeWins, homeLosses, homeTies, homePoints, game.homeTeamId]);

      await database.run(`
        UPDATE teams 
        SET wins = ?, losses = ?, ties = ?, points = ?, updatedAt = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [awayWins, awayLosses, awayTies, awayPoints, game.awayTeamId]);
    }

    const updatedGame = await database.get('SELECT * FROM games WHERE id = ?', [id]);
    
    res.json({
      message: 'Game score updated successfully',
      game: updatedGame
    });
  } catch (error) {
    console.error('Update game score error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/events', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const { playerId, teamId, eventType, minute, description } = req.body;

    const game = await database.get('SELECT * FROM games WHERE id = ?', [id]);
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    const player = await database.get('SELECT * FROM players WHERE id = ? AND teamId = ?', [playerId, teamId]);
    if (!player) {
      return res.status(400).json({ error: 'Player not found on specified team' });
    }

    if (teamId !== game.homeTeamId && teamId !== game.awayTeamId) {
      return res.status(400).json({ error: 'Team is not playing in this game' });
    }

    const eventId = uuidv4();

    await database.run(`
      INSERT INTO game_events (id, gameId, playerId, teamId, eventType, minute, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [eventId, id, playerId, teamId, eventType, minute, description || null]);
    
    res.status(201).json({ message: 'Game event added successfully' });
  } catch (error) {
    console.error('Add game event error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/simulate', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const game = await database.get('SELECT * FROM games WHERE id = ?', [id]);
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    if (game.status !== 'scheduled') {
      return res.status(400).json({ error: 'Game has already been played or is not scheduled' });
    }

    console.log(`🎮 Simulating game: ${id}`);
    const result = await GameSimulator.simulateGame(id);
    
    res.json({
      message: 'Game simulated successfully',
      result: {
        homeScore: result.homeScore,
        awayScore: result.awayScore,
        events: result.events.length,
        playerStats: result.playerStats.length
      }
    });
  } catch (error) {
    console.error('Simulate game error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/league/:leagueId/simulate-season', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { leagueId } = req.params;
    
    const league = await database.get('SELECT * FROM leagues WHERE id = ?', [leagueId]);
    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }

    console.log(`🏆 Simulating entire season for league: ${leagueId}`);
    await GameSimulator.simulateSeason(leagueId);
    
    res.json({
      message: 'Season simulated successfully',
      leagueId
    });
  } catch (error) {
    console.error('Simulate season error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;