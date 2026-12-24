import { useState, useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import api from "../../api/axios";
import { capitalize } from "lodash";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiUpload } from "react-icons/fi";
import { FaArrowLeft } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { getCountryFlagCode } from "../../helperFunction";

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
  country: yup.string().required("Country is required"),
  tags: yup.string().required("Tags are required"),
  buyMeACoffeeLink: yup.string().url("Must be a valid URL").nullable(),
  status: yup.string().required("Status is required"),
  bookImage: yup
    .mixed()
    .nullable()
    .test("fileType", "Only image files (JPEG, PNG, GIF, WebP) are allowed",
      (value) => !value || !value[0] || ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(value[0].type))
    .test("fileSize", "File size must be less than 3MB",
      (value) => !value || !value[0] || value[0].size <= 3000000),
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

// Two-option switch, e.g. Ongoing / Completed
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

function EditBook() {
  const { auth } = useAuth();
  const { bookId } = useParams();
  const navigate = useNavigate();
  const prevObjectUrlRef = useRef(null);

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [initialBookData, setInitialBookData] = useState(null);
  const [realBookId, setRealBookId] = useState(null);

  const { register, handleSubmit, control, setValue, formState: { errors, isDirty }, watch } = useForm({
    resolver: yupResolver(bookSchema),
    defaultValues: {
      title: "",
      author: "",
      description: "",
      category: "",
      country: "",
      tags: "Action",
      status: "ongoing",
      isPublished: true,
      buyMeACoffeeLink: "",
      bookImage: null,
    },
  });

  const { onChange: bookImageOnChange, ...bookImageProps } = register("bookImage");
  const bookImage = watch("bookImage");
  const currentStatus = watch("status");
  const currentCountry = watch("country");
  const currentIsPublished = watch("isPublished");
  const currentTitle = watch("title");
  const descriptionLength = (watch("description") || "").length;

  // Fetch book data
  useEffect(() => {
    const fetchBook = async () => {
      setFetchLoading(true);
      try {
        const response = await api.get(`/books/${bookId}`);
        const book = response.data.data;

        setRealBookId(book._id);

        setValue("title", book.title);
        setValue("author", book.author);
        setValue("description", book.description);
        setValue("category", book.category);
        setValue("country", book.country || "");
        setValue("tags", book.tags.join(","));
        setValue("status", book.status);
        setValue("isPublished", book.isPublished);
        setValue("buyMeACoffeeLink", book.buyMeACoffeeLink || "");
        setPreviewUrl(book.bookImage || null);

        setInitialBookData({
          title: book.title,
          author: book.author,
          description: book.description,
          category: book.category,
          country: book.country || "",
          tags: book.tags.join(","),
          status: book.status,
          isPublished: book.isPublished ?? true,
          buyMeACoffeeLink: book.buyMeACoffeeLink || "",
          bookImage: book.bookImage || null,
        });

        setFetchLoading(false);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load book details.");
        setFetchLoading(false);
      }
    };
    fetchBook();
    // Revoke any created object URL on unmount
    return () => {
      if (prevObjectUrlRef.current) {
        URL.revokeObjectURL(prevObjectUrlRef.current);
        prevObjectUrlRef.current = null;
      }
    };
  }, [bookId, setValue]);

  // Release the previous object URL, then show the new preview
  const handleLocalFileSelect = (files) => {
    if (!files || files.length === 0) return;
    if (prevObjectUrlRef.current) URL.revokeObjectURL(prevObjectUrlRef.current);
    const objectUrl = URL.createObjectURL(files[0]);
    prevObjectUrlRef.current = objectUrl;
    setPreviewUrl(objectUrl);
  };

  // Clear messages
  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError(null);
        setSuccess(null);
      }, 2800);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  const hasNewImage = Boolean(initialBookData) && Boolean(bookImage) && bookImage.length > 0;
  const isFormChanged = isDirty || hasNewImage;

  const onSubmit = async (data) => {
    setLoading(true);
    const formData = new FormData();

    formData.append("title", data.title);
    formData.append("author", data.author);
    formData.append("description", data.description);
    formData.append("category", data.category);
    formData.append("country", data.country);

    if (data.tags) {
      // Backend expects a stringified array
      const tagsArray = [...new Set(data.tags.split(",").map((tag) => tag.trim()).filter((tag) => tag))];
      formData.append("tags", JSON.stringify(tagsArray));
    }

    formData.append("status", data.status);
    formData.append("isPublished", data.isPublished);
    // Append link even if empty, so it can be cleared
    if (data.buyMeACoffeeLink !== undefined) {
      formData.append("buyMeACoffeeLink", data.buyMeACoffeeLink);
    }

    // Append file only if a new one was selected
    if (data.bookImage && data.bookImage.length > 0) {
      formData.append("bookImage", data.bookImage[0]);
    }

    try {
      // Don't set Content-Type manually: the browser adds the multipart boundary
      const response = await api.put(`/admin/books/${realBookId || bookId}`, formData, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setSuccess("Book updated 🤘🏼");
      setError(null);

      // Reload form values from the saved book
      const updated = response.data.data;
      setValue("title", updated.title);
      setValue("author", updated.author);
      setValue("description", updated.description);
      setValue("category", updated.category);
      setValue("country", updated.country || "");
      setValue("tags", updated.tags.join(","));
      setValue("status", updated.status);
      setValue("isPublished", updated.isPublished ?? true);
      setValue("buyMeACoffeeLink", updated.buyMeACoffeeLink || "");

      setPreviewUrl(updated.bookImage || null);

      setInitialBookData({
        title: updated.title,
        author: updated.author,
        description: updated.description,
        category: updated.category,
        country: updated.country || "",
        tags: updated.tags.join(","),
        status: updated.status,
        isPublished: updated.isPublished ?? true,
        bookImage: updated.bookImage || null,
        buyMeACoffeeLink: updated.buyMeACoffeeLink || "",
      });

      // Redirect after a short delay
      setTimeout(() => navigate(`/admin/books/${updated.slug || updated._id}`), 3000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update book.");
      setSuccess(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 md:p-6">
      {/* Toasts */}
      {(success || error) && (
        <div className="toast toast-top toast-center z-50 animate__animated animate__fadeInDown">
          {error && (
            <div role="alert" className="alert alert-error shadow-lg">
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div role="status" className="alert alert-success shadow-lg">
              <span>{success}</span>
            </div>
          )}
        </div>
      )}

      {/* Header */}
      <header className="mb-6">
        <Link to={`/admin/books/${bookId}`} className="mb-3 inline-flex items-center gap-2 text-sm text-base-content/60 transition-colors hover:text-gold">
          <FaArrowLeft className="text-xs" /> Back to book
        </Link>
        <h1 className="font-erica text-3xl tracking-wide text-gold md:text-4xl">Edit book</h1>
        {!fetchLoading && currentTitle && <p className="mt-1 line-clamp-1 text-sm text-base-content/60">{currentTitle}</p>}
      </header>

      {fetchLoading ? (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <div className="skeleton mx-auto aspect-[3/4] w-56 rounded-3xl lg:w-full" />
          <div className="space-y-6">
            <div className="skeleton h-48 w-full rounded-3xl" />
            <div className="skeleton h-56 w-full rounded-3xl" />
            <div className="skeleton h-56 w-full rounded-3xl" />
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="grid gap-6 lg:grid-cols-[18rem_1fr] lg:items-start">
            {/* Cover */}
            <div className="lg:sticky lg:top-6">
              <div className={cardClass}>
                <p className="mb-3 text-sm font-semibold">Cover</p>
                <div className="group relative mx-auto aspect-[3/4] w-56 overflow-hidden rounded-2xl bg-base-300 shadow-xl lg:w-full">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Book cover preview" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-sm text-base-content/40">No cover</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />

                  <span className={`absolute left-2 top-2 rounded-full px-2.5 py-1 text-xs font-bold text-black ${currentStatus === "ongoing" ? "bg-warning" : "bg-success"}`}>
                    {capitalize(currentStatus)}
                  </span>

                  {currentIsPublished === false && (
                    <span className="absolute right-2 top-2 rounded-full bg-info px-2.5 py-1 text-xs font-bold text-info-content">Admin only</span>
                  )}

                  {currentCountry && (
                    <img
                      src={`https://hatscripts.github.io/circle-flags/flags/${getCountryFlagCode(currentCountry)}.svg`}
                      alt={`${currentCountry} flag`}
                      className="absolute bottom-2 left-2 h-8 w-8 rounded-full shadow"
                      onError={(e) => {
                        e.currentTarget.src = "https://hatscripts.github.io/circle-flags/flags/un.svg";
                      }}
                    />
                  )}
                </div>

                <input
                  type="file"
                  {...bookImageProps}
                  className="hidden"
                  id="bookImage"
                  accept="image/*"
                  onChange={(e) => {
                    bookImageOnChange(e); // let react-hook-form track it first
                    const files = e.target.files;
                    if (files && files.length > 0) handleLocalFileSelect(files);
                  }}
                />
                <button
                  type="button"
                  onClick={() => document.getElementById("bookImage").click()}
                  className="btn btn-outline btn-sm mt-4 w-full gap-2 rounded-full"
                  aria-label="Upload new book image"
                >
                  <FiUpload /> {hasNewImage ? "Choose another" : "Change cover"}
                </button>
                <p className="mt-2 text-center text-xs text-base-content/50">
                  {hasNewImage ? "New cover selected. Save to apply." : "JPG, PNG, GIF or WebP · max 3MB"}
                </p>
                {errors.bookImage && <p role="alert" className="mt-1 text-center text-xs text-error">{errors.bookImage.message}</p>}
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
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Status" error={errors.status?.message}>
                    <Segmented
                      value={currentStatus}
                      onChange={(v) => setValue("status", v, { shouldDirty: true })}
                      options={[
                        { value: "ongoing", label: "Ongoing", activeClass: "btn-warning" },
                        { value: "completed", label: "Completed", activeClass: "btn-success" },
                      ]}
                    />
                  </Field>
                  <Field label="Visibility">
                    <Segmented
                      value={currentIsPublished}
                      onChange={(v) => setValue("isPublished", v, { shouldDirty: true })}
                      options={[
                        { value: true, label: "Public", activeClass: "btn-info" },
                        { value: false, label: "Admin only", activeClass: "btn-error" },
                      ]}
                    />
                  </Field>
                </div>

                <Field label="Link to the complete ebook" htmlFor="buyMeACoffeeLink" error={errors.buyMeACoffeeLink?.message} hint="Optional. Leave empty to remove the link.">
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

          {/* Sticky save bar */}
          <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-base-content/10 bg-base-100/90 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm text-base-content/60">
                <span className={`h-2 w-2 rounded-full ${isFormChanged ? "bg-warning" : "bg-success"}`} />
                {isFormChanged ? "Unsaved changes" : "All changes saved"}
              </p>
              <button
                type="submit"
                className="btn rounded-full border-none bg-gold px-8 text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
                disabled={loading || fetchLoading || !isFormChanged}
                aria-label="Save book changes"
              >
                {loading && <span className="loading loading-spinner loading-sm" />}
                Save changes
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export default EditBook;