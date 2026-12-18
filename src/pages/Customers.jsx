import { useState, useEffect, useCallback } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { FaRegCopy } from "react-icons/fa6";
import { IoCheckmarkDoneCircle } from "react-icons/io5";
import { GiTwoCoins } from "react-icons/gi";
import { MdVerified, MdEmail } from "react-icons/md";
import { Link } from "react-router-dom";

function Customers() {
    const { auth } = useAuth();
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
		const [successMsg, setSuccessMsg] = useState(null);
    const [pagination, setPagination] = useState({
        total: 0,
        currentPage: 1,
        totalPages: 1
    });

		// State to track which item was just copied
    const [copiedId, setCopiedId] = useState(null);

		// Manual Coin Adjustment Modal State
    const [selectedUser, setSelectedUser] = useState(null);
    const [adjustForm, setAdjustForm] = useState({
        walletType: "bonus",
        amount: 20,
        reason: ""
    });
    const [adjusting, setAdjusting] = useState(false);

    const limit = 15;

		const fetchCustomers = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get(`/user/customers?page=${pagination.currentPage}&limit=${limit}`, {
                headers: { Authorization: `Bearer ${auth?.token}` }
            });
            setCustomers(response.data.data);
            setPagination({
                total: response.data.pagination.total,
                currentPage: response.data.pagination.currentPage,
                totalPages: response.data.pagination.totalPages
            });
            setError(null);
        } catch (err) {
            setError(err.response?.data?.error || "Failed to load customers.");
        } finally {
            setLoading(false);
        }
    }, [pagination.currentPage, auth?.token]);

    useEffect(() => {
        fetchCustomers();
    }, [fetchCustomers]);

    const handlePageChange = (page) => {
        if (page >= 1 && page <= pagination.totalPages) {
            setPagination((prev) => ({ ...prev, currentPage: page }));
        }
    };

		// NEW: Function to copy text and trigger the temporary UI feedback
    const handleCopy = (text, id) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        
        // Reset the copied state after 2 seconds
        setTimeout(() => {
            setCopiedId(null);
        }, 2000);
    };

		const openAdjustModal = (customer) => {
        setSelectedUser(customer);
        setAdjustForm({ walletType: "bonus", amount: 20, reason: "" });
        document.getElementById("adjust-coins-modal").showModal();
    };

    // POST /api/v1/rewards/adjust-balance
    const handleAdjustCoins = async (e) => {
        e.preventDefault();
        if (!selectedUser) return;
        setAdjusting(true);
        setError(null);
        try {
            const res = await api.post(
                "/rewards/adjust-balance",
                {
                    userId: selectedUser._id,
                    walletType: adjustForm.walletType,
                    amount: Number(adjustForm.amount),
                    reason: adjustForm.reason
                },
                { headers: { Authorization: `Bearer ${auth?.token}` } }
            );
            setSuccessMsg(res.data.message || `Credited coins to ${selectedUser.username}.`);
            document.getElementById("adjust-coins-modal").close();
            await fetchCustomers();
            setTimeout(() => setSuccessMsg(null), 5000);
        } catch (err) {
            document.getElementById("adjust-coins-modal").close();
            setError(err.response?.data?.message || "Failed to credit user coins.");
        } finally {
            setAdjusting(false);
        }
    };

    return (
        <main className="main-container p-4">
            <div className="main-title mb-6">
                <h3 className="text-xl font-bold text-[#E4883E]">All Customers</h3>
                <p className="text-gray-400 text-sm mt-1">Total registered users: {pagination.total}</p>
            </div>

            {error && (
                <div className="alert alert-error mb-6">
                    <svg className="h-6 w-6 shrink-0 stroke-current" fill="none" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{error}</span>
                </div>
            )}

                    
						{successMsg && (
                <div role="alert" className="alert alert-success mb-6">
									<svg
										xmlns="http://www.w3.org/2000/svg"
										className="h-6 w-6 shrink-0 stroke-current"
										fill="none"
										viewBox="0 0 24 24">
										<path
											strokeLinecap="round"
											strokeLinejoin="round"
											strokeWidth="2"
											d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
									</svg>
									<span>{successMsg}</span>
								</div>
            )}

            <div className="bg-base-100 rounded-xl shadow-xl overflow-hidden border border-gray-700">
                <div className="overflow-x-auto">
                    <table className="table w-full">
                        <thead className="bg-gray-800 text-gray-300">
                            <tr className="text-left text-gray-200 text-xs uppercase">
                                <th className="rounded-tl-xl pl-6">Profile</th>
                                <th>Username</th>
                                <th>Email</th>
                                <th>Purchased Coins</th>
                                <th>Bonus Coins</th>
                                <th>Unlocked Chapters</th>
                                <th>Date Joined</th>
                                <th className="rounded-tr-xl text-right pr-6">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="text-white bg-custom-striped">
                            {loading ? (
                                Array(5).fill().map((_, i) => (
                                    <tr key={i} className="border-b border-gray-700/50">
                                        <td className="pl-6"><div className="skeleton w-10 h-10 rounded-xl"></div></td>
                                        <td><div className="skeleton h-4 w-24"></div></td>
                                        <td><div className="skeleton h-4 w-40"></div></td>
                                        <td><div className="skeleton h-4 w-12"></div></td>
                                        <td><div className="skeleton h-4 w-12"></div></td>
                                        <td><div className="skeleton h-4 w-16"></div></td>
                                        <td><div className="skeleton h-4 w-24"></div></td>
                                        <td><div className="skeleton h-8 w-20 ml-auto"></div></td>
                                    </tr>
                                ))
                            ) : customers.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-8 text-gray-400">
                                        No customers found.
                                    </td>
                                </tr>
                            ) : (
                                customers.map((customer) => {
                                    const fallbackAvatar = `https://api.dicebear.com/9.x/bottts/svg?seed=${customer.username}&backgroundColor=1f2937`;

                                    return (
                                        <tr key={customer._id} className="hover:bg-gray-800/40 border-b border-gray-700/50 transition-colors">
                                            <td className="pl-6">
                                                <img
                                                    src={customer.avatar || fallbackAvatar}
                                                    alt={customer.username}
                                                    className="w-10 h-10 rounded-xl object-cover border border-gray-600 bg-gray-800"
                                                />
                                            </td>

                                            <td className="font-medium">
                                                <div className="flex items-center gap-2">
                                                    <span>{customer.username}</span>
                                                    <button
                                                        onClick={() => handleCopy(customer.username, `${customer._id}-username`)}
                                                        className="text-gray-400 hover:text-white transition-colors"
                                                        aria-label="Copy username"
                                                    >
                                                        {copiedId === `${customer._id}-username` ? (
                                                            <IoCheckmarkDoneCircle className="text-green-500" />
                                                        ) : (
                                                            <FaRegCopy />
                                                        )}
                                                    </button>
                                                </div>
                                            </td>

                                            <td className="text-gray-300">
                                                <div className="flex items-center gap-1">
                                                    <span>{customer.email}</span>
                                                    {customer.isEmailVerified && (
                                                        <span className="" title="Email Verified">
																													<MdVerified className="text-blue-500 text-lg" />
																												</span>
                                                    )}
                                                    <button
                                                        onClick={() => handleCopy(customer.email, `${customer._id}-email`)}
                                                        className="text-gray-400 hover:text-white transition-colors"
                                                        aria-label="Copy email"
                                                    >
                                                        {copiedId === `${customer._id}-email` ? (
                                                            <IoCheckmarkDoneCircle className="text-green-500" />
                                                        ) : (
                                                            <FaRegCopy />
                                                        )}
                                                    </button>
                                                </div>
                                            </td>

                                            <td className="text-[#E4883E] font-semibold">{customer.coinBalance || 0}</td>
                                            <td className="text-cyan-400 font-semibold">{customer.bonusCoinBalance || 0}</td>
                                            <td>{customer.unlockedChapters?.length || 0}</td>
                                            <td className="text-gray-400 text-sm">
                                                {new Date(customer.createdAt).toLocaleDateString('en-US', {
                                                    year: 'numeric',
                                                    month: 'short',
                                                    day: 'numeric'
                                                })}
                                            </td>
                                            <td className="text-right pr-4 whitespace-nowrap">
																							<div className="flex items-center justify-end gap-1.5">
																								<Link
																									to={`/admin/send-email?to=${encodeURIComponent(customer.email)}`}
																									className="btn glass btn-circle btn-sm"
																									title={`Email ${customer.username}`}
																								>
																									<MdEmail className="text-base text-cyan-400" />
																								</Link>
																								<button
																									onClick={() => openAdjustModal(customer)}
																									className="btn glass btn-circle btn-sm"
																									title={`Credit coins to ${customer.username}`}
																								>
																									<GiTwoCoins className="text-base text-[#E4883E]" />
																								</button>
																							</div>
																						</td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Pagination Controls */}
            {!loading && pagination.totalPages > 1 && (
                <div className="flex justify-center mt-6">
                    <div className="btn-group space-x-2">
                        <button
                            className="btn btn-outline btn-sm"
                            onClick={() => handlePageChange(pagination.currentPage - 1)}
                            disabled={pagination.currentPage === 1}
                        >
                            Prev
                        </button>
                        {Array.from({ length: pagination.totalPages }, (_, index) => index + 1).map((page) => (
                            <button
                                key={page}
                                className={`btn btn-outline btn-sm ${pagination.currentPage === page ? 'btn-active' : ''}`}
                                onClick={() => handlePageChange(page)}
                            >
                                {page}
                            </button>
                        ))}
                        <button
                            className="btn btn-outline btn-sm"
                            onClick={() => handlePageChange(pagination.currentPage + 1)}
                            disabled={pagination.currentPage === pagination.totalPages}
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}

            {/* Manual Coin Credit Modal */}
            <dialog id="adjust-coins-modal" className="modal">
                <form onSubmit={handleAdjustCoins} className="modal-box bg-gray-900 border border-gray-700 space-y-4">
                    <h3 className="font-bold text-xl">
                        Credit Coins
                    </h3>
                    <h5 className="font-medium text-base text-gray-300">
                        Username: {selectedUser?.username}
                    </h5>
                    <p className="text-xs text-gray-400">
                        Current: <strong className="text-[#E4883E]">{selectedUser?.coinBalance || 0} Purchased</strong> •{" "}
                        <strong className="text-cyan-400">{selectedUser?.bonusCoinBalance || 0} Bonus</strong>
                    </p>

                    <div className="form-control">
                        <label className="label text-xs text-gray-300">Wallet Type</label>
                        <select
                            className="select select-bordered bg-gray-800 text-white"
                            value={adjustForm.walletType}
                            onChange={(e) => setAdjustForm({ ...adjustForm, walletType: e.target.value })}
                        >
                            <option value="bonus">Bonus Coins (Expires End of Next Month)</option>
                            <option value="purchased">Purchased Coins</option>
                        </select>
                    </div>

                    <div className="form-control">
                        <label className="label text-xs text-gray-300">
                            Coins to Credit
                        </label>
                        <input
                            type="number"
                            min="1"
                            required
                            className="input input-bordered bg-gray-800 text-white"
                            value={adjustForm.amount}
                            onChange={(e) => setAdjustForm({ ...adjustForm, amount: e.target.value })}
                        />
                    </div>

                    <div className="form-control">
                        <label className="label text-xs text-gray-300">Audit Reason (Required)</label>
                        <input
                            type="text"
                            required
                            placeholder="e.g., Support compensation / Contest bonus"
                            className="input input-bordered bg-gray-800 text-white"
                            value={adjustForm.reason}
                            onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                        />
                    </div>

                    <div className="modal-action">
                        <button
                            type="submit"
                            disabled={adjusting || Number(adjustForm.amount) <= 0}
                            className="btn bg-[#E4883E] text-black hover:bg-yellow-500 border-none"
                        >
                            {adjusting ? <span className="loading loading-spinner loading-sm"></span> : "Credit Coins"}
                        </button>
                        <button
                            type="button"
                            onClick={() => document.getElementById("adjust-coins-modal").close()}
                            className="btn btn-outline"
                            disabled={adjusting}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </dialog>
        </main>
    );
}

export default Customers;