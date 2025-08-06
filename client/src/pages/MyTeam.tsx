import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { API_URL } from '../config';

interface Team {
  id: string;
  name: string;
  leagueName: string;
  leagueId: string;
  managerName: string;
  wins: number;
  losses: number;
  ties: number;
  points: number;
  maxPlayers: number;
  playerId: string;
  position?: string;
  jerseyNumber?: number;
  emergencyContact?: string;
  emergencyPhone?: string;
}

interface Teammate {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  position?: string;
  jerseyNumber?: number;
  emergencyContact?: string;
  emergencyPhone?: string;
}

const MyTeam: React.FC = () => {
  const { user, token } = useAuth();
  const [team, setTeam] = useState<Team | null>(null);
  const [teammates, setTeammates] = useState<Teammate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchMyTeam();
  }, []);

  const fetchMyTeam = async () => {
    if (!token) return;

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/teams/my-team`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('My team data:', data);
        setTeam(data.team);
        setTeammates(data.teammates || []);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to fetch team information');
      }
    } catch (err) {
      setError('Error fetching team information');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!team) {
    return (
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="text-center py-12">
          <div className="mx-auto h-12 w-12 text-gray-400">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No Team Assignment</h3>
          <p className="mt-1 text-sm text-gray-500">
            You are not currently assigned to any team. Apply to join a team through the leagues page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">My Team</h1>
          <p className="mt-2 text-sm text-gray-700">
            Your team information and teammates
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
          {error}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Team Information */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Team Information</h3>
            
            <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-medium text-gray-500">Team Name</dt>
                <dd className="mt-1 text-sm text-gray-900">{team.name}</dd>
              </div>
              
              <div>
                <dt className="text-sm font-medium text-gray-500">League</dt>
                <dd className="mt-1 text-sm text-gray-900">{team.leagueName}</dd>
              </div>
              
              <div>
                <dt className="text-sm font-medium text-gray-500">Manager</dt>
                <dd className="mt-1 text-sm text-gray-900">{team.managerName}</dd>
              </div>
              
              {team.jerseyNumber && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Jersey Number</dt>
                  <dd className="mt-1 text-sm text-gray-900">#{team.jerseyNumber}</dd>
                </div>
              )}
              
              {team.position && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Position</dt>
                  <dd className="mt-1 text-sm text-gray-900">{team.position}</dd>
                </div>
              )}
            </dl>

            <div className="mt-6 border-t border-gray-200 pt-6">
              <h4 className="text-sm font-medium text-gray-900 mb-4">Team Record</h4>
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{team.wins}</div>
                  <div className="text-sm text-gray-500">Wins</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">{team.losses}</div>
                  <div className="text-sm text-gray-500">Losses</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-600">{team.ties}</div>
                  <div className="text-sm text-gray-500">Ties</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{team.points}</div>
                  <div className="text-sm text-gray-500">Points</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Emergency Contact Information */}
        {(team.emergencyContact || team.emergencyPhone) && (
          <div className="bg-white shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Emergency Contact</h3>
              
              <dl className="grid grid-cols-1 gap-x-4 gap-y-6">
                {team.emergencyContact && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Contact Name</dt>
                    <dd className="mt-1 text-sm text-gray-900">{team.emergencyContact}</dd>
                  </div>
                )}
                
                {team.emergencyPhone && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Phone Number</dt>
                    <dd className="mt-1 text-sm text-gray-900">{team.emergencyPhone}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        )}
      </div>

      {/* Teammates */}
      <div className="mt-8">
        <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
          Teammates ({teammates.length} players)
        </h3>
        
        {teammates.length === 0 ? (
          <div className="bg-white shadow rounded-lg p-6 text-center">
            <p className="text-gray-500">No other teammates at the moment.</p>
          </div>
        ) : (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {teammates.map((teammate) => (
                <li key={teammate.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="flex-shrink-0">
                          <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                            <span className="text-sm font-medium text-gray-700">
                              {teammate.firstName.charAt(0)}{teammate.lastName.charAt(0)}
                            </span>
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="flex items-center">
                            <p className="text-sm font-medium text-gray-900">
                              {teammate.firstName} {teammate.lastName}
                            </p>
                            {teammate.jerseyNumber && (
                              <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                #{teammate.jerseyNumber}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center mt-1 space-x-4 text-sm text-gray-500">
                            <span>{teammate.email}</span>
                            {teammate.position && <span>Position: {teammate.position}</span>}
                          </div>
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
    </div>
  );
};

export default MyTeam;