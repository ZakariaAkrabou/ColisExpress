//upload.ts
import multer from 'multer';
import { cloudinary } from '../config/cloudinary';

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

export const uploadImageBufferToCloudinary = (
  buffer: Buffer
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'casmoh/colis',
        resource_type: 'image',
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(
            new Error(
              error?.message || 'Failed to upload image to Cloudinary'
            )
          );
          return;
        }
        resolve(result.secure_url);
      }
    );

    stream.end(buffer);
  });
};
