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
    xhr.timeout = 120000;
    if (import.meta.env.DEV) {
      console.debug('[cloudinary-upload] Request started', {
        name: file.name,
        type: file.type,
        size: file.size,
        cloudName: uploadParams.cloudName,
      });
    }
    xhr.upload.addEventListener('progress', (event) => {
      if (onUploadProgress && event.lengthComputable) onUploadProgress(event);
    });
    xhr.addEventListener('load', () => {
      let response;
      try {
        response = JSON.parse(xhr.responseText);
      } catch {
        const message = `Cloudinary returned a non-JSON response (HTTP ${xhr.status}).`;
        if (import.meta.env.DEV) console.error('[cloudinary-upload] Invalid response', { status: xhr.status });
        rejectWithMessage(message);
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300 || !response.secure_url) {
        const message = response.error?.message || `Cloudinary upload failed with HTTP ${xhr.status}.`;
        if (import.meta.env.DEV) console.error('[cloudinary-upload] Response failed', { status: xhr.status, message });
        rejectWithMessage(message);
        return;
      }
      if (import.meta.env.DEV) console.debug('[cloudinary-upload] Response succeeded', { status: xhr.status, secureUrlReceived: Boolean(response.secure_url) });
      resolve({
        url: response.secure_url,
        filename: file.name,
        originalName: file.name,
        size: file.size,
        mimetype: file.type,
        storage: 'cloudinary',
      });
    });
    xhr.addEventListener('error', () => {
      const message = 'Network error contacting Cloudinary. Check the browser network connection and blocked-request details.';
      if (import.meta.env.DEV) console.error('[cloudinary-upload] Network error', { message });
      rejectWithMessage(message);
    });
    xhr.addEventListener('timeout', () => rejectWithMessage('Cloudinary upload timed out after 120 seconds.'));
    xhr.addEventListener('abort', () => rejectWithMessage('Cloudinary upload was cancelled.'));
    xhr.send(formData);
  });
