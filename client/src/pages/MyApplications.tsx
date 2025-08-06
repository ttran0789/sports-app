import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { PlayerApplication } from '../types';

const MyApplications: React.FC = () => {
  const { user, token } = useAuth();
  const [applications, setApplications] = useState<PlayerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (token) {
      fetchApplications();
    }
  }, [token]);

  const fetchApplications = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/applications/my-applications`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setApplications(data.applications || []);
      } else {
        setError('Failed to fetch applications');
      }
    } catch (err) {
      setError('Error fetching applications');
    } finally {
      setLoading(false);
    }
  };

  const withdrawApplication = async (applicationId: string) => {
    if (!confirm('Are you sure you want to withdraw this application?')) return;

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/applications/${applicationId}/withdraw`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        fetchApplications(); // Refresh the list
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to withdraw application');
      }
    } catch (err) {
      setError('Error withdrawing application');
    }
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-800',
      approved: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
      withdrawn: 'bg-gray-100 text-gray-800'
    };
    
    return badges[status as keyof typeof badges] || 'bg-gray-100 text-gray-800';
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
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">My Applications</h1>
          <p className="mt-2 text-sm text-gray-700">
            Track your team and league applications
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
          {error}
        </div>
      )}

      <div className="mt-8">
        {applications.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-500 mb-4">You haven't submitted any applications yet</p>
            <p className="text-sm text-gray-400">
              Browse leagues and teams to find opportunities to join!
            </p>
          </div>
        ) : (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {applications.map((application) => (
                <li key={application.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-lg font-medium text-gray-900">
                              {application.teamName ? (
                                <>Team: {application.teamName}</>
                              ) : (
                                <>League: {application.leagueName} (Free Agent)</>
                              )}
                            </h3>
                            <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                              <span>Applied: {new Date(application.createdAt).toLocaleDateString()}</span>
                              {application.position && <span>Position: {application.position}</span>}
                              {application.experience && <span>Experience: {application.experience}</span>}
                            </div>
                          </div>
                          
                          <div className="flex items-center space-x-4">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadge(application.status)}`}>
                              {application.status.charAt(0).toUpperCase() + application.status.slice(1)}
                            </span>
                            
                            {application.status === 'pending' && (
                              <button
                                onClick={() => withdrawApplication(application.id)}
                                className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-red-700 bg-red-100 hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                              >
                                Withdraw
                              </button>
                            )}
                          </div>
                        </div>
                        
                        {application.applicationText && (
                          <div className="mt-3">
                            <h4 className="text-sm font-medium text-gray-500">Application Text:</h4>
                            <p className="mt-1 text-sm text-gray-900">{application.applicationText}</p>
                          </div>
                        )}
                        
                        {application.status !== 'pending' && application.reviewedAt && (
                          <div className="mt-3 text-sm text-gray-500">
                            <p>
                              Reviewed on {new Date(application.reviewedAt).toLocaleDateString()} 
                              {application.reviewerFirstName && ` by ${application.reviewerFirstName} ${application.reviewerLastName}`}
                            </p>
                            {application.notes && (
                              <div className="mt-2">
                                <h4 className="font-medium text-gray-700">Review Notes:</h4>
                                <p className="text-gray-600">{application.notes}</p>
                              </div>
                            )}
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

export default MyApplications;