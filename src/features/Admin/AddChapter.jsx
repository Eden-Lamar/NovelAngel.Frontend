import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import api from "../../api/axios";
import { CiLock, CiUnlock  } from "react-icons/ci";
import { GiTwoCoins } from "react-icons/gi";
// import { useAuth } from "../../context/AuthContext";
import { startCase, truncate, capitalize } from 'lodash';
import ReactQuill, { Quill } from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import ScheduleDatePicker from "../../components/admin/ScheduleDatePicker";


// 2. Register a Custom CSS Class Attribute
// This tells Quill: "If we use the 'tight' format, add the class 'ql-tight'"
const Parchment = Quill.import('parchment');
const TightClass = new Parchment.Attributor.Class('tight', 'tight', {
  scope: Parchment.Scope.BLOCK
});
Quill.register(TightClass, true);

// Define Quill Toolbar Modules (Customize buttons)
const modules = {
  toolbar: [
    [{ 'header': [1, 2, false] }],
    ['bold', 'italic', 'underline', 'strike'], // toggled buttons
    ['blockquote', 'code-block'],
    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
    [{ 'tight': 'spacing' }], // custom tight line spacing button
    ['clean'] // remove formatting button
  ],
  clipboard: {
    // This stops Quill from adding extra newlines when pasting from the clipboard to match visual spacing
    matchVisual: false, 
  }
};

const formats = [
  'header',
  'bold', 'italic', 'underline', 'strike',
  'list', 'bullet', 'blockquote', 'code-block',
  'tight' // include custom tight format
];

// Define validation schema with Yup
const chapterSchema = yup.object().shape({
  title: yup.string().required("Title is required").min(3, "Too Short!").max(1000, "Too long"),
  content: yup.string().required("Content is required").min(20, "Content must be at least 20 characters"),
  isLocked: yup.boolean(),
  scheduledReleaseDate: yup.string().nullable().notRequired(),
	coinCost: yup.number().when("isLocked", {
    is: true,
    then: schema => schema.required("Coin cost is required for locked chapters").oneOf([10, 20, 30, 40, 50, 60]),
    otherwise: schema => schema.notRequired().transform(() => 0)
  }),
});

function AddChapter() {
  // Initialize form with React Hook Form
  const { 
    register, 
    handleSubmit, 
    reset,
		setValue,
		watch,
    control,  
    formState: { errors }
  } = useForm({
    resolver: yupResolver(chapterSchema),
      defaultValues: {
			title: "",
			content: "",
			isLocked: false,
      scheduledReleaseDate: "",
			coinCost: 10, // default to 10
		},
  });

  // Get auth context and bookId from URL
  // const { auth } = useAuth();
  const { bookId } = useParams();
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [book, setBook] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [chapterCount, setChapterCount] = useState(0);
  const [fetchError, setFetchError] = useState(null);
  const [fetchLoading, setFetchLoading] = useState(true);

  // --- NEW: State to hold the actual MongoDB ID ---
  const [realBookId, setRealBookId] = useState(null);

  // Fetch book details (including chapters)
  useEffect(() => {
    const fetchBookData = async () => {
      setFetchLoading(true); // Start loading
      try {
        const response = await api.get(`/books/${bookId}`, {
          headers: {
            "Cache-Control": "no-cache", // Prevent cached response
          },
        });
        // console.log("Book data fetched successfully:", response.data);
        if (!response.data.data) {
          throw new Error("Book data not found in response");
        }
        setBook(response.data.data);

        // --- NEW: Save the real ID ---
        setRealBookId(response.data.data._id)

        setChapters(response.data.data.chapters);
        setChapterCount(response.data.data.chapters.length);
        setFetchError(null);

        // Reset form with dynamic isLocked default based on freeChapters
        reset({
          title: "",
          content: "",
          isLocked: (response.data.data.chapters.length + 1) > response.data.data.freeChapters,
          scheduledReleaseDate: "",
					coinCost: (response.data.data.chapters.length + 1) > response.data.data.freeChapters ? 10 : 0
        });
      } catch (err) {
        const errorMessage = err.response?.status === 404 
          ? "Book not found. Please check the book ID."
          : err.message || "Failed to load book details.";
        setFetchError(errorMessage);
        // console.error("Error fetching book data:", errorMessage);
      } finally {
        setFetchLoading(false); // End loading
      }
    };
    fetchBookData();
  }, [bookId, reset]);

  // Handle form submission
  const onSubmit = async (data) => {
    if (!book) {
      setError("Cannot create chapter: Book details not loaded.");
      return;
    }
    setLoading(true); // Show spinner
    try {
      const response = await api.post(
        `/admin/books/${realBookId || bookId}/chapters`,
        {
          title: data.title,
          content: data.content, // This will now be an HTML string because of react-quill
          isLocked: data.isLocked,
					coinCost:  data.isLocked ? data.coinCost : 0,
          // NEW: Include specific schedule
          scheduledReleaseDate: data.isLocked && data.scheduledReleaseDate ? `${data.scheduledReleaseDate}Z` : null
        }
      );
      // console.log("Chapter created successfully:", response.data);
      setSuccess("Chapter created successfully!");
      setError(null); // Clear any previous errors
      // Update chapters and chapter count
      setChapters((prev) => [...prev, response.data.data].sort((a, b) => a.chapterNo - b.chapterNo));
      // Reset form field
      reset({
        title: "",
        content: "",
        scheduledReleaseDate: "",
        isLocked: (chapterCount + 2) > book.freeChapters,
				coinCost: (chapterCount + 1) > book.freeChapters ? 10 : 0
      });
      // Update chapter count
      setChapterCount((prev) => prev + 1);
    } catch (err) {
      const errorMessage = err.response?.data?.error || "Failed to create chapter. Please try again.";
      setError(errorMessage);
      // console.error("Error creating chapter:", errorMessage);
      setSuccess(null); // Clear any previous success message
    } finally {
      setLoading(false); // Hide spinner
    }
  };

  // Clear success/error messages after 5 seconds
  useEffect(() => {
    if (fetchError || success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
        setFetchError(null);
      }, 5000);
      return () => clearTimeout(timer); // Cleanup timer
    }
  }, [success, error, fetchError]);
	
	// Coin cost options
  const coinOptions = [10, 20, 30, 40, 50, 60];

  // Calculate current New York time for the 'min' attribute
  const nyTime = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const year = nyTime.getFullYear();
  const month = String(nyTime.getMonth() + 1).padStart(2, '0');
  const day = String(nyTime.getDate()).padStart(2, '0');
  const hours = String(nyTime.getHours()).padStart(2, '0');
  const minutes = String(nyTime.getMinutes()).padStart(2, '0');
  
  const minDateTime = `${year}-${month}-${day}T${hours}:${minutes}`;

  return (
    <div className="relative add-chapter-form p-6">
      {/* Display fetch error if book data fails to load */}
      {!fetchLoading && fetchError && (
        <div className="w-1/2 mt-3 mx-auto block animate__animated animate__fadeInDown">
          <div role="alert" className="alert alert-error">
            <svg
              className="h-6 w-6 shrink-0 stroke-current"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{fetchError}</span>
          </div>
        </div>
      )}
      
      {/* Display success or error messages */}
      <div className={`fixed top-14 left-1/2 transform -translate-x-1/2 mt-3 w-1/2 z-20 ${success || error ? "block animate__animated animate__fadeInDown" : "hidden"}`} style={{ marginLeft: '-210px' }}>
        {success && (
          <div role="alert" className="alert alert-success w-full text-center">
            <svg
              className="h-6 w-6 shrink-0 stroke-current"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{success}</span>
          </div>
        )}
        {error && (
          <div role="alert" className="alert alert-error w-full text-center">
            <svg
              className="h-6 w-6 shrink-0 stroke-current"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{error}</span>
          </div>
        )}
      </div>
      <h2 className="text-2xl font-bold mb-4">Add Chapter {chapterCount + 1}</h2>

      <div className="flex space-x-5 items-start">
        {/* Display book details */}
        {!fetchLoading && book && (
          <div className="w-2/5">        
            <div className="relative shadow-xl w-2/3 overflow-hidden group">
              <div className="overflow-hidden aspect-[3/4] w-full rounded-xl">
                <img
                  src={book.bookImage}
                  alt={book.title}
                  className="object-cover h-full w-full transform transition-transform duration-300 ease-in-out rounded-xl group-hover:scale-105"
                />
              </div>
              	{/* Background overlay */}
              <div className="absolute inset-0 bg-black opacity-40 rounded-xl"></div>
              <div className="absolute inset-0 flex flex-col p-4">
                <h2 className="card-title text-white text-base font-medium group-hover:text-transparent bg-clip-text bg-gradient-to-r from-gold to-cyan-500">{truncate(startCase(book.title))}</h2>
                <p className="text-white">Chapter {chapterCount + 1}</p>
              </div>

              {/* Top-Right: Admin Only Visibility Badge */}
              {book.isPublished === false && (
                <div className="absolute top-2 right-2 flex items-center gap-1 bg-blue-600/95 text-white text-xs font-bold rounded-full px-2.5 py-1 shadow-md border border-blue-400/50">
                  <span>Admin Only</span>
                </div>
              )}
            </div>

              
            {/* Display chapter table */}
            {chapters.length > 0 ? (
              <div className="overflow-x-auto mt-10 max-h-screen overflow-y-auto custom-scrollbar">
                <table className="table table-zebra w-full bg-custom-striped relative">
                {/* Added sticky header so you don't lose context while scrolling */}
                  <thead className="sticky top-0 z-10 bg-slate-900 shadow-sm">
                    <tr>
                      <th className="py-4 text-base text-gray-200">Chapter</th>
                      <th className="py-4 text-base text-gray-200">Title</th>
                      <th className="py-4 text-base text-gray-200">Locked Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chapters.map((chapter) => (
                      <tr key={chapter._id}>
                        <th  className="py-4 text-base">{chapter.chapterNo}</th>
                        <td  className="py-4 text-base">{capitalize(chapter.title)}</td>
                        <td  className="py-4 text-base">
                          <div className="lg:tooltip" data-tip={chapter.isLocked ? "Locked" : "Free"}>
                            {chapter.isLocked ? (
                              <CiLock  className="text-red-500"/>
                            ) : (
                              <CiUnlock className="text-green-500"/>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center mt-12 text-xl">
                <p>No chapters</p>
              </div>
            )}
            
        </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 w-8/12 mx-auto">
          <div>
            <label htmlFor="title" className="block mb-1 font-semibold">Chapter {chapterCount + 1} Title</label>
            <input
              type="text"
              {...register("title")}
              className="w-full p-2 rounded text-black outline-none bg-slate-200"
              disabled={fetchLoading || !!fetchError}
            />
            {errors.title && <p className="text-red-500">{errors.title.message}</p>}
          </div>

          <div>
            <label htmlFor="content" className="block mb-1 font-semibold">Content</label>
            <div className="h-[1056px]">
                <Controller
                  name="content"
                  control={control}
                  render={({ field }) => (
                    <ReactQuill 
                      theme="snow"
                      value={field.value} 
                      onChange={field.onChange}
                      modules={modules}
                      formats={formats}
                      className="h-full flex flex-col bg-slate-200 text-black rounded" // Applied similar bg style
                      placeholder="Write or paste your chapter content here..."
                      readOnly={fetchLoading || !!fetchError}
                    />
                  )}
                />
            </div>
            {errors.content && <p className="text-red-500">{errors.content.message}</p>}
          </div>

					{watch("isLocked") && (
            <div className="bg-gray-800/50 p-4 rounded-xl border border-gray-700 space-y-4">
              <div>
                <label htmlFor="coinCost" className="block mb-1 font-semibold">Select Coin Cost</label>
                <div className="grid grid-cols-3 gap-3">
                  {coinOptions.map((cost) => (
                    <button
                      key={cost}
                      type="button"
                      onClick={() => setValue("coinCost", cost, {shouldValidate: true})}
                      className={`text-base btn  
                        ${watch("coinCost") === cost 
                          ? "btn-info text-white" 
                          : "btn-outline btn-ghost"
                        }`}
                        disabled={fetchLoading || !!fetchError}
                      aria-label={`Set coin cost to ${cost}`}
                    >
                      <GiTwoCoins className="mr-1"/>
                      {cost}
                    </button>
                  ))}
                </div>
                {errors.coinCost && <p className="text-red-500 mt-1">{errors.coinCost.message}</p>}
              </div>

              {/* NEW: Reusable Date Picker */}
              <ScheduleDatePicker 
                register={register} 
                name="scheduledReleaseDate" 
                min={minDateTime} 
                disabled={fetchLoading || !!fetchError} 
                error={errors.scheduledReleaseDate} 
              />
            </div>
          )}

          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                {...register("isLocked")}
                className="checkbox checkbox-info"
                disabled={fetchLoading || !!fetchError || (book && chapterCount + 1 <= book.freeChapters)}
              />
              <span>Lock Chapter (Premium Content)</span>
            </label>
            {errors.isLocked && <p className="text-red-500">{errors.isLocked.message}</p>}
          </div>

          <div className="flex justify-center">
            <button 
              type="submit" 
              className="btn btn-outline btn-info w-3/4 flex items-center gap-2  disabled:opacity-100 disabled:cursor-not-allowed"
              disabled={loading || fetchLoading || !!fetchError}
            >
              {loading && <span className="loading loading-spinner"></span>}
              Add Chapter
            </button>
          </div>
        </form>
      </div>

    </div>
  );
}

export default AddChapter;