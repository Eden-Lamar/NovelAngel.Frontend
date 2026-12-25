import { useState, useEffect, useRef } from "react";
import api from "../../api/axios";
import { startCase, capitalize, truncate } from "lodash";
import { Link } from "react-router-dom";
import { FaEdit, FaSave, FaTimes } from "react-icons/fa";
import { FiUpload } from "react-icons/fi";
import { LuTrash2, LuMail } from "react-icons/lu";
import { GoPerson, GoHistory } from "react-icons/go";
import { RiBook2Line, RiShieldStarLine } from "react-icons/ri";
import { PiCoinsFill } from "react-icons/pi";
import { useAuth } from "../../context/AuthContext";
import "animate.css";

const cardClass = "rounded-3xl border border-base-content/10 bg-base-200";

function Profile() {
  const { auth } = useAuth();
  const [user, setUser] = useState(null);
  const [history, setHistory] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({ username: "", email: "", avatar: null, removeAvatar: false });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("profile");
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);

  const DEFAULT_AVATAR = `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username || "default"}`;

  // Fetch profile and reading history
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const profileResponse = await api.get("/user/profile", {
          headers: { Authorization: `Bearer ${auth?.token}` },
        });
        setUser(profileResponse.data.data);
        setFormData({
          username: profileResponse.data.data.username,
          email: profileResponse.data.data.email,
          avatar: null,
          removeAvatar: false,
        });

        const historyResponse = await api.get("/user/history", {
          headers: { Authorization: `Bearer ${auth?.token}` },
        });
        setHistory(historyResponse.data.data);
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load profile.");
      } finally {
        setLoading(false);
      }
    };
    if (auth?.token) fetchData();
  }, [auth?.token]);

  // Live preview of a newly chosen avatar
  useEffect(() => {
    if (formData.avatar) {
      const objectUrl = URL.createObjectURL(formData.avatar);
      setPreviewUrl(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    setPreviewUrl(null);
  }, [formData.avatar]);

  // Clear error after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData((prev) => ({ ...prev, avatar: file, removeAvatar: false }));
    }
    e.target.value = ""; // lets the same file be picked again
  };

  const handleRemoveAvatar = () => {
    setFormData((prev) => ({ ...prev, avatar: null, removeAvatar: true }));
    setPreviewUrl(null);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const data = new FormData();
      data.append("username", formData.username);
      data.append("email", formData.email);

      if (formData.avatar) {
        data.append("avatar", formData.avatar);
      } else if (formData.removeAvatar) {
        data.append("removeAvatar", true);
      }

      const response = await api.put("/user/profile", data, {
        headers: {
          Authorization: `Bearer ${auth?.token}`,
          "Content-Type": "multipart/form-data",
        },
      });
      setUser(response.data.data);
      setIsEditing(false);
      setFormData((prev) => ({ ...prev, avatar: null, removeAvatar: false }));
      setPreviewUrl(null);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData({
      username: user?.username || "",
      email: user?.email || "",
      avatar: null,
      removeAvatar: false,
    });
    setPreviewUrl(null);
  };

  const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  const avatarSrc = previewUrl || (formData.removeAvatar ? DEFAULT_AVATAR : user?.avatar || DEFAULT_AVATAR);
  const hasAvatar = Boolean(previewUrl || (user?.avatar && !formData.removeAvatar));

  const tabs = [
    { id: "profile", label: "Profile", icon: <GoPerson /> },
    { id: "history", label: "History", icon: <GoHistory /> },
  ];

  return (
    <main className="mx-auto max-w-4xl p-4 md:p-6">
      {/* Error toast */}
      {error && (
        <div className="toast toast-top toast-center z-50 animate__animated animate__fadeInDown">
          <div role="alert" className="alert alert-error shadow-lg">
            <span>{error}</span>
            <button type="button" className="btn btn-ghost btn-xs" aria-label="Dismiss" onClick={() => setError(null)}>✕</button>
          </div>
        </div>
      )}

      <h1 className="mb-6 font-erica text-4xl tracking-wide text-gold md:text-5xl">My profile</h1>

      <div className="space-y-6">
        {/* Header card */}
        {loading ? (
          <div className={`${cardClass} flex flex-col items-center gap-5 p-6 sm:flex-row`}>
            <div className="skeleton h-28 w-28 shrink-0 rounded-full" />
            <div className="w-full flex-1 space-y-3">
              <div className="skeleton h-7 w-1/3" />
              <div className="skeleton h-4 w-1/2" />
            </div>
          </div>
        ) : user ? (
          <section className={`${cardClass} flex flex-col items-center gap-5 p-6 sm:flex-row`}>
            <div className="relative shrink-0 pb-4">
              <img
                src={avatarSrc}
                alt="Avatar"
                className="aspect-square h-28 w-28 rounded-full bg-base-300 object-cover ring-4 ring-base-100"
              />
              {isEditing && (
                <div className="absolute bottom-0 left-1/2 flex -translate-x-1/2 gap-1.5">
                  <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleAvatarChange} />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-circle btn-sm border-none bg-gold text-black shadow-md hover:bg-gold/90"
                    aria-label="Upload new photo"
                  >
                    <FiUpload />
                  </button>
                  {hasAvatar && (
                    <button type="button" onClick={handleRemoveAvatar} className="btn btn-circle btn-sm btn-error shadow-md" aria-label="Remove photo">
                      <LuTrash2 />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h2 className="truncate font-erica text-2xl tracking-wide md:text-3xl">{capitalize(user.username)}</h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-xs font-semibold text-warning">
                  <RiShieldStarLine /> Admin
                </span>
              </div>
              <p className="flex items-center justify-center gap-2 text-sm text-base-content/60 sm:justify-start">
                <LuMail className="shrink-0" />
                <span className="truncate">{user.email}</span>
              </p>
              <p className="flex items-center justify-center gap-2 text-sm text-base-content/60 sm:justify-start">
                <PiCoinsFill className="text-lg text-gold" />
                <span className="tabular-nums">{(user.coinBalance ?? 0).toLocaleString()}</span>
              </p>
            </div>

            {!isEditing && (
              <button type="button" className="btn btn-outline btn-sm gap-2 rounded-full" onClick={() => setIsEditing(true)}>
                <FaEdit /> Edit profile
              </button>
            )}
          </section>
        ) : null}

        {/* Tabs */}
        <div role="tablist" aria-label="Profile sections" className="grid grid-cols-2 gap-1 rounded-full border border-base-content/10 bg-base-200 p-1 sm:inline-grid sm:w-80">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold transition-colors ${
                activeTab === tab.id ? "bg-gold text-black shadow" : "text-base-content/60 hover:text-base-content"
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Profile tab */}
        {activeTab === "profile" && (
          <section className={`${cardClass} p-5 md:p-6`}>
            {loading ? (
              <div className="space-y-4">
                <div className="skeleton h-6 w-1/3" />
                <div className="skeleton h-12 w-full rounded-xl" />
                <div className="skeleton h-12 w-full rounded-xl" />
              </div>
            ) : user ? (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-bold">Profile information</h3>
                  <p className="text-xs text-base-content/60">
                    {isEditing ? "Update your details, then save." : "Your personal details."}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="form-control">
                    <span className="mb-1.5 text-sm font-semibold">Username</span>
                    <input
                      type="text"
                      name="username"
                      value={formData.username}
                      onChange={handleInputChange}
                      className="input input-bordered rounded-xl focus:border-gold focus:outline-none"
                      disabled={!isEditing}
                    />
                  </label>
                  <label className="form-control">
                    <span className="mb-1.5 text-sm font-semibold">Email</span>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="input input-bordered rounded-xl focus:border-gold focus:outline-none"
                      disabled={!isEditing}
                    />
                  </label>
                </div>

                {isEditing && (
                  <div className="flex justify-end gap-3">
                    <button type="button" className="btn btn-ghost rounded-full gap-2" onClick={handleCancel} disabled={saving}>
                      <FaTimes /> Cancel
                    </button>
                    <button
                      type="button"
                      className="btn gap-2 rounded-full border-none bg-gold px-6 text-black hover:bg-gold/90"
                      onClick={handleSave}
                      disabled={saving}
                    >
                      {saving ? <span className="loading loading-spinner loading-sm" /> : <FaSave />}
                      {saving ? "Saving..." : "Save changes"}
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </section>
        )}

        {/* History tab */}
        {activeTab === "history" && (
          <section>
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="skeleton h-32 w-full rounded-3xl" />
                ))}
              </div>
            ) : history.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {history.map((entry, index) => (
                  <article
                    key={entry._id || index}
                    className={`${cardClass} flex gap-4 p-3 transition-colors hover:border-gold/50`}
                  >
                    {entry.book?.bookImage ? (
                      <img src={entry.book.bookImage} alt="" loading="lazy" className="h-28 w-20 shrink-0 rounded-2xl object-cover shadow-md" />
                    ) : (
                      <div className="flex h-28 w-20 shrink-0 items-center justify-center rounded-2xl bg-base-300 text-2xl text-base-content/30">
                        <RiBook2Line />
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h3 className="line-clamp-1 font-bold">{startCase(entry.book?.title)}</h3>
                      <p className="mt-0.5 text-sm text-base-content/70">
                        <span className="font-semibold text-gold">Ch. {entry.lastChapterRead?.chapterNo}</span>
                        {entry.lastChapterRead?.title && ` · ${truncate(startCase(entry.lastChapterRead.title), { length: 24 })}`}
                      </p>
                      <p className="mt-0.5 text-xs text-base-content/50">Last read {formatDate(entry.createdAt)}</p>
                      <Link
                        to={`/admin/books/${entry.book?._id}/read?chapterId=${entry.lastChapterRead?._id}`}
                        className="btn btn-sm mt-auto w-fit rounded-full border-none bg-gold text-black hover:bg-gold/90"
                      >
                        Read
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className={`${cardClass} flex flex-col items-center gap-3 px-6 py-14 text-center`}>
                <RiBook2Line className="text-5xl text-base-content/30" />
                <p className="text-lg font-semibold">No reading history yet</p>
                <p className="max-w-xs text-sm text-base-content/60">Books and the last chapter you read will appear here.</p>
                <Link to="/admin/books" className="btn btn-sm mt-2 rounded-full border-none bg-gold text-black hover:bg-gold/90">
                  Browse books
                </Link>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

export default Profile;