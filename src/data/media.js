const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();

// Every photo is requested in greyscale (e_grayscale) so the site stays
// strictly black and white, whatever colours the original upload has.
const imageUrl = (publicId, transformation) => {
  if (!cloudName) return null;
  return `https://res.cloudinary.com/${cloudName}/image/upload/${transformation}/${publicId}`;
};

const GREY = "f_auto,q_auto,e_grayscale";

/** A contact-sheet frame (3:2 crop) and the full photo for the lightbox. */
export const cloudinaryPhoto = (publicId) => {
  const full = imageUrl(publicId, `${GREY},c_limit,w_1600,h_1600`);
  if (!full) return null;
  return {
    full,
    thumb: imageUrl(publicId, `${GREY},c_fill,g_auto,w_720,h_480`),
  };
};

export const pursuitPhotos = (photoId) =>
  [1, 2, 3, 4].map((n) => cloudinaryPhoto(`portfolio/adventure/${photoId}-${String(n).padStart(2, "0")}`));

export const cloudinaryProfilePhoto = () =>
  imageUrl("portfolio/profile", `${GREY},c_thumb,g_face,z_0.55,w_1000,h_1250`);
