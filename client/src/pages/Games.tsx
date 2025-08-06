import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { Game } from '../types';

const Games: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const { user, token } = useAuth();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [simulating, setSimulating] = useState<string | null>(null);
  const [simulatingSeason, setSimulatingSeason] = useState(false);

  useEffect(() => {
    if (leagueId) {
      fetchGames();
    }
  }, [leagueId]);

  const fetchGames = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/league/${leagueId}`);
      if (response.ok) {
        const data = await response.json();
        setGames(data.games || []);
      } else {
        setError('Failed to fetch games');
      }
    } catch (err) {
      setError('Error fetching games');
    } finally {
      setLoading(false);
    }
  };

  const simulateGame = async (gameId: string) => {
    if (!token) return;
    
    setSimulating(gameId);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/${gameId}/simulate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        await fetchGames(); // Refresh games
        alert(`Game simulated! Final score: ${data.result.homeScore}-${data.result.awayScore} with ${data.result.events} events`);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to simulate game');
      }
    } catch (err) {
      setError('Error simulating game');
    } finally {
      setSimulating(null);
    }
  };

  const simulateSeason = async () => {
    if (!token || !leagueId) return;
    
    if (!confirm('This will simulate ALL remaining games in the league. Continue?')) return;
    
    setSimulatingSeason(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/games/league/${leagueId}/simulate-season`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        await fetchGames(); // Refresh games
        alert('Entire season simulated successfully! Check the updated standings.');
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to simulate season');
      }
    } catch (err) {
      setError('Error simulating season');
    } finally {
      setSimulatingSeason(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      scheduled: 'bg-blue-100 text-blue-800',
      'in-progress': 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800'
    };
    
    return badges[status as keyof typeof badges] || 'bg-gray-100 text-gray-800';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link to={`/leagues/${leagueId}`} className="text-blue-600 hover:text-blue-500 text-sm">
          ← Back to League
        </Link>
      </div>

      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">Games & Fixtures</h1>
          <p className="mt-2 text-sm text-gray-700">
            View and simulate games in this league
          </p>
        </div>
        {user?.role === 'admin' && (
          <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
            <button
              onClick={simulateSeason}
              disabled={simulatingSeason}
              className="inline-flex items-center justify-center rounded-md border border-transparent bg-green-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 sm:w-auto disabled:opacity-50"
            >
              {simulatingSeason ? 'Simulating...' : '🎮 Simulate Season'}
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
          {error}
        </div>
      )}

      <div className="mt-8">
        {games.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-500">No games scheduled yet</p>
          </div>
        ) : (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {games.map((game) => (
                <li key={game.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-4">
                            <div className="text-center">
                              <div className="font-medium text-gray-900">{game.homeTeamName}</div>
                              <div className="text-sm text-gray-500">Home</div>
                            </div>
                            
                            <div className="text-center px-4">
                              {game.status === 'completed' ? (
                                <div className="text-2xl font-bold text-gray-900">
                                  {game.homeScore} - {game.awayScore}
                                </div>
                              ) : (
                                <div className="text-lg text-gray-500">vs</div>
                              )}
                            </div>
                            
                            <div className="text-center">
                              <div className="font-medium text-gray-900">{game.awayTeamName}</div>
                              <div className="text-sm text-gray-500">Away</div>
                            </div>
                          </div>
                          
                          <div className="flex items-center space-x-4">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadge(game.status)}`}>
                              {game.status.charAt(0).toUpperCase() + game.status.slice(1)}
                            </span>
                            
                            {(user?.role === 'admin' || user?.role === 'manager') && game.status === 'scheduled' && (
                              <button
                                onClick={() => simulateGame(game.id)}
                                disabled={simulating === game.id}
                                className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-green-700 bg-green-100 hover:bg-green-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
                              >
                                {simulating === game.id ? 'Simulating...' : '🎮 Simulate'}
                              </button>
                            )}
                          </div>
                        </div>
                        
                        <div className="mt-2 flex items-center justify-between text-sm text-gray-500">
                          <div className="flex items-center space-x-4">
                            <span>📅 {formatDate(game.scheduledDate)}</span>
                            <span>📍 {game.location}</span>
                          </div>
                          {game.refereeName && (
                            <span>🏃‍♂️ Ref: {game.refereeName}</span>
                          )}
                        </div>
                        
                        {game.notes && (
                          <div className="mt-2 text-sm text-gray-600">
                            💬 {game.notes}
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
    </div>
  );
};

export default Games;