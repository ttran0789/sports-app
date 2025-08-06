import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { Payment, PaymentPlan, PaymentStats } from '../types';

const Payments: React.FC = () => {
  const { user, token } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paymentPlans, setPaymentPlans] = useState<PaymentPlan[]>([]);
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'my-payments' | 'plans' | 'stats'>('my-payments');
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [processingPayment, setProcessingPayment] = useState<string | null>(null);

  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    type: 'player_fee',
    paymentMethod: 'credit_card',
    description: '',
    dueDate: '',
  });

  useEffect(() => {
    if (user) {
      fetchUserPayments();
      fetchPaymentPlans();
      if (user.role === 'admin') {
        fetchPaymentStats();
      }
    }
  }, [user]);

  const fetchUserPayments = async () => {
    if (!user || !token) return;
    
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/payments/user/${user.id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setPayments(data.payments);
      } else {
        setError('Failed to fetch payments');
      }
    } catch (err) {
      setError('Error fetching payments');
    } finally {
      setLoading(false);
    }
  };

  const fetchPaymentPlans = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/payments/plans`);
      if (response.ok) {
        const data = await response.json();
        setPaymentPlans(data.plans);
      }
    } catch (err) {
      console.error('Error fetching payment plans:', err);
    }
  };

  const fetchPaymentStats = async () => {
    if (!token) return;
    
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/payments/stats`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setStats(data.overview);
      }
    } catch (err) {
      console.error('Error fetching payment stats:', err);
    }
  };

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !token) return;

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: user.id,
          amount: parseFloat(paymentForm.amount),
          type: paymentForm.type,
          paymentMethod: paymentForm.paymentMethod,
          description: paymentForm.description,
          dueDate: paymentForm.dueDate || null,
        }),
      });

      if (response.ok) {
        setShowPaymentForm(false);
        setPaymentForm({
          amount: '',
          type: 'player_fee',
          paymentMethod: 'credit_card',
          description: '',
          dueDate: '',
        });
        fetchUserPayments();
        alert('Payment created successfully!');
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to create payment');
      }
    } catch (err) {
      setError('Error creating payment');
    }
  };

  const processPayment = async (paymentId: string) => {
    if (!token) return;
    
    setProcessingPayment(paymentId);
    
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/payments/${paymentId}/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactionId: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          paymentMethod: 'credit_card',
        }),
      });

      if (response.ok) {
        const data = await response.json();
        fetchUserPayments();
        alert(`Payment processed successfully! Transaction ID: ${data.transactionId}`);
      } else {
        const errorData = await response.json();
        alert(`Payment failed: ${errorData.message}`);
      }
    } catch (err) {
      alert('Error processing payment');
    } finally {
      setProcessingPayment(null);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800',
      failed: 'bg-red-100 text-red-800',
      refunded: 'bg-gray-100 text-gray-800'
    };
    return badges[status as keyof typeof badges] || 'bg-gray-100 text-gray-800';
  };

  const getTypeLabel = (type: string) => {
    const labels = {
      registration: 'Registration Fee',
      team_fee: 'Team Fee',
      player_fee: 'Player Fee',
      equipment: 'Equipment',
      tournament: 'Tournament Fee',
      other: 'Other'
    };
    return labels[type as keyof typeof labels] || type;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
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
          <h1 className="text-2xl font-semibold text-gray-900">💳 Payments</h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage your payments, fees, and billing
          </p>
        </div>
        <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
          <button
            onClick={() => setShowPaymentForm(true)}
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:w-auto"
          >
            💰 Create Payment
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-8">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('my-payments')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'my-payments'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              My Payments ({payments.length})
            </button>
            <button
              onClick={() => setActiveTab('plans')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'plans'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Payment Plans ({paymentPlans.length})
            </button>
            {user?.role === 'admin' && (
              <button
                onClick={() => setActiveTab('stats')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'stats'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                📊 Statistics
              </button>
            )}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'my-payments' && (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            {payments.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500 mb-4">No payments found</p>
                <button
                  onClick={() => setShowPaymentForm(true)}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200"
                >
                  Create Your First Payment
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-gray-200">
                {payments.map((payment) => (
                  <li key={payment.id}>
                    <div className="px-4 py-4 sm:px-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div>
                            <h3 className="text-lg font-medium text-gray-900">
                              {formatCurrency(payment.amount)}
                            </h3>
                            <p className="text-sm text-gray-500">
                              {getTypeLabel(payment.type)}
                              {payment.description && ` - ${payment.description}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadge(payment.status)}`}>
                            {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                          </span>
                          {payment.status === 'pending' && (
                            <button
                              onClick={() => processPayment(payment.id)}
                              disabled={processingPayment === payment.id}
                              className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-green-700 bg-green-100 hover:bg-green-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
                            >
                              {processingPayment === payment.id ? 'Processing...' : '💳 Pay Now'}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 text-sm text-gray-500">
                        <span>Method: {payment.paymentMethod.replace('_', ' ')}</span>
                        {payment.dueDate && (
                          <span className="ml-4">Due: {new Date(payment.dueDate).toLocaleDateString()}</span>
                        )}
                        {payment.paidAt && (
                          <span className="ml-4">Paid: {new Date(payment.paidAt).toLocaleDateString()}</span>
                        )}
                      </div>
                      {payment.transactionId && (
                        <div className="mt-2 text-xs text-gray-400">
                          Transaction ID: {payment.transactionId}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'plans' && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {paymentPlans.map((plan) => (
              <div key={plan.id} className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <h3 className="text-lg font-medium text-gray-900">{plan.name}</h3>
                  {plan.description && (
                    <p className="mt-1 text-sm text-gray-500">{plan.description}</p>
                  )}
                  <div className="mt-4">
                    <div className="text-2xl font-bold text-blue-600">
                      {formatCurrency(plan.totalAmount)}
                    </div>
                    {plan.installments > 1 && (
                      <div className="text-sm text-gray-500">
                        {plan.installments} payments of {formatCurrency(plan.installmentAmount)}
                      </div>
                    )}
                    <div className="text-sm text-gray-500 capitalize">
                      {plan.frequency.replace('_', ' ')} plan
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'stats' && stats && user?.role === 'admin' && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-2xl">💰</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Total Revenue</dt>
                      <dd className="text-lg font-medium text-gray-900">{formatCurrency(stats.totalRevenue)}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-2xl">⏳</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Pending Amount</dt>
                      <dd className="text-lg font-medium text-gray-900">{formatCurrency(stats.pendingAmount)}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-2xl">✅</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Completed Payments</dt>
                      <dd className="text-lg font-medium text-gray-900">{stats.completedPayments}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-2xl">📊</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Average Payment</dt>
                      <dd className="text-lg font-medium text-gray-900">{formatCurrency(stats.averagePayment)}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Payment Form Modal */}
      {showPaymentForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Payment</h3>
              <form onSubmit={handleCreatePayment} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Amount ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({...paymentForm, amount: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Type</label>
                  <select
                    value={paymentForm.type}
                    onChange={(e) => setPaymentForm({...paymentForm, type: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  >
                    <option value="registration">Registration Fee</option>
                    <option value="team_fee">Team Fee</option>
                    <option value="player_fee">Player Fee</option>
                    <option value="equipment">Equipment</option>
                    <option value="tournament">Tournament Fee</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) => setPaymentForm({...paymentForm, paymentMethod: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  >
                    <option value="credit_card">Credit Card</option>
                    <option value="debit_card">Debit Card</option>
                    <option value="paypal">PayPal</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="check">Check</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Description (Optional)</label>
                  <input
                    type="text"
                    value={paymentForm.description}
                    onChange={(e) => setPaymentForm({...paymentForm, description: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Payment description..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Due Date (Optional)</label>
                  <input
                    type="date"
                    value={paymentForm.dueDate}
                    onChange={(e) => setPaymentForm({...paymentForm, dueDate: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowPaymentForm(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Create Payment
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payments;