import { v2 as cloudinary } from "cloudinary";
import httpStatus from "http-status";
import config from "../config";
import { AppError } from "../utils/AppError";

cloudinary.config({
  cloud_name: config.cloudinary_cloud_name,
  api_key: config.cloudinary_api_key,
  api_secret: config.cloudinary_api_secret,
});

export const uploadBufferToCloudinary = (
  buffer: Buffer,
  fileName: string,
  folder = "sprintdesk/attachments",
): Promise<{ secureUrl: string; publicId: string }> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "auto", public_id: `${Date.now()}-${fileName}` },
      (error, result) => {
        if (error || !result) {
          return reject(
            new AppError(httpStatus.BAD_GATEWAY, "Cloudinary upload failed."),
          );
        }
        resolve({ secureUrl: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
};

export const deleteFromCloudinary = async (publicId: string) => {
  if (!publicId) return;
  await cloudinary.uploader
    .destroy(publicId, { resource_type: "image" })
    .catch(() => {});
  await cloudinary.uploader
    .destroy(publicId, { resource_type: "raw" })
    .catch(() => {});
};
