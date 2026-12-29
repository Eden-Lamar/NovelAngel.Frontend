import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { FaRegEyeSlash, FaRegEye } from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/axios";

const LOGO_URL = "https://novel-angel.s3.sa-east-1.amazonaws.com/novelangelNewLogoCompressedNB.png";

const registerSchema = yup.object().shape({
  username: yup.string().required("Username is required").min(3, "Too Short").max(30, "Too Long"),
  email: yup.string().email("Invalid email").required("Email is required"),
  password: yup
    .string()
    .required("Password is required")
    .min(8, "Password must be at least 8 characters long"),
  role: yup.string().required("Please enter role"),
  adminCode: yup.string().required("Admin access code is required"),
});

const inputClass = "input input-bordered w-full rounded-xl bg-base-100 focus:border-gold focus:outline-none";

const AdminRegister = () => {
  const { clearAuth } = useAuth();
  const navigate = useNavigate();
  const redirectTimer = useRef(null);

  // Auto-logout when arriving on the sign-up page
  useEffect(() => {
    clearAuth();
  }, [clearAuth]);

  // Don't redirect after the page has been left
  useEffect(() => () => clearTimeout(redirectTimer.current), []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(registerSchema),
    defaultValues: { role: "admin" },
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [success, setSuccess] = useState(false);

  const onSubmit = async (data) => {
    setLoading(true);
    setServerError(null);

    try {
      await api.post("/user/register", data);
      setSuccess(true);
      redirectTimer.current = setTimeout(() => navigate("/login"), 2000);
    } catch (error) {
      setServerError(
        error.response?.data?.message || error.response?.data?.error || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-admin-register-img bg-cover bg-center p-4">
      <div className="absolute inset-0 bg-black/85" />

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="relative z-10 w-full max-w-md space-y-5 rounded-3xl border border-base-content/10 bg-base-200/90 p-6 shadow-2xl backdrop-blur sm:p-8"
      >
        <div className="text-center">
          <img src={LOGO_URL} alt="Novel Angel" className="mx-auto h-24 w-auto object-contain" />
          <h1 className="mt-3 font-erica text-3xl tracking-wide text-gold">Admin sign up</h1>
          <p className="mt-1 text-sm text-base-content/60">Create an account for the Novel Angel dashboard.</p>
        </div>

        {serverError && (
          <p role="alert" className="rounded-xl border border-error/40 bg-error/10 px-3 py-2 text-sm text-error">
            {serverError}
          </p>
        )}
        {success && (
          <p role="status" className="rounded-xl border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">
            Account created. Taking you to login…
          </p>
        )}

        <div>
          <label htmlFor="username" className="mb-1.5 block text-sm font-semibold">Username</label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            className={`${inputClass} ${errors.username ? "input-error" : ""}`}
            {...register("username")}
          />
          {errors.username && <p className="mt-1 text-xs text-error">{errors.username.message}</p>}
        </div>

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className={`${inputClass} ${errors.email ? "input-error" : ""}`}
            {...register("email")}
          />
          {errors.email && <p className="mt-1 text-xs text-error">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">Password</label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className={`${inputClass} pr-12 ${errors.password ? "input-error" : ""}`}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-base-content/60 hover:text-base-content"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <FaRegEye /> : <FaRegEyeSlash />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-error">{errors.password.message}</p>}
        </div>

        <div>
          <label htmlFor="adminCode" className="mb-1.5 block text-sm font-semibold">Admin access code</label>
          <input
            id="adminCode"
            type="password"
            autoComplete="off"
            className={`${inputClass} ${errors.adminCode ? "input-error" : ""}`}
            {...register("adminCode")}
          />
          {errors.adminCode ? (
            <p className="mt-1 text-xs text-error">{errors.adminCode.message}</p>
          ) : (
            <p className="mt-1 text-xs text-base-content/50">Ask the site owner for this code.</p>
          )}
        </div>

        {/* Hidden role field */}
        <input type="hidden" {...register("role")} />

        <button
          type="submit"
          disabled={loading || success}
          className="btn w-full gap-2 rounded-full border-none bg-gold text-base font-bold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
        >
          {loading && <span className="loading loading-spinner loading-sm" />}
          {loading ? "Creating account..." : "Sign up"}
        </button>

        <p className="text-center text-sm text-base-content/60">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-gold hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
};

export default AdminRegister;