export const uploadSignedFileToCloudinary = (file, uploadParams, onUploadProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', uploadParams.apiKey);
    formData.append('timestamp', String(uploadParams.timestamp));
    formData.append('folder', uploadParams.folder);
    formData.append('public_id', uploadParams.publicId);
    formData.append('allowed_formats', 'jpg,jpeg,png,webp');
    formData.append('signature', uploadParams.signature);

    const rejectWithMessage = (message) => {
      const error = new Error(message || 'Cloudinary image upload failed.');
      error.response = { data: { message: error.message } };
      reject(error);
    };

    xhr.open(
      'POST',
      `https://api.cloudinary.com/v1_1/${uploadParams.cloudName}/image/upload`
    );
    xhr.upload.addEventListener('progress', (event) => {
      if (onUploadProgress && event.lengthComputable) onUploadProgress(event);
    });
    xhr.addEventListener('load', () => {
      let response;
      try {
        response = JSON.parse(xhr.responseText);
      } catch {
        rejectWithMessage('Cloudinary returned an invalid upload response.');
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300 || !response.secure_url) {
        rejectWithMessage(response.error?.message || 'Cloudinary image upload failed.');
        return;
      }
      resolve({
        url: response.secure_url,
        filename: file.name,
        originalName: file.name,
        size: file.size,
        mimetype: file.type,
        storage: 'cloudinary',
      });
    });
    xhr.addEventListener('error', () => rejectWithMessage('Could not reach Cloudinary. Please try again.'));
    xhr.send(formData);
  });
