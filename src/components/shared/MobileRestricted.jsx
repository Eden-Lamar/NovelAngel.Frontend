import { useNavigate } from "react-router-dom";
// import { RiComputerLine } from "react-icons/ri";
import { FaArrowLeft } from "react-icons/fa";
import "animate.css";

const LOGO_URL = "https://novel-angel.s3.sa-east-1.amazonaws.com/novelangelNewLogoCompressedNB.png";

const MobileRestricted = () => {
  const navigate = useNavigate();

  return (
    <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#0f1419] px-6 py-10">
      {/* soft gold glow behind the card */}
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full " />

      <main className="animate__animated animate__fadeInUp relative z-10 w-full max-w-md rounded-3xl border border-base-content/10 bg-base-200/80 p-8 text-center shadow-2xl backdrop-blur sm:p-10">
        <img src={LOGO_URL} alt="Novel Angel" className="mx-auto h-20 w-auto object-contain" />

        {/* <div className="mx-auto mt-8 flex h-20 w-20 items-center justify-center rounded-3xl border border-gold/30 bg-gold/10 text-4xl text-gold shadow-lg shadow-gold/10">
          <RiComputerLine />
        </div> */}

        <h1 className="mt-6 font-erica text-3xl leading-tight tracking-wide text-gold">Best on a bigger screen</h1>
        <p className="mt-3 text-base leading-relaxed text-base-content/70">
          The admin portal is built for large screens, so nothing gets squeezed while you manage your novels. Please switch to a
          laptop or desktop.
        </p>

        <button
          type="button"
          onClick={() => navigate("/login")}
          className="btn mt-8 w-full gap-2 rounded-full border-none bg-gold text-base font-bold text-black hover:bg-gold/90"
        >
          <FaArrowLeft /> Back to login
        </button>
      </main>
    </div>
  );
};

export default MobileRestricted;