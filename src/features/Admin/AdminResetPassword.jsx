import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { FaLink, FaRegEye, FaRegEyeSlash } from "react-icons/fa";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../../api/axios";

const LOGO_URL = "https://novel-angel.s3.sa-east-1.amazonaws.com/novelangelNewLogoCompressedNB.png";

const schema = yup.object().shape({
  password: yup
    .string()
    .required("Password is required")
    .min(8, "Password must be at least 8 characters long"),
  confirmPassword: yup
    .string()
    .required("Please confirm your password")
    .oneOf([yup.ref("password")], "Passwords do not match"),
});

const inputClass = "input input-bordered w-full rounded-xl bg-base-100 focus:border-gold focus:outline-none";

const AdminResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
  });

  const onSubmit = async (data) => {
    setSubmitting(true);
    setServerError("");
    try {
      await api.post(`/user/reset-password/${encodeURIComponent(token)}`, {
        password: data.password,
        confirmPassword: data.confirmPassword,
      });
      navigate("/login", {
        replace: true,
        state: { notice: "Your password has been updated. Log in with your new password." },
      });
    } catch (error) {
      setServerError(
        error.response?.data?.message || error.response?.data?.error || "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-admin-login-img bg-cover bg-center p-4">
      <div className="absolute inset-0 bg-black/85" />

      <div className="relative z-10 w-full max-w-md space-y-5 rounded-3xl border border-base-content/10 bg-base-200/90 p-6 shadow-2xl backdrop-blur sm:p-8">
        <div className="text-center">
          <img src={LOGO_URL} alt="Novel Angel" className="mx-auto h-24 w-auto object-contain" />
        </div>

        {!token ? (
          <div className="space-y-5 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-error/10 text-2xl text-error">
              <FaLink />
            </span>
            <div>
              <h1 className="font-erica text-3xl tracking-wide text-gold">This link isn’t valid</h1>
              <p className="mt-2 text-sm leading-relaxed text-base-content/60">
                The reset link is missing or incomplete. Request a new one and we’ll email it to you.
              </p>
            </div>
            <Link
              to="/forgot-password"
              className="btn w-full rounded-full border-none bg-gold text-base font-bold text-black hover:bg-gold/90"
            >
              Request a new link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <div className="text-center">
              <h1 className="font-erica text-3xl tracking-wide text-gold">Choose a new password</h1>
              <p className="mt-1 text-sm text-base-content/60">Use at least 8 characters.</p>
            </div>

            {serverError && (
              <div role="alert" className="alert alert-error rounded-2xl text-sm">
                <span>
                  {serverError}{" "}
                  <Link to="/forgot-password" className="font-semibold underline underline-offset-4">
                    Request a new link
                  </Link>
                </span>
              </div>
            )}

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">
                New password
              </label>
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
              <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-semibold">
                Confirm new password
              </label>
              <input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className={`${inputClass} ${errors.confirmPassword ? "input-error" : ""}`}
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && <p className="mt-1 text-xs text-error">{errors.confirmPassword.message}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn w-full gap-2 rounded-full border-none bg-gold text-base font-bold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
            >
              {submitting && <span className="loading loading-spinner loading-sm" />}
              {submitting ? "Updating..." : "Update password"}
            </button>
          </form>
        )}

        <p className="text-center text-sm">
          <Link to="/login" className="text-base-content/60 hover:text-gold">
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default AdminResetPassword;