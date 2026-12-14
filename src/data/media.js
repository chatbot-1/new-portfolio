const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();

const imageUrl = (publicId, transformation) => {
  if (!cloudName) return null;
  return `https://res.cloudinary.com/${cloudName}/image/upload/${transformation}/${publicId}`;
};

export const cloudinaryPhoto = (publicId) => {
  const src = imageUrl(publicId, "f_auto,q_auto,c_fill,g_auto,w_1600,h_1100");
  if (!src) return null;

  return {
    src,
    thumbnail: imageUrl(publicId, "f_auto,q_auto,c_fill,g_auto,w_140,h_96"),
  };
};

export const cloudinaryProfilePhoto = () =>
  imageUrl("portfolio/profile", "f_auto,q_auto,c_fill,g_auto,w_1000,h_1400");
