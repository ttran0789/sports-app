import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { database } from '../database/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { CreateTeamRequest } from '../types/index.js';

const router = express.Router();

// Get all teams (admin only)
router.get('/', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const teams = await database.all(`
      SELECT t.*, 
             u.firstName || ' ' || u.lastName as managerName,
             l.name as leagueName,
             COUNT(p.id) as playerCount
      FROM teams t
      JOIN users u ON t.managerId = u.id
      JOIN leagues l ON t.leagueId = l.id
      LEFT JOIN players p ON t.id = p.teamId
      GROUP BY t.id
      ORDER BY l.name, t.name
    `);
    
    res.json({ teams });
  } catch (error) {
    console.error('Get all teams error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/league/:leagueId', async (req, res) => {
  try {
    const { leagueId } = req.params;
    
    const teams = await database.all(`
      SELECT t.*, u.firstName || ' ' || u.lastName as managerName,
             COUNT(p.id) as playerCount
      FROM teams t
      JOIN users u ON t.managerId = u.id
      LEFT JOIN players p ON t.id = p.teamId
      WHERE t.leagueId = ?
      GROUP BY t.id
      ORDER BY t.points DESC, t.wins DESC
    `, [leagueId]);
    
    res.json({ teams });
  } catch (error) {
    console.error('Get teams error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get player's team (for authenticated users)
router.get('/my-team', authenticateToken, async (req, res) => {
  try {
    const { user } = req;
    
    const playerTeam = await database.get(`
      SELECT t.*, 
             u.firstName || ' ' || u.lastName as managerName,
             l.name as leagueName,
             l.id as leagueId,
             p.id as playerId,
             p.position,
             p.jerseyNumber,
             p.emergencyContact,
             p.emergencyPhone
      FROM players p
      JOIN teams t ON p.teamId = t.id
      JOIN users u ON t.managerId = u.id
      JOIN leagues l ON t.leagueId = l.id
      WHERE p.userId = ?
    `, [user.userId]);

    if (!playerTeam) {
      return res.json({ team: null, message: 'You are not currently on any team' });
    }

    // Get all teammates
    const teammates = await database.all(`
      SELECT p.*, u.firstName, u.lastName, u.email
      FROM players p
      JOIN users u ON p.userId = u.id
      WHERE p.teamId = ? AND p.userId != ?
      ORDER BY p.jerseyNumber ASC
    `, [playerTeam.id, user.userId]);

    res.json({ 
      team: playerTeam, 
      teammates 
    });
  } catch (error) {
    console.error('Get my team error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const team = await database.get(`
      SELECT t.*, u.firstName || ' ' || u.lastName as managerName, l.name as leagueName
      FROM teams t
      JOIN users u ON t.managerId = u.id
      JOIN leagues l ON t.leagueId = l.id
      WHERE t.id = ?
    `, [id]);

    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const players = await database.all(`
      SELECT p.*, u.firstName, u.lastName, u.email
      FROM players p
      JOIN users u ON p.userId = u.id
      WHERE p.teamId = ?
      ORDER BY p.jerseyNumber ASC
    `, [id]);

    res.json({ team, players });
  } catch (error) {
    console.error('Get team error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', authenticateToken, async (req, res) => {
  try {
    const { name, leagueId, maxPlayers = 20 }: CreateTeamRequest = req.body;

    if (!name || !leagueId) {
      return res.status(400).json({ error: 'Team name and league are required' });
    }

    const league = await database.get('SELECT * FROM leagues WHERE id = ?', [leagueId]);
    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }

    const teamCount = await database.get(
      'SELECT COUNT(*) as count FROM teams WHERE leagueId = ?',
      [leagueId]
    );

    if (teamCount.count >= league.maxTeams) {
      return res.status(400).json({ error: 'League is full' });
    }

    const existingTeam = await database.get(
      'SELECT id FROM teams WHERE name = ? AND leagueId = ?',
      [name, leagueId]
    );

    if (existingTeam) {
      return res.status(400).json({ error: 'Team name already exists in this league' });
    }

    const teamId = uuidv4();
    const managerId = req.user!.userId;

    await database.run(`
      INSERT INTO teams (id, name, leagueId, managerId, maxPlayers)
      VALUES (?, ?, ?, ?, ?)
    `, [teamId, name, leagueId, managerId, maxPlayers]);

    const team = await database.get('SELECT * FROM teams WHERE id = ?', [teamId]);
    
    res.status(201).json({
      message: 'Team created successfully',
      team
    });
  } catch (error) {
    console.error('Create team error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/players', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, jerseyNumber, position, emergencyContact, emergencyPhone } = req.body;

    const team = await database.get('SELECT * FROM teams WHERE id = ?', [id]);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    if (team.managerId !== req.user!.userId && req.user!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to add players to this team' });
    }

    const playerCount = await database.get(
      'SELECT COUNT(*) as count FROM players WHERE teamId = ?',
      [id]
    );

    if (playerCount.count >= team.maxPlayers) {
      return res.status(400).json({ error: 'Team is full' });
    }

    const existingPlayer = await database.get(
      'SELECT id FROM players WHERE userId = ? AND teamId = ?',
      [userId, id]
    );

    if (existingPlayer) {
      return res.status(400).json({ error: 'Player is already on this team' });
    }

    if (jerseyNumber) {
      const existingJersey = await database.get(
        'SELECT id FROM players WHERE teamId = ? AND jerseyNumber = ?',
        [id, jerseyNumber]
      );

      if (existingJersey) {
        return res.status(400).json({ error: 'Jersey number already taken' });
      }
    }

    const playerId = uuidv4();

    await database.run(`
      INSERT INTO players (id, userId, teamId, jerseyNumber, position, emergencyContact, emergencyPhone)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [playerId, userId, id, jerseyNumber || null, position || null, emergencyContact || null, emergencyPhone || null]);
    
    res.status(201).json({ message: 'Player added to team successfully' });
  } catch (error) {
    console.error('Add player error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id/players/:playerId', authenticateToken, async (req, res) => {
  try {
    const { id, playerId } = req.params;

    const team = await database.get('SELECT * FROM teams WHERE id = ?', [id]);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    if (team.managerId !== req.user!.userId && req.user!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to remove players from this team' });
    }

    const player = await database.get('SELECT * FROM players WHERE id = ? AND teamId = ?', [playerId, id]);
    if (!player) {
      return res.status(404).json({ error: 'Player not found on this team' });
    }

    await database.run('DELETE FROM players WHERE id = ?', [playerId]);
    
    res.json({ message: 'Player removed from team successfully' });
  } catch (error) {
    console.error('Remove player error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;