import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { database } from '../database/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { CreateLeagueRequest } from '../types/index.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const leagues = await database.all(`
      SELECT l.*, u.firstName || ' ' || u.lastName as adminName
      FROM leagues l
      JOIN users u ON l.adminId = u.id
      ORDER BY l.createdAt DESC
    `);
    
    res.json({ leagues });
  } catch (error) {
    console.error('Get leagues error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const league = await database.get(`
      SELECT l.*, u.firstName || ' ' || u.lastName as adminName
      FROM leagues l
      JOIN users u ON l.adminId = u.id
      WHERE l.id = ?
    `, [id]);

    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }

    const teams = await database.all(`
      SELECT t.*, u.firstName || ' ' || u.lastName as managerName
      FROM teams t
      JOIN users u ON t.managerId = u.id
      WHERE t.leagueId = ?
      ORDER BY t.points DESC, t.wins DESC
    `, [id]);

    res.json({ league, teams });
  } catch (error) {
    console.error('Get league error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { name, sport, season, description, maxTeams, registrationDeadline, startDate, endDate, applicationFee = 25.00 }: CreateLeagueRequest = req.body;

    if (!name || !sport || !season || !maxTeams || !registrationDeadline || !startDate || !endDate) {
      return res.status(400).json({ error: 'Required fields missing' });
    }

    const leagueId = uuidv4();
    const adminId = req.user!.userId;

    await database.run(`
      INSERT INTO leagues (id, name, sport, season, description, maxTeams, registrationDeadline, startDate, endDate, adminId, applicationFee)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [leagueId, name, sport, season, description || null, maxTeams, registrationDeadline, startDate, endDate, adminId, applicationFee]);

    const league = await database.get('SELECT * FROM leagues WHERE id = ?', [leagueId]);
    
    res.status(201).json({
      message: 'League created successfully',
      league
    });
  } catch (error) {
    console.error('Create league error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, sport, season, description, maxTeams, registrationDeadline, startDate, endDate, applicationFee } = req.body;

    const league = await database.get('SELECT * FROM leagues WHERE id = ?', [id]);
    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }

    if (league.adminId !== req.user!.userId) {
      return res.status(403).json({ error: 'Not authorized to update this league' });
    }

    await database.run(`
      UPDATE leagues 
      SET name = ?, sport = ?, season = ?, description = ?, maxTeams = ?, 
          registrationDeadline = ?, startDate = ?, endDate = ?, applicationFee = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [name, sport, season, description, maxTeams, registrationDeadline, startDate, endDate, applicationFee, id]);

    const updatedLeague = await database.get('SELECT * FROM leagues WHERE id = ?', [id]);
    
    res.json({
      message: 'League updated successfully',
      league: updatedLeague
    });
  } catch (error) {
    console.error('Update league error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const league = await database.get('SELECT * FROM leagues WHERE id = ?', [id]);
    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }

    if (league.adminId !== req.user!.userId) {
      return res.status(403).json({ error: 'Not authorized to delete this league' });
    }

    await database.run('DELETE FROM leagues WHERE id = ?', [id]);
    
    res.json({ message: 'League deleted successfully' });
  } catch (error) {
    console.error('Delete league error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;