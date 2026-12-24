import PropTypes from "prop-types";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { FiUpload } from "react-icons/fi";

const ALL_TAGS = [
  "Action", "Adventure", "Comedy", "Drama", "Romance", "Sci-fi",
  "Horror", "Thriller", "Revenge", "Female Protagonist", "Fantasy",
  "Male Protagonist", "Historical", "Mystery", "Supernatural", "Mature",
];

const bookSchema = yup.object().shape({
  title: yup.string().required("Title is required").min(6, "Too short").max(1000, "Too long"),
  author: yup.string().required("Author is required").min(3, "Too short").max(100, "Too long"),
  description: yup.string().required("Description is required").min(20, "Too short").max(6000, "Too long"),
  category: yup.string().required("Category is required"),
  buyMeACoffeeLink: yup.string()
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .url("Must be a valid URL"),
  country: yup.string().required("Country is required"),
  tags: yup.string().required("Tags are required"),
  bookImage: yup
    .mixed()
    .required("Book Image is required")
    .test("fileExists", "Book Image is required", (value) => value && value[0])
    .test("fileType", "Only image files (JPEG, PNG, GIF, WebP) are allowed",
      (value) => value && value[0] && ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(value[0].type))
    .test("fileSize", "File size must be less than 3MB",
      (value) => value && value[0] && value[0].size <= 3000000),
});

const inputClass = "input input-bordered w-full rounded-xl focus:border-gold focus:outline-none";
const selectClass = "select select-bordered w-full rounded-xl focus:border-gold focus:outline-none";
const cardClass = "rounded-3xl border border-base-content/10 bg-base-200 p-5 md:p-6";

function Field({ label, htmlFor, error, hint, children }) {
  return (
    <div className="form-control w-full">
      <label htmlFor={htmlFor} className="mb-1.5 text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-base-content/50">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-error">{error}</p>}
    </div>
  );
}

Field.propTypes = {
  label: PropTypes.node,
  htmlFor: PropTypes.string,
  error: PropTypes.string,
  hint: PropTypes.node,
  children: PropTypes.node,
};

// Two-option switch, e.g. Public / Admin only
function Segmented({ value, onChange, options }) {
  return (
    <div className="join w-full">
      {options.map((opt) => (
        <button
          key={String(opt.value)}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className={`btn join-item flex-1 ${value === opt.value ? `${opt.activeClass} border-transparent` : "btn-ghost border-base-content/20"}`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

Segmented.propTypes = {
  value: PropTypes.any,
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.any,
      label: PropTypes.node,
      activeClass: PropTypes.string,
    })
  ).isRequired,
};

// Tag chips: tap to toggle, or type your own and press Enter
function TagPicker({ value, onChange }) {
  const [draft, setDraft] = useState("");
  const selected = value ? value.split(",").map((t) => t.trim()).filter(Boolean) : [];
  const custom = selected.filter((t) => !ALL_TAGS.some((a) => a.toLowerCase() === t.toLowerCase()));
  const options = [...ALL_TAGS, ...custom];

  const isSelected = (tag) => selected.some((t) => t.toLowerCase() === tag.toLowerCase());
  const toggle = (tag) =>
    onChange((isSelected(tag) ? selected.filter((t) => t.toLowerCase() !== tag.toLowerCase()) : [...selected, tag]).join(","));

  const addDraft = () => {
    const tag = draft.trim().replace(/,/g, "");
    if (tag && !isSelected(tag)) onChange([...selected, tag].join(","));
    setDraft("");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {options.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => toggle(tag)}
            aria-pressed={isSelected(tag)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              isSelected(tag)
                ? "border-gold bg-gold text-black"
                : "border-base-content/20 text-base-content/70 hover:border-gold/60 hover:text-gold"
            }`}
          >
            {tag}
          </button>
        ))}
      </div>
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addDraft();
          }
        }}
        onBlur={addDraft}
        placeholder="Add a custom tag and press Enter"
        className="input input-bordered input-sm w-full rounded-full focus:border-gold focus:outline-none sm:max-w-xs"
      />
    </div>
  );
}

TagPicker.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
};

function CreateBook() {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(bookSchema),
    defaultValues: {
      title: "",
      author: "",
      description: "",
      category: "",
      country: "",
      buyMeACoffeeLink: "",
      tags: "Action",
      isPublished: true,
      bookImage: null,
    },
  });

  const { auth } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);

  const currentIsPublished = watch("isPublished");
  const descriptionLength = (watch("description") || "").length;
  const selectedFile = watch("bookImage")?.[0];

  // Live preview of the chosen cover
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const onSubmit = async (data) => {
    setLoading(true);

    const formData = new FormData();
    formData.append("title", data.title);
    formData.append("author", data.author);
    formData.append("description", data.description);
    formData.append("category", data.category);
    formData.append("country", data.country);
    formData.append("tags", data.tags); // Already a comma-separated string
    formData.append("status", "ongoing");
    formData.append("isPublished", data.isPublished);
    if (data.buyMeACoffeeLink) {
      formData.append("buyMeACoffeeLink", data.buyMeACoffeeLink);
    }
    formData.append("bookImage", data.bookImage[0]);

    try {
      // Don't set Content-Type manually: the browser adds the multipart boundary
      const response = await api.post("/admin/books", formData, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setSuccess("Book created 👍🏼 Redirecting to add chapter...");
      setError(null);
      reset();

      // Go to add-chapter with the slug (fallback to _id)
      setTimeout(() => {
        const newBook = response.data.data;
        navigate(`/admin/add-chapter/${newBook.slug || newBook._id}`);
      }, 3000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create book. Please try again.");
      setSuccess(null);
    } finally {
      setLoading(false);
    }
  };

  // Clear messages after 5 seconds
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [success, error]);

  return (
    <div className="p-4 md:p-6">
      {/* Toasts */}
      {(success || error) && (
        <div className="toast toast-top toast-center z-50 animate__animated animate__fadeInDown">
          {success && (
            <div role="status" className="alert alert-success shadow-lg">
              <span>{success}</span>
            </div>
          )}
          {error && (
            <div role="alert" className="alert alert-error shadow-lg">
              <span>{error}</span>
            </div>
          )}
        </div>
      )}

      <header className="mb-6">
        <h1 className="font-erica text-3xl tracking-wide text-gold md:text-4xl">New book</h1>
        <p className="mt-1 text-sm text-base-content/60">Fill in the details, then add chapters on the next step.</p>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr] lg:items-start">
          {/* Cover upload */}
          <div className="lg:sticky lg:top-6">
            <div className={cardClass}>
              <p className="mb-3 text-sm font-semibold">Cover</p>

              <label
                htmlFor="bookImage"
                className={`group relative mx-auto flex aspect-[3/4] w-56 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-colors lg:w-full ${
                  errors.bookImage ? "border-error" : "border-base-content/20 hover:border-gold/60"
                } ${previewUrl ? "border-solid border-transparent shadow-xl" : "bg-base-300/50"}`}
              >
                {previewUrl ? (
                  <>
                    <img src={previewUrl} alt="Book cover preview" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                      Change cover
                    </span>
                  </>
                ) : (
                  <span className="flex flex-col items-center gap-2 px-4 text-center text-sm text-base-content/60">
                    <FiUpload className="text-3xl text-gold" />
                    <span className="font-semibold text-base-content">Upload cover</span>
                    <span className="text-xs">JPG, PNG, GIF or WebP · max 3MB</span>
                  </span>
                )}
              </label>
              <input type="file" id="bookImage" accept="image/*" {...register("bookImage")} className="sr-only" />

              {selectedFile && (
                <p className="mt-3 truncate text-center text-xs text-base-content/60">{selectedFile.name}</p>
              )}
              {errors.bookImage && <p role="alert" className="mt-2 text-center text-xs text-error">{errors.bookImage.message}</p>}
            </div>
          </div>

          {/* Fields */}
          <div className="space-y-6">
            <section className={`${cardClass} space-y-4`}>
              <h2 className="font-bold">Basics</h2>
              <Field label="Title" htmlFor="title" error={errors.title?.message}>
                <input id="title" type="text" {...register("title")} className={inputClass} />
              </Field>
              <Field label="Author" htmlFor="author" error={errors.author?.message}>
                <input id="author" type="text" {...register("author")} className={inputClass} />
              </Field>
              <Field
                label="Description"
                htmlFor="description"
                error={errors.description?.message}
                hint={`${descriptionLength.toLocaleString()} / 6,000`}
              >
                <textarea id="description" {...register("description")} className="textarea textarea-bordered h-44 w-full rounded-xl leading-relaxed focus:border-gold focus:outline-none" />
              </Field>
            </section>

            <section className={`${cardClass} space-y-4`}>
              <h2 className="font-bold">Classification</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category" htmlFor="category" error={errors.category?.message}>
                  <select id="category" {...register("category")} className={selectClass}>
                    <option value="">Select category</option>
                    <option value="BL">BL</option>
                    <option value="GL">GL</option>
                    <option value="BG">BG</option>
                    <option value="No CP">No CP</option>
                  </select>
                </Field>
                <Field label="Country" htmlFor="country" error={errors.country?.message}>
                  <select id="country" {...register("country")} className={selectClass}>
                    <option value="">Select country</option>
                    <option value="Chinese">Chinese</option>
                    <option value="Japanese">Japanese</option>
                    <option value="South Korean">South Korean</option>
                  </select>
                </Field>
              </div>

              <Field label="Tags" htmlFor="tags" error={errors.tags?.message}>
                <Controller
                  name="tags"
                  control={control}
                  render={({ field }) => <TagPicker value={field.value} onChange={field.onChange} />}
                />
              </Field>
            </section>

            <section className={`${cardClass} space-y-4`}>
              <h2 className="font-bold">Publishing</h2>
              <Field label="Visibility" hint="Admin-only books are hidden from readers until you make them public.">
                <Segmented
                  value={currentIsPublished}
                  onChange={(v) => setValue("isPublished", v, { shouldDirty: true })}
                  options={[
                    { value: true, label: "Visible to readers", activeClass: "btn-info" },
                    { value: false, label: "Admin only", activeClass: "btn-error" },
                  ]}
                />
              </Field>

              <Field label="Link to the complete ebook" htmlFor="buyMeACoffeeLink" error={errors.buyMeACoffeeLink?.message} hint="Optional.">
                <input
                  id="buyMeACoffeeLink"
                  type="url"
                  placeholder="https://buymeacoffee.com/..."
                  {...register("buyMeACoffeeLink")}
                  className={inputClass}
                />
              </Field>
            </section>
          </div>
        </div>

        {/* Sticky action bar */}
        <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-base-content/10 bg-base-100/90 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="hidden text-sm text-base-content/60 sm:block">New books start as “ongoing”. You’ll add chapters next.</p>
            <button
              type="submit"
              className="btn ml-auto rounded-full border-none bg-gold px-8 text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
              disabled={loading}
            >
              {loading && <span className="loading loading-spinner loading-sm" />}
              Create book
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default CreateBook;