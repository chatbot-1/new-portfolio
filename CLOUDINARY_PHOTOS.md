# Change photos on the portfolio

Your photos live in Cloudinary. Once the setup is done, you can replace them in Cloudinary's website without editing this project or deploying the website again.

## 1. Set the Cloud name once

The Cloud name is the short, random-looking name shown in your Cloudinary dashboard. That is normal. Use the **Cloud name**, not an API key or API secret.

You already have `.env.local`. Make sure it has this line, with your Cloud name after the `=` sign:

```env
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
```

Replace `your-cloud-name` with the value from Cloudinary. Do not add quotes or spaces. The filename must be `.env.local` (including the first dot). Restart the local website after changing it.

`.env.example` is only a reference for the setting's name. Keep your actual value in `.env.local`.

The Cloud name is included in the built website so the browser can load images from Cloudinary. That is expected: it identifies the Cloudinary account and is not an API secret. Never put an API secret in a `VITE_` variable.

## 2. Publish on Netlify

### If you build `dist` on your computer and upload it manually

This matches the plan you described:

1. Keep the Cloud name in your local `.env.local` file.
2. In the project folder, run `npm run build`.
3. Upload the resulting `dist` folder to Netlify.

Netlify does not run a build for a manual upload, so you do **not** need to add this variable in Netlify. Vite has already included the Cloud name in `dist`. Keep `.env.local` on your computer; do not upload it.

### If you connect the project to Git and let Netlify build it

In Netlify, open **Project configuration → Environment variables** and add:

```text
Key:   VITE_CLOUDINARY_CLOUD_NAME
Value: your Cloud name from Cloudinary
```

Set the variable for builds, then set the build command to `npm run build` and the publish directory to `dist`. Netlify does not read your local `.env.local`, so add the variable in Netlify and trigger a new deploy.

## 3. Add your photos

In Cloudinary, open **Media Library** and upload a photo. Give it the exact **Public ID** shown here. Leave off the file extension (`.jpg`, `.png`, etc.).

- Profile picture: `portfolio/profile`
- Bike rides: `portfolio/adventure/bike-01`, `bike-02`, `bike-03`, `bike-04`
- Defence SSB: `portfolio/adventure/ssb-01`, `ssb-02`, `ssb-03`, `ssb-04`
- Running: `portfolio/adventure/running-01`, `running-02`, `running-03`, `running-04`
- Horse riding: `portfolio/adventure/horse-01`, `horse-02`, `horse-03`, `horse-04`

The numbers set the frame order on that activity's film strip. If you only have three photos for an activity, upload the first three. The fourth frame will read "Photo coming soon" until you add its photo.

Photos can be in colour: the site requests every photo in greyscale, so the page stays black and white.

## 4. Replace a photo later

In Cloudinary's Media Library, upload the new photo and give it the **same Public ID** as the photo you are replacing. Choose **overwrite** or **replace** if prompted. Keep the ID unchanged; the portfolio will then show the new image without a code change. Cloudinary may take a little time to refresh a cached image.

The site automatically requests optimized image sizes: cropped 3:2 frames for the film strips and larger, uncropped versions for the full-screen viewer. The profile photo is cropped around your face. If the profile image is missing, the site shows its existing bundled portrait instead.
