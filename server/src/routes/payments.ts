import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { database } from '../database/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { CreatePaymentRequest, ProcessPaymentRequest, CreatePaymentPlanRequest } from '../types/index.js';

const router = express.Router();

// Get all payments for a user
router.get('/user/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user can access these payments (only their own or admin)
    if (req.user!.userId !== userId && req.user!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to view these payments' });
    }

    const payments = await database.all(`
      SELECT p.*, 
             l.name as leagueName,
             t.name as teamName,
             u.firstName || ' ' || u.lastName as payerName
      FROM payments p
      LEFT JOIN leagues l ON p.leagueId = l.id
      LEFT JOIN teams t ON p.teamId = t.id
      JOIN users u ON p.userId = u.id
      WHERE p.userId = ?
      ORDER BY p.createdAt DESC
    `, [userId]);

    res.json({ payments });
  } catch (error) {
    console.error('Get user payments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all payments for a team (managers and admins only)
router.get('/team/:teamId', authenticateToken, requireRole(['admin', 'manager']), async (req, res) => {
  try {
    const { teamId } = req.params;

    const payments = await database.all(`
      SELECT p.*, 
             l.name as leagueName,
             t.name as teamName,
             u.firstName || ' ' || u.lastName as payerName
      FROM payments p
      LEFT JOIN leagues l ON p.leagueId = l.id
      LEFT JOIN teams t ON p.teamId = t.id
      JOIN users u ON p.userId = u.id
      WHERE p.teamId = ?
      ORDER BY p.createdAt DESC
    `, [teamId]);

    res.json({ payments });
  } catch (error) {
    console.error('Get team payments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all payments for a league (admin only)
router.get('/league/:leagueId', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { leagueId } = req.params;

    const payments = await database.all(`
      SELECT p.*, 
             l.name as leagueName,
             t.name as teamName,
             u.firstName || ' ' || u.lastName as payerName
      FROM payments p
      LEFT JOIN leagues l ON p.leagueId = l.id
      LEFT JOIN teams t ON p.teamId = t.id
      JOIN users u ON p.userId = u.id
      WHERE p.leagueId = ?
      ORDER BY p.createdAt DESC
    `, [leagueId]);

    // Get payment summary
    const summary = await database.get(`
      SELECT 
        COUNT(*) as totalPayments,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as totalRevenue,
        SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) as pendingAmount,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completedPayments,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pendingPayments
      FROM payments
      WHERE leagueId = ?
    `, [leagueId]);

    res.json({ payments, summary });
  } catch (error) {
    console.error('Get league payments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create a new payment
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { userId, teamId, leagueId, amount, type, paymentMethod, description, dueDate }: CreatePaymentRequest = req.body;

    if (!userId || !amount || !type || !paymentMethod) {
      return res.status(400).json({ error: 'Required fields missing' });
    }

    // Validate user exists
    const user = await database.get('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Validate team if provided
    if (teamId) {
      const team = await database.get('SELECT id FROM teams WHERE id = ?', [teamId]);
      if (!team) {
        return res.status(404).json({ error: 'Team not found' });
      }
    }

    // Validate league if provided
    if (leagueId) {
      const league = await database.get('SELECT id FROM leagues WHERE id = ?', [leagueId]);
      if (!league) {
        return res.status(404).json({ error: 'League not found' });
      }
    }

    const paymentId = uuidv4();

    await database.run(`
      INSERT INTO payments (id, userId, teamId, leagueId, amount, type, paymentMethod, description, dueDate)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [paymentId, userId, teamId || null, leagueId || null, amount, type, paymentMethod, description || null, dueDate || null]);

    const payment = await database.get('SELECT * FROM payments WHERE id = ?', [paymentId]);

    res.status(201).json({
      message: 'Payment created successfully',
      payment
    });
  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Process a payment (simulate payment processing)
router.post('/:id/process', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { transactionId, paymentMethod }: ProcessPaymentRequest = req.body;

    if (!transactionId) {
      return res.status(400).json({ error: 'Transaction ID is required' });
    }

    const payment = await database.get('SELECT * FROM payments WHERE id = ?', [id]);
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    if (payment.status !== 'pending') {
      return res.status(400).json({ error: 'Payment has already been processed' });
    }

    // Simulate payment processing (in real app, integrate with Stripe, PayPal, etc.)
    const success = Math.random() > 0.1; // 90% success rate for demo

    if (success) {
      await database.run(`
        UPDATE payments 
        SET status = 'completed', transactionId = ?, paymentMethod = ?, paidAt = CURRENT_TIMESTAMP, updatedAt = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [transactionId, paymentMethod, id]);

      // Generate invoice
      await createInvoice(id, payment.amount);

      res.json({
        message: 'Payment processed successfully',
        status: 'completed',
        transactionId
      });
    } else {
      await database.run(`
        UPDATE payments 
        SET status = 'failed', updatedAt = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [id]);

      res.status(400).json({
        message: 'Payment processing failed',
        status: 'failed'
      });
    }
  } catch (error) {
    console.error('Process payment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get payment plans
router.get('/plans', async (req, res) => {
  try {
    const { leagueId, teamId } = req.query;
    
    let query = 'SELECT * FROM payment_plans WHERE isActive = 1';
    const params: any[] = [];
    
    if (leagueId) {
      query += ' AND leagueId = ?';
      params.push(leagueId);
    }
    
    if (teamId) {
      query += ' AND teamId = ?';
      params.push(teamId);
    }
    
    query += ' ORDER BY createdAt DESC';

    const plans = await database.all(query, params);
    res.json({ plans });
  } catch (error) {
    console.error('Get payment plans error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create payment plan (admins only)
router.post('/plans', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { name, description, totalAmount, installments, frequency, leagueId, teamId }: CreatePaymentPlanRequest = req.body;

    if (!name || !totalAmount || !installments) {
      return res.status(400).json({ error: 'Required fields missing' });
    }

    const installmentAmount = totalAmount / installments;
    const planId = uuidv4();

    await database.run(`
      INSERT INTO payment_plans (id, name, description, totalAmount, installments, installmentAmount, frequency, leagueId, teamId)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [planId, name, description || null, totalAmount, installments, installmentAmount, frequency, leagueId || null, teamId || null]);

    const plan = await database.get('SELECT * FROM payment_plans WHERE id = ?', [planId]);

    res.status(201).json({
      message: 'Payment plan created successfully',
      plan
    });
  } catch (error) {
    console.error('Create payment plan error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get payment statistics (admin only)
router.get('/stats', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const stats = await database.get(`
      SELECT 
        COUNT(*) as totalPayments,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as totalRevenue,
        SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) as pendingAmount,
        SUM(CASE WHEN status = 'failed' THEN amount ELSE 0 END) as failedAmount,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completedPayments,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pendingPayments,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failedPayments,
        AVG(amount) as averagePayment
      FROM payments
    `);

    // Payment breakdown by type
    const typeBreakdown = await database.all(`
      SELECT 
        type,
        COUNT(*) as count,
        SUM(amount) as totalAmount,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as paidAmount
      FROM payments
      GROUP BY type
      ORDER BY totalAmount DESC
    `);

    // Monthly revenue
    const monthlyRevenue = await database.all(`
      SELECT 
        strftime('%Y-%m', paidAt) as month,
        SUM(amount) as revenue,
        COUNT(*) as transactions
      FROM payments
      WHERE status = 'completed' AND paidAt IS NOT NULL
      GROUP BY strftime('%Y-%m', paidAt)
      ORDER BY month DESC
      LIMIT 12
    `);

    res.json({
      overview: stats,
      typeBreakdown,
      monthlyRevenue
    });
  } catch (error) {
    console.error('Get payment stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to create invoice
async function createInvoice(paymentId: string, amount: number) {
  const invoiceId = uuidv4();
  const invoiceNumber = `INV-${Date.now()}`;
  const taxAmount = amount * 0.08; // 8% tax
  const totalAmount = amount + taxAmount;

  await database.run(`
    INSERT INTO invoices (id, paymentId, invoiceNumber, amount, taxAmount, totalAmount, status)
    VALUES (?, ?, ?, ?, ?, ?, 'paid')
  `, [invoiceId, paymentId, invoiceNumber, amount, taxAmount, totalAmount]);
}

export default router;