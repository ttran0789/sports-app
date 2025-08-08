import express from 'express';
import { database } from '../database/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { SimulationService } from '../services/simulationService.js';

const router = express.Router();
const simulationService = new SimulationService(database);

// Get all players across all teams (admin only)
router.get('/players', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const players = await database.all(`
      SELECT p.*, 
             u.firstName,
             u.lastName,
             u.email,
             t.name as teamName,
             l.name as leagueName
      FROM players p
      JOIN users u ON p.userId = u.id
      LEFT JOIN teams t ON p.teamId = t.id
      LEFT JOIN leagues l ON t.leagueId = l.id
      ORDER BY l.name, t.name, u.lastName, u.firstName
    `);
    
    res.json({ players });
  } catch (error) {
    console.error('Get all players error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all users (admin only)
router.get('/users', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const users = await database.all(`
      SELECT id, email, firstName, lastName, role, createdAt, updatedAt
      FROM users
      ORDER BY role, lastName, firstName
    `);
    
    res.json({ users });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all applications (admin only)
router.get('/applications', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const applications = await database.all(`
      SELECT 
        pa.*,
        u.firstName,
        u.lastName,
        u.email,
        t.name as teamName,
        l.name as leagueName,
        reviewer.firstName as reviewerFirstName,
        reviewer.lastName as reviewerLastName
      FROM player_applications pa
      JOIN users u ON pa.userId = u.id
      LEFT JOIN teams t ON pa.teamId = t.id
      LEFT JOIN leagues l ON pa.leagueId = l.id
      LEFT JOIN users reviewer ON pa.reviewedBy = reviewer.id
      ORDER BY pa.status, pa.createdAt DESC
    `);

    res.json({ applications });
  } catch (error) {
    console.error('Error fetching all applications:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Simulate leagues, teams, players and games (admin only)
router.post('/simulate', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const {
      leagueCount = 3,
      teamsPerLeague = 8,
      playersPerTeam = 10,
      gamesPerTeam = 6,
      startDate,
      endDate
    } = req.body;

    const results = await simulationService.simulate({
      leagueCount,
      teamsPerLeague,
      playersPerTeam,
      gamesPerTeam,
      startDate,
      endDate
    });

    res.json({
      message: 'Simulation completed successfully',
      results
    });
  } catch (error) {
    console.error('Simulation error:', error);
    res.status(500).json({ error: 'Failed to run simulation' });
  }
});

// Clear simulated data (admin only)
router.delete('/simulate', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    await simulationService.clearSimulatedData();
    res.json({ message: 'Simulated data cleared successfully' });
  } catch (error) {
    console.error('Clear simulation error:', error);
    res.status(500).json({ error: 'Failed to clear simulated data' });
  }
});

export default router;