import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { API_URL } from '../config';
import type { League, Team, Player, PlayerApplication, User } from '../types';
import Avatar from '../components/Avatar';
import { generateUserAvatar } from '../utils/avatars';

const Admin: React.FC = () => {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState<'leagues' | 'teams' | 'players' | 'applications' | 'users'>('leagues');
  const [leagues, setLeagues] = useState<League[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [applications, setApplications] = useState<PlayerApplication[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');  
  const [showCreateLeague, setShowCreateLeague] = useState(false);
  const [showSimulateModal, setShowSimulateModal] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [creating, setCreating] = useState(false);
  const [reviewingApplications, setReviewingApplications] = useState<Set<string>>(new Set());
  const [formData, setFormData] = useState({
    name: '',
    sport: '',
    season: '',
    description: '',
    maxTeams: 8,
    registrationDeadline: '',
    startDate: '',
    endDate: '',
    applicationFee: 25.00,
  });
  
  const [simulationOptions, setSimulationOptions] = useState({
    leagueCount: 3,
    teamsPerLeague: 8,
    playersPerTeam: 10,
    gamesPerTeam: 6,
  });

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    setError('');
    
    try {
      switch (activeTab) {
        case 'leagues':
          await fetchLeagues();
          break;
        case 'teams':
          await fetchAllTeams();
          break;
        case 'players':
          await fetchAllPlayers();
          break;
        case 'applications':
          await fetchAllApplications();
          break;
        case 'users':
          await fetchAllUsers();
          break;
      }
    } catch (err) {
      setError(`Failed to fetch ${activeTab}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchLeagues = async () => {
    const response = await fetch(`${API_URL}/api/leagues`);
    if (response.ok) {
      const data = await response.json();
      setLeagues(data.leagues);
    } else {
      throw new Error('Failed to fetch leagues');
    }
  };

  const fetchAllTeams = async () => {
    const response = await fetch(`${API_URL}/api/teams`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) {
      const data = await response.json();
      setTeams(data.teams);
    } else {
      throw new Error('Failed to fetch teams');
    }
  };

  const fetchAllPlayers = async () => {
    const response = await fetch(`${API_URL}/api/admin/players`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) {
      const data = await response.json();
      setPlayers(data.players);
    } else {
      throw new Error('Failed to fetch players');
    }
  };

  const fetchAllApplications = async () => {
    const response = await fetch(`${API_URL}/api/admin/applications`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) {
      const data = await response.json();
      setApplications(data.applications);
    } else {
      throw new Error('Failed to fetch applications');
    }
  };

  const fetchAllUsers = async () => {
    const response = await fetch(`${API_URL}/api/admin/users`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) {
      const data = await response.json();
      setUsers(data.users);
    } else {
      throw new Error('Failed to fetch users');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'maxTeams' ? parseInt(value) || 0 : 
              name === 'applicationFee' ? parseFloat(value) || 0 : value
    }));
  };

  const handleCreateLeague = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setCreating(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/leagues`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        setShowCreateLeague(false);
        setFormData({
          name: '',
          sport: '',
          season: '',
          description: '',
          maxTeams: 8,
          registrationDeadline: '',
          startDate: '',
          endDate: '',
          applicationFee: 25.00,
        });
        fetchLeagues(); // Refresh the list
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to create league');
      }
    } catch (err) {
      setError('Error creating league');
    } finally {
      setCreating(false);
    }
  };

  const deleteLeague = async (leagueId: string) => {
    if (!token || !confirm('Are you sure you want to delete this league?')) return;

    try {
      const response = await fetch(`${API_URL}/api/leagues/${leagueId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        fetchLeagues(); // Refresh the list
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to delete league');
      }
    } catch (err) {
      setError('Error deleting league');
    }
  };

  const seedDatabase = async () => {
    if (!confirm('This will add sample teams, players, and games to your database. Continue?')) return;

    try {
      const response = await fetch(`${API_URL}/api/seed`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        fetchLeagues(); // Refresh the list
        alert('Sample data added successfully! Check your leagues for new teams and players.');
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to add sample data');
      }
    } catch (err) {
      setError('Error adding sample data');
    }
  };

  const simulateData = async () => {
    if (!token) return;
    
    setSimulating(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/admin/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(simulationOptions),
      });

      if (response.ok) {
        const data = await response.json();
        setShowSimulateModal(false);
        fetchData(); // Refresh current tab data
        alert(`Simulation completed successfully!\n\nCreated:\n• ${data.results.leagues} leagues\n• ${data.results.teams} teams\n• ${data.results.players} players\n• ${data.results.games} games\n• ${data.results.managers} managers`);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to simulate data');
      }
    } catch (err) {
      setError('Error simulating data');
    } finally {
      setSimulating(false);
    }
  };

  const handleSimulationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setSimulationOptions(prev => ({
      ...prev,
      [name]: parseInt(value) || 0
    }));
  };

  const reviewApplication = async (applicationId: string, status: 'approved' | 'rejected', notes?: string) => {
    if (!token) return;

    setReviewingApplications(prev => new Set(prev).add(applicationId));

    try {
      const response = await fetch(`${API_URL}/api/applications/${applicationId}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status, notes }),
      });

      if (response.ok) {
        fetchAllApplications(); // Refresh the applications list
      } else {
        const errorData = await response.json();
        setError(errorData.error || `Failed to ${status} application`);
      }
    } catch (err) {
      setError(`Error ${status === 'approved' ? 'approving' : 'rejecting'} application`);
    } finally {
      setReviewingApplications(prev => {
        const newSet = new Set(prev);
        newSet.delete(applicationId);
        return newSet;
      });
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="text-center py-12">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
        <p className="text-gray-500">You need admin privileges to access this page.</p>
        <Link to="/leagues" className="text-blue-600 hover:text-blue-500 mt-4 inline-block">
          Back to Leagues
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">Admin Dashboard</h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage leagues, teams, and games across the platform
          </p>
        </div>
        <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none flex space-x-3">
          <button
            onClick={() => setShowSimulateModal(true)}
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-purple-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 sm:w-auto"
          >
            🎲 Simulate Data
          </button>
          <button
            onClick={seedDatabase}
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-green-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 sm:w-auto"
          >
            Add Sample Data
          </button>
          <button
            onClick={() => setShowCreateLeague(true)}
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:w-auto"
          >
            Create New League
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="mt-8">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            {[
              { id: 'leagues', name: 'Leagues', count: leagues.length },
              { id: 'teams', name: 'Teams', count: teams.length },
              { id: 'players', name: 'Players', count: players.length },
              { id: 'applications', name: 'Applications', count: applications.length },
              { id: 'users', name: 'Users', count: users.length },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                } whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm`}
              >
                {tab.name}
                {tab.count > 0 && (
                  <span className="ml-2 bg-gray-100 text-gray-900 py-0.5 px-2.5 rounded-full text-xs">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Simulation Modal */}
      {showSimulateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-10 mx-auto p-5 border w-full max-w-md shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">🎲 Simulate Test Data</h3>
              <p className="text-sm text-gray-600 mb-4">
                Generate realistic leagues, teams, players, and games for testing purposes.
              </p>
              <form onSubmit={(e) => { e.preventDefault(); simulateData(); }} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Number of Leagues</label>
                  <input
                    type="number"
                    name="leagueCount"
                    value={simulationOptions.leagueCount}
                    onChange={handleSimulationChange}
                    min="1"
                    max="10"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500 sm:text-sm"
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">Each league will have its own manager</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Teams per League</label>
                  <input
                    type="number"
                    name="teamsPerLeague"
                    value={simulationOptions.teamsPerLeague}
                    onChange={handleSimulationChange}
                    min="2"
                    max="16"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500 sm:text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Players per Team</label>
                  <input
                    type="number"
                    name="playersPerTeam"
                    value={simulationOptions.playersPerTeam}
                    onChange={handleSimulationChange}
                    min="5"
                    max="25"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500 sm:text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Games per Team</label>
                  <input
                    type="number"
                    name="gamesPerTeam"
                    value={simulationOptions.gamesPerTeam}
                    onChange={handleSimulationChange}
                    min="1"
                    max="20"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500 sm:text-sm"
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">Round-robin schedule with realistic scores</p>
                </div>

                <div className="bg-gray-50 p-3 rounded-md">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Summary</h4>
                  <div className="text-xs text-gray-600 space-y-1">
                    <p>• {simulationOptions.leagueCount} league(s) with different sports</p>
                    <p>• {simulationOptions.leagueCount * simulationOptions.teamsPerLeague} total teams</p>
                    <p>• {simulationOptions.leagueCount * simulationOptions.teamsPerLeague * simulationOptions.playersPerTeam} total players</p>
                    <p>• ~{Math.floor((simulationOptions.teamsPerLeague * simulationOptions.gamesPerTeam) / 2) * simulationOptions.leagueCount} total games</p>
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowSimulateModal(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={simulating}
                    className="px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50"
                  >
                    {simulating ? 'Simulating...' : 'Generate Data'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Create League Modal */}
      {showCreateLeague && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-10 mx-auto p-5 border w-full max-w-md shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Create New League</h3>
              <form onSubmit={handleCreateLeague} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">League Name</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Sport</label>
                  <select
                    name="sport"
                    value={formData.sport}
                    onChange={handleChange}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  >
                    <option value="">Select Sport</option>
                    <option value="Soccer">Soccer</option>
                    <option value="Basketball">Basketball</option>
                    <option value="Baseball">Baseball</option>
                    <option value="Football">Football</option>
                    <option value="Hockey">Hockey</option>
                    <option value="Volleyball">Volleyball</option>
                    <option value="Tennis">Tennis</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Season</label>
                  <input
                    type="text"
                    name="season"
                    value={formData.season}
                    onChange={handleChange}
                    placeholder="e.g., Spring 2024, Fall 2024"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows={3}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="League description..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Max Teams</label>
                  <input
                    type="number"
                    name="maxTeams"
                    value={formData.maxTeams}
                    onChange={handleChange}
                    min="2"
                    max="32"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Registration Deadline</label>
                  <input
                    type="datetime-local"
                    name="registrationDeadline"
                    value={formData.registrationDeadline}
                    onChange={handleChange}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Start Date</label>
                  <input
                    type="date"
                    name="startDate"
                    value={formData.startDate}
                    onChange={handleChange}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">End Date</label>
                  <input
                    type="date"
                    name="endDate"
                    value={formData.endDate}
                    onChange={handleChange}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Application Fee ($)</label>
                  <input
                    type="number"
                    name="applicationFee"
                    value={formData.applicationFee}
                    onChange={handleChange}
                    min="0"
                    step="0.01"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Fee charged when players apply to join this league
                  </p>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowCreateLeague(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                  >
                    {creating ? 'Creating...' : 'Create League'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Content */}
      <div className="mt-8">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <>
            {activeTab === 'leagues' && (
              <div>
                <h2 className="text-lg font-medium text-gray-900 mb-4">All Leagues ({leagues.length})</h2>
                {leagues.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-lg shadow">
                    <p className="text-gray-500 mb-4">No leagues created yet</p>
                    <button
                      onClick={() => setShowCreateLeague(true)}
                      className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200"
                    >
                      Create Your First League
                    </button>
                  </div>
                ) : (
                  <div className="bg-white shadow overflow-hidden sm:rounded-md">
                    <ul className="divide-y divide-gray-200">
                      {leagues.map((league) => (
                        <li key={league.id}>
                          <div className="px-4 py-4 sm:px-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="text-lg font-medium text-gray-900">{league.name}</h3>
                                <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                    {league.sport}
                                  </span>
                                  <span>{league.season}</span>
                                  <span>Max Teams: {league.maxTeams}</span>
                                </div>
                                {league.description && (
                                  <p className="mt-2 text-sm text-gray-600">{league.description}</p>
                                )}
                                <div className="mt-2 text-sm text-gray-500">
                                  <span>Start: {new Date(league.startDate).toLocaleDateString()}</span>
                                  <span className="ml-4">End: {new Date(league.endDate).toLocaleDateString()}</span>
                                </div>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Link
                                  to={`/leagues/${league.id}`}
                                  className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200"
                                >
                                  Manage
                                </Link>
                                <button
                                  onClick={() => deleteLeague(league.id)}
                                  className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-red-700 bg-red-100 hover:bg-red-200"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'teams' && (
              <div>
                <h2 className="text-lg font-medium text-gray-900 mb-4">All Teams ({teams.length})</h2>
                {teams.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-lg shadow">
                    <p className="text-gray-500">No teams found</p>
                  </div>
                ) : (
                  <div className="bg-white shadow overflow-hidden sm:rounded-md">
                    <ul className="divide-y divide-gray-200">
                      {teams.map((team) => (
                        <li key={team.id}>
                          <div className="px-4 py-4 sm:px-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="text-lg font-medium text-gray-900">{team.name}</h3>
                                <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                                  <span>League: {team.leagueName}</span>
                                  <span>Manager: {team.managerName}</span>
                                  <span>Players: {team.playerCount}/{team.maxPlayers}</span>
                                </div>
                                <div className="mt-2 flex items-center space-x-4 text-sm">
                                  <span className="text-green-600">W: {team.wins}</span>
                                  <span className="text-red-600">L: {team.losses}</span>
                                  <span className="text-gray-600">T: {team.ties}</span>
                                  <span className="text-blue-600 font-medium">Points: {team.points}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'players' && (
              <div>
                <h2 className="text-lg font-medium text-gray-900 mb-4">All Players ({players.length})</h2>
                {players.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-lg shadow">
                    <p className="text-gray-500">No players found</p>
                  </div>
                ) : (
                  <div className="bg-white shadow overflow-hidden sm:rounded-md">
                    <ul className="divide-y divide-gray-200">
                      {players.map((player) => (
                        <li key={player.id}>
                          <div className="px-4 py-4 sm:px-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="text-lg font-medium text-gray-900">
                                  {player.firstName} {player.lastName}
                                </h3>
                                <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                                  <span>Email: {player.email}</span>
                                  {player.teamName && <span>Team: {player.teamName}</span>}
                                  {player.leagueName && <span>League: {player.leagueName}</span>}
                                </div>
                                {player.position && (
                                  <div className="mt-1 text-sm text-gray-600">
                                    Position: {player.position}
                                    {player.jerseyNumber && ` • Jersey #${player.jerseyNumber}`}
                                  </div>
                                )}
                                {player.emergencyContact && (
                                  <div className="mt-1 text-sm text-gray-600">
                                    Emergency: {player.emergencyContact} ({player.emergencyPhone})
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'applications' && (
              <div>
                <h2 className="text-lg font-medium text-gray-900 mb-4">All Applications ({applications.length})</h2>
                {applications.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-lg shadow">
                    <p className="text-gray-500">No applications found</p>
                  </div>
                ) : (
                  <div className="bg-white shadow overflow-hidden sm:rounded-md">
                    <ul className="divide-y divide-gray-200">
                      {applications.map((application) => (
                        <li key={application.id}>
                          <div className="px-4 py-4 sm:px-6">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <h3 className="text-lg font-medium text-gray-900">
                                  {application.firstName} {application.lastName}
                                </h3>
                                <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                                  <span>Email: {application.email}</span>
                                  <span>Applied: {new Date(application.createdAt).toLocaleDateString()}</span>
                                </div>
                                <div className="mt-1 text-sm text-gray-600">
                                  {application.teamName ? (
                                    <span>Team: {application.teamName}</span>
                                  ) : (
                                    <span>League: {application.leagueName} (Free Agent)</span>
                                  )}
                                  {application.position && <span> • Position: {application.position}</span>}
                                  {application.experience && <span> • Experience: {application.experience}</span>}
                                </div>
                                {application.applicationText && (
                                  <div className="mt-2 text-sm text-gray-700">
                                    <strong>Application:</strong> {application.applicationText}
                                  </div>
                                )}
                                {application.status !== 'pending' && application.reviewedAt && (
                                  <div className="mt-2 text-sm text-gray-500">
                                    Reviewed on {new Date(application.reviewedAt).toLocaleDateString()}
                                    {application.reviewerFirstName && ` by ${application.reviewerFirstName} ${application.reviewerLastName}`}
                                    {application.notes && (
                                      <div className="mt-1 text-gray-600">
                                        <strong>Notes:</strong> {application.notes}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                              <div className="ml-4 flex items-center space-x-3">
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  application.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                  application.status === 'approved' ? 'bg-green-100 text-green-800' :
                                  application.status === 'rejected' ? 'bg-red-100 text-red-800' :
                                  'bg-gray-100 text-gray-800'
                                }`}>
                                  {application.status.charAt(0).toUpperCase() + application.status.slice(1)}
                                </span>
                                {application.status === 'pending' && (
                                  <div className="flex space-x-2">
                                    <button
                                      onClick={() => reviewApplication(application.id, 'approved')}
                                      disabled={reviewingApplications.has(application.id)}
                                      className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded-md text-green-700 bg-green-100 hover:bg-green-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                      {reviewingApplications.has(application.id) ? 'Processing...' : 'Approve'}
                                    </button>
                                    <button
                                      onClick={() => reviewApplication(application.id, 'rejected')}
                                      disabled={reviewingApplications.has(application.id)}
                                      className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded-md text-red-700 bg-red-100 hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                      {reviewingApplications.has(application.id) ? 'Processing...' : 'Decline'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'users' && (
              <div>
                <h2 className="text-lg font-medium text-gray-900 mb-4">All Users ({users.length})</h2>
                {users.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-lg shadow">
                    <p className="text-gray-500">No users found</p>
                  </div>
                ) : (
                  <div className="bg-white shadow overflow-hidden sm:rounded-md">
                    <ul className="divide-y divide-gray-200">
                      {users.map((user) => (
                        <li key={user.id}>
                          <div className="px-4 py-4 sm:px-6">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center">
                                <div className="flex-shrink-0 mr-4">
                                  <Avatar
                                    name={`${user.firstName} ${user.lastName}`}
                                    avatar={user.avatar || generateUserAvatar(user)}
                                    size="md"
                                  />
                                </div>
                                <div>
                                  <h3 className="text-lg font-medium text-gray-900">{user.firstName} {user.lastName}</h3>
                                  <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                                    <span>Email: {user.email}</span>
                                    <span>Joined: {new Date(user.createdAt || '').toLocaleDateString()}</span>
                                  </div>
                                </div>
                              </div>
                              <div>
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  user.role === 'admin' ? 'bg-purple-100 text-purple-800' :
                                  user.role === 'manager' ? 'bg-blue-100 text-blue-800' :
                                  'bg-green-100 text-green-800'
                                }`}>
                                  {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Admin;