import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { database } from './database/index.js';

const seedData = async () => {
  console.log('🌱 Starting database seeding...');

  try {
    // Create fake users (players and managers)
    const users = [
      // Managers
      { email: 'coach.smith@email.com', password: 'password123', firstName: 'John', lastName: 'Smith', role: 'manager' },
      { email: 'coach.jones@email.com', password: 'password123', firstName: 'Sarah', lastName: 'Jones', role: 'manager' },
      { email: 'coach.wilson@email.com', password: 'password123', firstName: 'Mike', lastName: 'Wilson', role: 'manager' },
      { email: 'coach.brown@email.com', password: 'password123', firstName: 'Lisa', lastName: 'Brown', role: 'manager' },
      
      // Players for Team 1 (Thunder Bolts)
      { email: 'alex.rodriguez@email.com', password: 'password123', firstName: 'Alex', lastName: 'Rodriguez', role: 'player' },
      { email: 'marcus.johnson@email.com', password: 'password123', firstName: 'Marcus', lastName: 'Johnson', role: 'player' },
      { email: 'emma.davis@email.com', password: 'password123', firstName: 'Emma', lastName: 'Davis', role: 'player' },
      { email: 'carlos.martinez@email.com', password: 'password123', firstName: 'Carlos', lastName: 'Martinez', role: 'player' },
      { email: 'sophia.anderson@email.com', password: 'password123', firstName: 'Sophia', lastName: 'Anderson', role: 'player' },
      { email: 'james.taylor@email.com', password: 'password123', firstName: 'James', lastName: 'Taylor', role: 'player' },
      
      // Players for Team 2 (Fire Dragons)
      { email: 'olivia.garcia@email.com', password: 'password123', firstName: 'Olivia', lastName: 'Garcia', role: 'player' },
      { email: 'ryan.thomas@email.com', password: 'password123', firstName: 'Ryan', lastName: 'Thomas', role: 'player' },
      { email: 'ava.white@email.com', password: 'password123', firstName: 'Ava', lastName: 'White', role: 'player' },
      { email: 'noah.harris@email.com', password: 'password123', firstName: 'Noah', lastName: 'Harris', role: 'player' },
      { email: 'mia.clark@email.com', password: 'password123', firstName: 'Mia', lastName: 'Clark', role: 'player' },
      { email: 'ethan.lewis@email.com', password: 'password123', firstName: 'Ethan', lastName: 'Lewis', role: 'player' },
      
      // Players for Team 3 (Storm Eagles)
      { email: 'isabella.walker@email.com', password: 'password123', firstName: 'Isabella', lastName: 'Walker', role: 'player' },
      { email: 'liam.hall@email.com', password: 'password123', firstName: 'Liam', lastName: 'Hall', role: 'player' },
      { email: 'charlotte.young@email.com', password: 'password123', firstName: 'Charlotte', lastName: 'Young', role: 'player' },
      { email: 'william.king@email.com', password: 'password123', firstName: 'William', lastName: 'King', role: 'player' },
      { email: 'amelia.wright@email.com', password: 'password123', firstName: 'Amelia', lastName: 'Wright', role: 'player' },
      { email: 'benjamin.lopez@email.com', password: 'password123', firstName: 'Benjamin', lastName: 'Lopez', role: 'player' },
      
      // Players for Team 4 (Lightning Sharks)
      { email: 'harper.hill@email.com', password: 'password123', firstName: 'Harper', lastName: 'Hill', role: 'player' },
      { email: 'mason.green@email.com', password: 'password123', firstName: 'Mason', lastName: 'Green', role: 'player' },
      { email: 'evelyn.adams@email.com', password: 'password123', firstName: 'Evelyn', lastName: 'Adams', role: 'player' },
      { email: 'logan.baker@email.com', password: 'password123', firstName: 'Logan', lastName: 'Baker', role: 'player' },
      { email: 'abigail.gonzalez@email.com', password: 'password123', firstName: 'Abigail', lastName: 'Gonzalez', role: 'player' },
      { email: 'jacob.nelson@email.com', password: 'password123', firstName: 'Jacob', lastName: 'Nelson', role: 'player' },
    ];

    // Hash passwords and insert users
    const userIds: { [key: string]: string } = {};
    for (const user of users) {
      const hashedPassword = await bcrypt.hash(user.password, 12);
      const userId = uuidv4();
      userIds[user.email] = userId;
      
      await database.run(
        'INSERT INTO users (id, email, password, firstName, lastName, role) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, user.email, hashedPassword, user.firstName, user.lastName, user.role]
      );
    }

    console.log('✅ Created users');

    // Find an existing league or create one
    let league = await database.get('SELECT * FROM leagues LIMIT 1');
    
    if (!league) {
      const leagueId = uuidv4();
      const adminUser = await database.get('SELECT * FROM users WHERE role = "admin" LIMIT 1');
      
      if (adminUser) {
        await database.run(`
          INSERT INTO leagues (id, name, sport, season, description, maxTeams, registrationDeadline, startDate, endDate, adminId)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          leagueId,
          'Summer Soccer League',
          'Soccer',
          'Summer 2024',
          'Competitive adult soccer league for all skill levels',
          8,
          '2024-06-01 23:59:59',
          '2024-06-15',
          '2024-08-30',
          adminUser.id
        ]);
        
        league = await database.get('SELECT * FROM leagues WHERE id = ?', [leagueId]);
        console.log('✅ Created sample league');
      }
    }

    if (!league) {
      console.log('❌ No league found and no admin user to create one');
      return;
    }

    // Create teams
    const teams = [
      { name: 'Thunder Bolts', managerEmail: 'coach.smith@email.com', color: '#3B82F6' },
      { name: 'Fire Dragons', managerEmail: 'coach.jones@email.com', color: '#EF4444' },
      { name: 'Storm Eagles', managerEmail: 'coach.wilson@email.com', color: '#10B981' },
      { name: 'Lightning Sharks', managerEmail: 'coach.brown@email.com', color: '#F59E0B' },
    ];

    const teamIds: { [key: string]: string } = {};
    for (const team of teams) {
      const teamId = uuidv4();
      const managerId = userIds[team.managerEmail];
      teamIds[team.name] = teamId;
      
      await database.run(
        'INSERT INTO teams (id, name, leagueId, managerId, maxPlayers) VALUES (?, ?, ?, ?, ?)',
        [teamId, team.name, league.id, managerId, 20]
      );
    }

    console.log('✅ Created teams');

    // Assign players to teams
    const playerAssignments = [
      // Thunder Bolts
      { playerEmail: 'alex.rodriguez@email.com', teamName: 'Thunder Bolts', jerseyNumber: 10, position: 'Forward' },
      { playerEmail: 'marcus.johnson@email.com', teamName: 'Thunder Bolts', jerseyNumber: 7, position: 'Midfielder' },
      { playerEmail: 'emma.davis@email.com', teamName: 'Thunder Bolts', jerseyNumber: 3, position: 'Defender' },
      { playerEmail: 'carlos.martinez@email.com', teamName: 'Thunder Bolts', jerseyNumber: 1, position: 'Goalkeeper' },
      { playerEmail: 'sophia.anderson@email.com', teamName: 'Thunder Bolts', jerseyNumber: 11, position: 'Forward' },
      { playerEmail: 'james.taylor@email.com', teamName: 'Thunder Bolts', jerseyNumber: 5, position: 'Defender' },
      
      // Fire Dragons
      { playerEmail: 'olivia.garcia@email.com', teamName: 'Fire Dragons', jerseyNumber: 9, position: 'Forward' },
      { playerEmail: 'ryan.thomas@email.com', teamName: 'Fire Dragons', jerseyNumber: 8, position: 'Midfielder' },
      { playerEmail: 'ava.white@email.com', teamName: 'Fire Dragons', jerseyNumber: 4, position: 'Defender' },
      { playerEmail: 'noah.harris@email.com', teamName: 'Fire Dragons', jerseyNumber: 1, position: 'Goalkeeper' },
      { playerEmail: 'mia.clark@email.com', teamName: 'Fire Dragons', jerseyNumber: 12, position: 'Forward' },
      { playerEmail: 'ethan.lewis@email.com', teamName: 'Fire Dragons', jerseyNumber: 6, position: 'Midfielder' },
      
      // Storm Eagles
      { playerEmail: 'isabella.walker@email.com', teamName: 'Storm Eagles', jerseyNumber: 10, position: 'Forward' },
      { playerEmail: 'liam.hall@email.com', teamName: 'Storm Eagles', jerseyNumber: 14, position: 'Midfielder' },
      { playerEmail: 'charlotte.young@email.com', teamName: 'Storm Eagles', jerseyNumber: 2, position: 'Defender' },
      { playerEmail: 'william.king@email.com', teamName: 'Storm Eagles', jerseyNumber: 1, position: 'Goalkeeper' },
      { playerEmail: 'amelia.wright@email.com', teamName: 'Storm Eagles', jerseyNumber: 15, position: 'Forward' },
      { playerEmail: 'benjamin.lopez@email.com', teamName: 'Storm Eagles', jerseyNumber: 13, position: 'Defender' },
      
      // Lightning Sharks
      { playerEmail: 'harper.hill@email.com', teamName: 'Lightning Sharks', jerseyNumber: 9, position: 'Forward' },
      { playerEmail: 'mason.green@email.com', teamName: 'Lightning Sharks', jerseyNumber: 16, position: 'Midfielder' },
      { playerEmail: 'evelyn.adams@email.com', teamName: 'Lightning Sharks', jerseyNumber: 17, position: 'Defender' },
      { playerEmail: 'logan.baker@email.com', teamName: 'Lightning Sharks', jerseyNumber: 1, position: 'Goalkeeper' },
      { playerEmail: 'abigail.gonzalez@email.com', teamName: 'Lightning Sharks', jerseyNumber: 18, position: 'Forward' },
      { playerEmail: 'jacob.nelson@email.com', teamName: 'Lightning Sharks', jerseyNumber: 19, position: 'Midfielder' },
    ];

    for (const assignment of playerAssignments) {
      const playerId = uuidv4();
      const userId = userIds[assignment.playerEmail];
      const teamId = teamIds[assignment.teamName];
      
      await database.run(
        'INSERT INTO players (id, userId, teamId, jerseyNumber, position) VALUES (?, ?, ?, ?, ?)',
        [playerId, userId, teamId, assignment.jerseyNumber, assignment.position]
      );
    }

    console.log('✅ Assigned players to teams');

    // Create some sample games
    const games = [
      {
        homeTeam: 'Thunder Bolts',
        awayTeam: 'Fire Dragons',
        date: '2024-06-20 19:00:00',
        location: 'Central Sports Complex Field A',
        homeScore: 2,
        awayScore: 1,
        status: 'completed'
      },
      {
        homeTeam: 'Storm Eagles',
        awayTeam: 'Lightning Sharks',
        date: '2024-06-21 19:00:00',
        location: 'Central Sports Complex Field B',
        homeScore: 0,
        awayScore: 3,
        status: 'completed'
      },
      {
        homeTeam: 'Thunder Bolts',
        awayTeam: 'Storm Eagles',
        date: '2024-06-27 19:00:00',
        location: 'West Park Stadium',
        status: 'scheduled'
      },
      {
        homeTeam: 'Fire Dragons',
        awayTeam: 'Lightning Sharks',
        date: '2024-06-28 19:00:00',
        location: 'East Side Fields',
        status: 'scheduled'
      }
    ];

    for (const game of games) {
      const gameId = uuidv4();
      const homeTeamId = teamIds[game.homeTeam];
      const awayTeamId = teamIds[game.awayTeam];
      
      await database.run(
        'INSERT INTO games (id, leagueId, homeTeamId, awayTeamId, scheduledDate, location, homeScore, awayScore, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [gameId, league.id, homeTeamId, awayTeamId, game.date, game.location, game.homeScore || null, game.awayScore || null, game.status]
      );
    }

    console.log('✅ Created sample games');

    // Update team standings based on completed games
    await database.run('UPDATE teams SET wins = 1, losses = 0, ties = 0, points = 3 WHERE id = ?', [teamIds['Thunder Bolts']]);
    await database.run('UPDATE teams SET wins = 0, losses = 1, ties = 0, points = 0 WHERE id = ?', [teamIds['Fire Dragons']]);
    await database.run('UPDATE teams SET wins = 1, losses = 0, ties = 0, points = 3 WHERE id = ?', [teamIds['Lightning Sharks']]);
    await database.run('UPDATE teams SET wins = 0, losses = 1, ties = 0, points = 0 WHERE id = ?', [teamIds['Storm Eagles']]);

    console.log('✅ Updated team standings');

    // Create sample payments
    const samplePayments = [
      { userEmail: 'alex.rodriguez@email.com', amount: 150.00, type: 'registration', status: 'completed', description: 'League registration fee' },
      { userEmail: 'marcus.johnson@email.com', amount: 150.00, type: 'registration', status: 'pending', description: 'League registration fee' },
      { userEmail: 'olivia.garcia@email.com', amount: 200.00, type: 'team_fee', status: 'completed', description: 'Team dues for season' },
      { userEmail: 'coach.smith@email.com', amount: 500.00, type: 'team_fee', status: 'completed', description: 'Team equipment and field fees' },
      { userEmail: 'ryan.thomas@email.com', amount: 75.00, type: 'player_fee', status: 'pending', description: 'Monthly player dues' },
      { userEmail: 'isabella.walker@email.com', amount: 125.00, type: 'equipment', status: 'completed', description: 'Team uniform and gear' },
      { userEmail: 'liam.hall@email.com', amount: 100.00, type: 'tournament', status: 'pending', description: 'Tournament entry fee' },
    ];

    for (const payment of samplePayments) {
      const paymentId = uuidv4();
      const userId = userIds[payment.userEmail];
      
      if (userId) {
        await database.run(`
          INSERT INTO payments (id, userId, leagueId, amount, type, status, paymentMethod, description, ${payment.status === 'completed' ? 'paidAt,' : ''} transactionId)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ${payment.status === 'completed' ? 'CURRENT_TIMESTAMP,' : ''} ?)
        `, [
          paymentId, 
          userId, 
          league.id, 
          payment.amount, 
          payment.type, 
          payment.status, 
          'credit_card', 
          payment.description,
          payment.status === 'completed' ? `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}` : null
        ]);
      }
    }

    console.log('✅ Created sample payments');

    // Create sample payment plans
    const paymentPlans = [
      {
        name: 'Basic Registration',
        description: 'Standard league registration with basic equipment',
        totalAmount: 150.00,
        installments: 1,
        frequency: 'one_time'
      },
      {
        name: 'Premium Team Package',
        description: 'Full team package with equipment, training, and tournament fees',
        totalAmount: 800.00,
        installments: 4,
        frequency: 'monthly'
      },
      {
        name: 'Player Monthly Dues',
        description: 'Monthly dues for active players',
        totalAmount: 300.00,
        installments: 12,
        frequency: 'monthly'
      }
    ];

    for (const plan of paymentPlans) {
      const planId = uuidv4();
      const installmentAmount = plan.totalAmount / plan.installments;
      
      await database.run(`
        INSERT INTO payment_plans (id, name, description, totalAmount, installments, installmentAmount, frequency, leagueId)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [planId, plan.name, plan.description, plan.totalAmount, plan.installments, installmentAmount, plan.frequency, league.id]);
    }

    console.log('✅ Created payment plans');

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`• ${users.length} users created`);
    console.log(`• ${teams.length} teams created`);
    console.log(`• ${playerAssignments.length} players assigned`);
    console.log(`• ${games.length} games scheduled`);
    console.log(`• ${samplePayments.length} sample payments created`);
    console.log(`• ${paymentPlans.length} payment plans created`);
    console.log('\n🔐 Sample login credentials:');
    console.log('Manager: coach.smith@email.com / password123');
    console.log('Player: alex.rodriguez@email.com / password123');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
  }
};

// Run seeding if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedData().then(() => {
    console.log('Seeding completed');
    process.exit(0);
  }).catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  });
}

export { seedData };