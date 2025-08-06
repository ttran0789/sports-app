import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { database } from '../database/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Get applications for a specific team (managers and admins)
router.get('/team/:teamId', authenticateToken, async (req, res) => {
  try {
    const { teamId } = req.params;
    const { user } = req;

    // Check if user is admin or manager of the team
    if (user.role !== 'admin') {
      const team = await database.get(
        'SELECT managerId FROM teams WHERE id = ?',
        [teamId]
      );
      if (!team || team.managerId !== user.userId) {
        return res.status(403).json({ error: 'Not authorized to view these applications' });
      }
    }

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
      WHERE pa.teamId = ?
      ORDER BY pa.createdAt DESC
    `, [teamId]);

    res.json({ applications });
  } catch (error) {
    console.error('Error fetching team applications:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get applications for a specific league (admins)
router.get('/league/:leagueId', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { leagueId } = req.params;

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
      WHERE pa.leagueId = ?
      ORDER BY pa.createdAt DESC
    `, [leagueId]);

    res.json({ applications });
  } catch (error) {
    console.error('Error fetching league applications:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's applications
router.get('/my-applications', authenticateToken, async (req, res) => {
  try {
    const { user } = req;

    const applications = await database.all(`
      SELECT 
        pa.*,
        t.name as teamName,
        l.name as leagueName,
        reviewer.firstName as reviewerFirstName,
        reviewer.lastName as reviewerLastName
      FROM player_applications pa
      LEFT JOIN teams t ON pa.teamId = t.id
      LEFT JOIN leagues l ON pa.leagueId = l.id
      LEFT JOIN users reviewer ON pa.reviewedBy = reviewer.id
      WHERE pa.userId = ?
      ORDER BY pa.createdAt DESC
    `, [user.userId]);

    res.json({ applications });
  } catch (error) {
    console.error('Error fetching user applications:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Apply to join a team
router.post('/team/:teamId', authenticateToken, async (req, res) => {
  try {
    const { teamId } = req.params;
    const { user } = req;
    const { 
      applicationText, 
      position, 
      experience, 
      emergencyContact, 
      emergencyPhone, 
      medicalInfo,
      // Payment information
      paymentMethod,
      cardNumber,
      expiryDate,
      cvv
    } = req.body;

    // Validate payment information
    if (!paymentMethod || !cardNumber || !expiryDate || !cvv) {
      return res.status(400).json({ error: 'Payment information is required for team applications' });
    }

    // Check if team exists and get league info
    const team = await database.get(
      'SELECT t.*, l.id as leagueId FROM teams t JOIN leagues l ON t.leagueId = l.id WHERE t.id = ?',
      [teamId]
    );
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    // Check if user already has a pending application for this team
    const existingApplication = await database.get(
      'SELECT id FROM player_applications WHERE userId = ? AND teamId = ? AND status = ?',
      [user.userId, teamId, 'pending']
    );
    if (existingApplication) {
      return res.status(400).json({ error: 'You already have a pending application for this team' });
    }

    // Check if user is already a player on this team
    const existingPlayer = await database.get(
      'SELECT id FROM players WHERE userId = ? AND teamId = ?',
      [user.userId, teamId]
    );
    if (existingPlayer) {
      return res.status(400).json({ error: 'You are already a member of this team' });
    }

    const applicationId = uuidv4();
    
    // Start transaction for application with payment
    await database.run('BEGIN TRANSACTION');
    
    try {
      // Insert application
      await database.run(`
        INSERT INTO player_applications (
          id, userId, teamId, leagueId, status, applicationText, 
          position, experience, emergencyContact, emergencyPhone, medicalInfo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        applicationId, user.userId, teamId, team.leagueId, 'pending', applicationText,
        position, experience, emergencyContact, emergencyPhone, medicalInfo
      ]);
      
      // Get league info to get application fee
      const leagueInfo = await database.get('SELECT applicationFee FROM leagues WHERE id = ?', [team.leagueId]);
      
      // Create payment record for team application
      const paymentId = uuidv4();
      const applicationFee = leagueInfo?.applicationFee || 25.00; // Use league's application fee
      
      await database.run(`
        INSERT INTO payments (
          id, userId, teamId, leagueId, amount, type, status, paymentMethod, 
          description, transactionId, dueDate, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `, [
        paymentId, 
        user.userId, 
        teamId,
        team.leagueId,
        applicationFee, 
        'team_fee', 
        'completed', // Mark as completed for demo purposes
        paymentMethod,
        `Team application fee for ${team.name}`,
        `team_app_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`, // Generate transaction ID
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days from now
      ]);
      
      await database.run('COMMIT');
      
      res.status(201).json({ 
        message: 'Application submitted successfully with payment processed',
        applicationId,
        payment: {
          id: paymentId,
          amount: applicationFee,
          status: 'completed'
        }
      });
    } catch (error) {
      await database.run('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Error creating team application:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Apply to join a league (free agent)
router.post('/league/:leagueId', authenticateToken, async (req, res) => {
  console.log('=== FREE AGENT APPLICATION START ===');
  console.log('User:', req.user);
  console.log('Params:', req.params);
  console.log('Body:', req.body);
  
  try {
    const { leagueId } = req.params;
    const { user } = req;
    const { 
      applicationText, 
      position, 
      experience, 
      emergencyContact, 
      emergencyPhone, 
      medicalInfo,
      // Payment information
      paymentMethod,
      cardNumber,
      expiryDate,
      cvv
    } = req.body;

    // Validate payment information
    if (!paymentMethod || !cardNumber || !expiryDate || !cvv) {
      console.log('Payment information missing');
      return res.status(400).json({ error: 'Payment information is required for league applications' });
    }

    console.log('Step 1: Checking if league exists...');
    // Check if league exists
    const league = await database.get('SELECT * FROM leagues WHERE id = ?', [leagueId]);
    console.log('League found:', league);
    if (!league) {
      console.log('League not found, returning 404');
      return res.status(404).json({ error: 'League not found' });
    }

    console.log('Step 2: Checking for existing application...');
    // Check if user already has a pending application for this league
    const existingApplication = await database.get(
      'SELECT id FROM player_applications WHERE userId = ? AND leagueId = ? AND teamId IS NULL AND status = ?',
      [user.userId, leagueId, 'pending']
    );
    console.log('Existing application:', existingApplication);
    if (existingApplication) {
      console.log('Existing application found, returning 400');
      return res.status(400).json({ error: 'You already have a pending application for this league' });
    }

    console.log('Step 3: Creating new application...');
    const applicationId = uuidv4();
    console.log('Generated application ID:', applicationId);
    
    console.log('Step 4: Starting transaction for application with payment...');
    await database.run('BEGIN TRANSACTION');
    
    try {
      // Insert application
      await database.run(`
        INSERT INTO player_applications (
          id, userId, leagueId, status, applicationText, 
          position, experience, emergencyContact, emergencyPhone, medicalInfo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        applicationId, user.userId, leagueId, 'pending', applicationText,
        position, experience, emergencyContact, emergencyPhone, medicalInfo
      ]);
      
      // Create payment record for league application
      const paymentId = uuidv4();
      const applicationFee = league.applicationFee || 25.00; // Use league's application fee
      
      console.log('Step 5: Creating payment record...');
      await database.run(`
        INSERT INTO payments (
          id, userId, leagueId, amount, type, status, paymentMethod, 
          description, transactionId, dueDate, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `, [
        paymentId, 
        user.userId, 
        leagueId,
        applicationFee, 
        'player_fee', 
        'completed', // Mark as completed for demo purposes
        paymentMethod,
        `League application fee for ${league.name}`,
        `app_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`, // Generate transaction ID
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days from now
      ]);
      
      await database.run('COMMIT');
      console.log('Step 6: Transaction committed successfully');
      
      res.status(201).json({ 
        message: 'Application submitted successfully with payment processed',
        applicationId,
        payment: {
          id: paymentId,
          amount: applicationFee,
          status: 'completed'
        }
      });
      console.log('=== FREE AGENT APPLICATION SUCCESS ===');
    } catch (error) {
      await database.run('ROLLBACK');
      console.error('Transaction failed, rolling back:', error);
      throw error;
    }
  } catch (error) {
    console.error('=== FREE AGENT APPLICATION ERROR ===');
    console.error('Error creating league application:', {
      error: error,
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      userId: req.user?.id,
      leagueId: req.params.leagueId,
      body: req.body
    });
    console.error('=== END ERROR ===');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Review an application (approve/reject)
router.post('/:applicationId/review', authenticateToken, async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { user } = req;
    const { status, notes } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be approved or rejected' });
    }

    // Get application details
    const application = await database.get(
      'SELECT * FROM player_applications WHERE id = ?',
      [applicationId]
    );
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ error: 'Application has already been reviewed' });
    }

    // Check authorization
    let canReview = user.role === 'admin';
    if (!canReview && application.teamId) {
      const team = await database.get(
        'SELECT managerId FROM teams WHERE id = ?',
        [application.teamId]
      );
      canReview = team && team.managerId === user.userId;
    }

    if (!canReview) {
      return res.status(403).json({ error: 'Not authorized to review this application' });
    }

    // Update application
    await database.run(`
      UPDATE player_applications 
      SET status = ?, reviewedBy = ?, reviewedAt = CURRENT_TIMESTAMP, notes = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [status, user.userId, notes, applicationId]);

    // If approved and it's a team application, create player record
    if (status === 'approved' && application.teamId) {
      const playerId = uuidv4();
      await database.run(`
        INSERT INTO players (id, userId, teamId, position, emergencyContact, emergencyPhone)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        playerId, application.userId, application.teamId, 
        application.position, application.emergencyContact, application.emergencyPhone
      ]);
    }

    res.json({ message: `Application ${status} successfully` });
  } catch (error) {
    console.error('Error reviewing application:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Withdraw an application
router.post('/:applicationId/withdraw', authenticateToken, async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { user } = req;

    const application = await database.get(
      'SELECT * FROM player_applications WHERE id = ? AND userId = ?',
      [applicationId, user.userId]
    );
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ error: 'Can only withdraw pending applications' });
    }

    await database.run(`
      UPDATE player_applications 
      SET status = 'withdrawn', updatedAt = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [applicationId]);

    res.json({ message: 'Application withdrawn successfully' });
  } catch (error) {
    console.error('Error withdrawing application:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;