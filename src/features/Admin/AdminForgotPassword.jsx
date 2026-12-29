import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { FaRegEnvelope } from "react-icons/fa";
import { IoArrowBack } from "react-icons/io5";
import { Link } from "react-router-dom";
import api from "../../api/axios";

const LOGO_URL = "https://novel-angel.s3.sa-east-1.amazonaws.com/novelangelNewLogoCompressedNB.png";
const RESEND_SECONDS = 30;

const schema = yup.object().shape({
  email: yup.string().email("Invalid email").required("Email is required"),
});

const inputClass = "input input-bordered w-full rounded-xl bg-base-100 focus:border-gold focus:outline-none";

const AdminForgotPassword = () => {
  const [sentTo, setSentTo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
  });

  // Resend countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendLink = async (email) => {
    setSubmitting(true);
    setServerError("");
    try {
      // app: "admin" makes the email link point to the admin app
      await api.post("/user/forgot-password", { email: email.trim(), app: "admin" });
      setSentTo(email.trim());
      setCooldown(RESEND_SECONDS);
    } catch (error) {
      setServerError(
        error.response?.data?.message || error.response?.data?.error || "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmit = (data) => sendLink(data.email);

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-admin-login-img bg-cover bg-center p-4">
      <div className="absolute inset-0 bg-black/85" />

      <div className="relative z-10 w-full max-w-md space-y-5 rounded-3xl border border-base-content/10 bg-base-200/90 p-6 shadow-2xl backdrop-blur sm:p-8">
        <div className="text-center">
          <img src={LOGO_URL} alt="Novel Angel" className="mx-auto h-24 w-auto object-contain" />
        </div>

        {sentTo ? (
          <div className="space-y-5 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gold/10 text-2xl text-gold">
              <FaRegEnvelope />
            </span>
            <div>
              <h1 className="font-erica text-3xl tracking-wide text-gold">Check your inbox</h1>
              <p className="mt-2 text-sm leading-relaxed text-base-content/60">
                If an admin account exists for <strong className="break-all text-base-content">{sentTo}</strong>,
                we’ve sent a link to reset the password. It expires in 1 hour.
              </p>
              <p className="mt-2 text-xs text-base-content/50">Can’t find it? Check your spam folder.</p>
            </div>

            {serverError && (
              <div role="alert" className="alert alert-error rounded-2xl text-sm">
                <span>{serverError}</span>
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => sendLink(sentTo)}
                disabled={submitting || cooldown > 0}
                className="btn w-full gap-2 rounded-full border-base-content/20 bg-transparent font-semibold hover:border-base-content/40 hover:bg-base-content/5 disabled:bg-transparent disabled:text-base-content/40"
              >
                {submitting && <span className="loading loading-spinner loading-sm" />}
                {cooldown > 0 ? `Resend email in ${cooldown}s` : "Resend email"}
              </button>
              <button
                type="button"
                onClick={() => setSentTo("")}
                className="text-sm text-base-content/60 underline underline-offset-4 hover:text-gold"
              >
                Use a different email
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <div className="text-center">
              <h1 className="font-erica text-3xl tracking-wide text-gold">Forgot password?</h1>
              <p className="mt-1 text-sm text-base-content/60">
                Enter your admin email and we’ll send you a link to choose a new password.
              </p>
            </div>

            {serverError && (
              <div role="alert" className="alert alert-error rounded-2xl text-sm">
                <span>{serverError}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className={`${inputClass} ${errors.email ? "input-error" : ""}`}
                {...register("email")}
              />
              {errors.email && <p className="mt-1 text-xs text-error">{errors.email.message}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn w-full gap-2 rounded-full border-none bg-gold text-base font-bold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
            >
              {submitting && <span className="loading loading-spinner loading-sm" />}
              {submitting ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}

        <p className="text-center text-sm">
          <Link to="/login" className="inline-flex items-center gap-2 text-base-content/60 hover:text-gold">
            <IoArrowBack /> Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default AdminForgotPassword;