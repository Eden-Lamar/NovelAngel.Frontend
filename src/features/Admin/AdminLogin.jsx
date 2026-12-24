import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { FaRegEyeSlash, FaRegEye } from "react-icons/fa";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";

const LOGO_URL = "https://novel-angel.s3.sa-east-1.amazonaws.com/novelangelNewLogoCompressedNB.png";

const loginSchema = yup.object().shape({
  email: yup.string().email("Invalid email").required("Email is required"),
  password: yup
    .string()
    .required("Password is required")
    .min(8, "Password must be at least 8 characters long"),
});

const inputClass = "input input-bordered w-full rounded-xl bg-base-100 focus:border-gold focus:outline-none";

const AdminLogin = () => {
  const { login, authError, clearAuth } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(loginSchema),
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (data) => {
    setLoading(true);
    setLoginError(null);

    try {
      const response = await api.post("/user/login", data);
      // Extract token from response headers
      const token = response.headers["authorization"]?.split(" ")[1];

      if (token) {
        login({ token }); // Save token in AuthContext and localStorage
      } else {
        setLoginError("Authentication failed. No token received.");
      }
    } catch (error) {
      setLoginError(error.response?.data?.error || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Run clearAuth only once when this component mounts
  useEffect(() => {
    clearAuth();
  }, [clearAuth]);

  // Auto-dismiss the login error
  useEffect(() => {
    if (!loginError) return;
    const timer = setTimeout(() => setLoginError(null), 5000);
    return () => clearTimeout(timer);
  }, [loginError]);

  const errorMessage = loginError || authError;

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-admin-login-img bg-cover bg-center p-4">
      <div className="absolute inset-0 bg-black/85" />

      {errorMessage && (
        <div className="toast toast-top toast-center z-20">
          <div role="alert" className="alert alert-error rounded-2xl text-sm">
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="relative z-10 w-full max-w-md space-y-5 rounded-3xl border border-base-content/10 bg-base-200/90 p-6 shadow-2xl backdrop-blur sm:p-8"
      >
        <div className="text-center">
          <img src={LOGO_URL} alt="Novel Angel" className="mx-auto h-16 w-auto object-contain" />
          <h1 className="mt-3 font-erica text-3xl tracking-wide text-gold">Admin login</h1>
          <p className="mt-1 text-sm text-base-content/60">Welcome back. Sign in to the dashboard.</p>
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
              autoComplete="current-password"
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

        <button
          type="submit"
          disabled={loading}
          className="btn w-full gap-2 rounded-full border-none bg-gold text-base font-bold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
        >
          {loading && <span className="loading loading-spinner loading-sm" />}
          {loading ? "Signing in..." : "Log in"}
        </button>

        <p className="text-center text-sm text-base-content/60">
          Don&apos;t have an account?{" "}
          <Link to="/register" className="font-semibold text-gold hover:underline">
            Sign up
          </Link>
        </p>
      </form>
    </div>
  );
};

export default AdminLogin;