import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { fileURLToPath } from 'node:url';

export const uploadDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads/equipment');
fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDirectory,
  filename: (_request, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${Date.now()}-${crypto.randomUUID()}${extension}`);
  }
});

export const equipmentUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_request, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(new Error('Only JPEG, PNG, and WebP equipment images are allowed.'));
    }
    callback(null, true);
  }
});

export function uploadPath(fileName) {
  return `/uploads/equipment/${fileName}`;
}

export function removeUploadedFiles(files = []) {
  for (const file of files) {
    if (file?.path) fs.rmSync(file.path, { force: true });
  }
}

export function removeUploadedUrls(urls = []) {
  for (const url of urls) {
    if (!url?.startsWith('/uploads/equipment/')) continue;
    const fileName = path.basename(url);
    fs.rmSync(path.join(uploadDirectory, fileName), { force: true });
  }
}
