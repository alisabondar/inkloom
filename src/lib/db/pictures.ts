/** Whether a stored picture was made by AI. People's own photos are saved as "upload-<hash>". */
export const isAiPicture = (path: string) => !path.split('/').pop()!.startsWith('upload-');
